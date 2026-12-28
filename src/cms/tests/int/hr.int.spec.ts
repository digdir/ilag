import {
  createLocalReq,
  getPayload,
  Payload,
  type CollectionSlug,
  type RequiredDataFromCollectionSlug,
} from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Location, Person, Unit, User } from '@/payload-types'
import { hiddenUnlessAdmin, hiddenUnlessOrganisationEditor } from '@/access/adminMenu'
import { canEditOrganisation, isHr } from '@/access/isHr'

// HR maintains what ilag registers about units and people beside the import
// (NF-07): a unit's leader, description and whether it advises all of Digdir
// (LO-02, LO-06), and a person's photo. Never what the import sets, and
// nothing else administrators or redaktører change.

let payload: Payload
let admin: User
let hr: User
let editor: User
let user: User
let location: Location

const prefix = `int-hr-${Date.now()}`

const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

// 1x1 transparent PNG.
const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

const unit = (n: number, extra: Partial<Unit> = {}) =>
  payload.create({
    collection: 'enheter',
    data: {
      externalUnitId: `${prefix}-unit-${n}`,
      name: `Enhet ${n}`,
      level: 'division',
      ...extra,
    } as RequiredDataFromCollectionSlug<'enheter'>,
  })

const person = (n: number, extra: Partial<Person> = {}) =>
  payload.create({
    collection: 'personer',
    data: {
      firstName: 'Kari',
      lastName: `Nordmann ${n}`,
      email: `${prefix}-${n}@example.com`,
      employeeNumber: `${prefix}-${n}`,
      locationCode: location.code,
      title: 'Rådgiver',
      ...extra,
    } as RequiredDataFromCollectionSlug<'personer'>,
  })

const mayUseAdminPanel = async (u: User) => {
  const req = await createLocalReq({ user: { ...u, collection: 'brukere' } }, payload)
  return payload.collections.brukere.config.access.admin!({ req })
}

describe('HR', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const make = (name: string, roles?: User['roles']) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${name}@example.com`, password: 'test-password', roles },
      })
    admin = await make('admin', ['admin'])
    hr = await make('hr', ['hr'])
    editor = await make('editor', ['editor'])
    user = await make('user')
    location = await payload.create({
      collection: 'lokasjoner',
      data: { code: `${prefix}-OSL`, name: 'Oslo' },
    })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'enheter', where: { externalUnitId: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { employeeNumber: { like: prefix } } })
    await payload.delete({ collection: 'medier', where: { alt: { like: prefix } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('tells HR apart by their role', () => {
    expect(isHr(hr)).toBe(true)
    expect(isHr(admin)).toBe(false)
    expect(isHr(editor)).toBe(false)
    expect(canEditOrganisation(admin)).toBe(true)
    expect(canEditOrganisation(hr)).toBe(true)
    expect(canEditOrganisation(editor)).toBe(false)
    expect(canEditOrganisation(user)).toBe(false)
  })

  it('lets HR into the admin panel, and says so on their own user, for the CMS button', async () => {
    expect(await mayUseAdminPanel(hr)).toBe(true)
    const self = await payload.findByID({ collection: 'brukere', id: hr.id, ...as(hr) })
    expect(self.canAccessAdmin).toBe(true)
  })

  it('shows HR units and people in the menu, and not what only others change', () => {
    const args = (u: User) =>
      ({ user: { roles: u.roles } }) as unknown as Parameters<typeof hiddenUnlessAdmin>[0]
    expect(hiddenUnlessOrganisationEditor(args(hr))).toBe(false)
    expect(hiddenUnlessOrganisationEditor(args(admin))).toBe(false)
    expect(hiddenUnlessOrganisationEditor(args(editor))).toBe(true)
    expect(hiddenUnlessOrganisationEditor(args(user))).toBe(true)

    const hiddenFor = (slug: CollectionSlug, u: User) => {
      const rule = payload.collections[slug].config.admin.hidden
      return typeof rule === 'function' ? rule(args(u)) : Boolean(rule)
    }
    for (const slug of ['enheter', 'personer'] as const) {
      expect(hiddenFor(slug, hr)).toBe(false)
      expect(hiddenFor(slug, editor)).toBe(true)
    }
    // Tools and feedback are in every admin panel user's menu, for those
    // responsible for a tool and the owners feedback goes to; access decides
    // what HR may do there.
    for (const slug of [
      'brukere',
      'medier',
      'lokasjoner',
      'prinsipper',
      'begreper',
      'roller',
    ] as const)
      expect(hiddenFor(slug, hr)).toBe(true)
  })

  describe('units', () => {
    it('LO-02, LO-06: lets HR set the leader, the description and whether the unit advises all of Digdir', async () => {
      const leader = await person(1)
      const created = await unit(1)

      const updated = await payload.update({
        collection: 'enheter',
        id: created.id,
        data: {
          leader: leader.id,
          description: 'Forvalter fellesløsningene.',
          advisesAllOfDigdir: true,
        },
        depth: 0,
        ...as(hr),
      })

      expect(updated.leader).toBe(leader.id)
      expect(updated.description).toBe('Forvalter fellesløsningene.')
      expect(updated.advisesAllOfDigdir).toBe(true)
    })

    it('NF-07: keeps what the import sets from HR', async () => {
      const created = await unit(2)

      // Payload drops fields the user may not update, rather than refusing the request.
      const updated = await payload.update({
        collection: 'enheter',
        id: created.id,
        data: { name: 'Nytt navn', code: 'NYTT', level: 'section', active: false },
        ...as(hr),
      })
      expect(updated.name).toBe('Enhet 2')
      expect(updated.code ?? null).toBeNull()
      expect(updated.level).toBe('division')
      expect(updated.active).toBe(true)

      await expect(
        payload.create({
          collection: 'enheter',
          data: {
            externalUnitId: `${prefix}-unit-3`,
            name: 'Enhet 3',
            level: 'division',
          } as RequiredDataFromCollectionSlug<'enheter'>,
          ...as(hr),
        }),
      ).rejects.toThrow()
      await expect(
        payload.delete({ collection: 'enheter', id: created.id, ...as(hr) }),
      ).rejects.toThrow()
    })

    it('refuses units to a redaktør', async () => {
      const created = await unit(4)

      await expect(
        payload.update({
          collection: 'enheter',
          id: created.id,
          data: { description: 'Noe.' },
          ...as(editor),
        }),
      ).rejects.toThrow()
    })
  })

  describe('people', () => {
    it('lets HR upload a photo and give it to a person', async () => {
      const someone = await person(2)

      const photo = await payload.create({
        collection: 'medier',
        data: { alt: `${prefix} Kari Nordmann 2` },
        file: { data: pixel, mimetype: 'image/png', name: `${prefix}.png`, size: pixel.byteLength },
        ...as(hr),
      })
      const updated = await payload.update({
        collection: 'personer',
        id: someone.id,
        data: { photo: photo.id },
        depth: 0,
        ...as(hr),
      })

      expect(updated.photo).toBe(photo.id)
      expect(updated.fullName).toBe('Kari Nordmann 2')
    })

    it('NF-07: keeps everything the import sets from HR', async () => {
      const manager = await person(3)
      const someone = await person(4)

      const updated = await payload.update({
        collection: 'personer',
        id: someone.id,
        data: {
          firstName: 'Ola',
          lastName: 'Hansen',
          email: `${prefix}-ny@example.com`,
          title: 'Direktør',
          employeeNumber: `${prefix}-99`,
          externalId: 'OHA',
          managerEmployeeNumber: `${prefix}-3`,
          manager: manager.id,
          locationCode: 'BRG',
          externalUnitIds: ['123'],
          isEmployee: true,
          active: false,
          inactiveSince: '2026-01-01T00:00:00.000Z',
          mobile: '99999999',
        },
        depth: 0,
        ...as(hr),
      })

      expect(updated).toMatchObject({
        firstName: 'Kari',
        lastName: 'Nordmann 4',
        fullName: 'Kari Nordmann 4',
        email: `${prefix}-4@example.com`,
        title: 'Rådgiver',
        employeeNumber: `${prefix}-4`,
        isEmployee: false,
        active: true,
        locationCode: location.code,
      })
      expect(updated.externalId ?? null).toBeNull()
      expect(updated.managerEmployeeNumber ?? null).toBeNull()
      expect(updated.manager ?? null).toBeNull()
      expect(updated.externalUnitIds ?? []).toEqual([])
      expect(updated.mobile ?? null).toBeNull()
      expect(updated.inactiveSince ?? null).toBeNull()
    })

    it('NF-07: shows when a person became inactive only to administrators and HR', async () => {
      const inactiveSince = '2026-01-01T00:00:00.000Z'
      const { id } = await person(20, { active: false, inactiveSince })
      const readAs = (user: User) => payload.findByID({ collection: 'personer', id, depth: 0, ...as(user) })

      expect((await readAs(hr)).inactiveSince).toBe(inactiveSince)
      expect((await readAs(editor)).inactiveSince).toBeUndefined()
    })

    it('never lets HR create or delete people', async () => {
      const someone = await person(5)

      await expect(
        payload.create({
          collection: 'personer',
          data: {
            firstName: 'Ny',
            lastName: 'Person',
            email: `${prefix}-6@example.com`,
            employeeNumber: `${prefix}-6`,
            locationCode: location.code,
          } as RequiredDataFromCollectionSlug<'personer'>,
          ...as(hr),
        }),
      ).rejects.toThrow()
      await expect(
        payload.delete({ collection: 'personer', id: someone.id, ...as(hr) }),
      ).rejects.toThrow()
    })

    it('refuses people to a redaktør and an employee', async () => {
      const someone = await person(7)

      for (const u of [editor, user])
        await expect(
          payload.update({
            collection: 'personer',
            id: someone.id,
            data: { photo: null },
            ...as(u),
          }),
        ).rejects.toThrow()
    })
  })

  describe('what HR may not do', () => {
    it('refuses HR to change or delete media, which others use too', async () => {
      const { access } = payload.collections.medier.config
      const req = { req: { user: { ...hr, collection: 'brukere' } } } as never

      expect(await access.create!(req)).toBe(true)
      expect(await access.update!(req)).toBe(false)
      expect(await access.delete!(req)).toBe(false)
    })

    it('refuses HR shared content, which redaktører maintain', async () => {
      await expect(
        payload.create({
          collection: 'verktoy',
          data: { name: `${prefix} Verktøy`, toolType: 'mal', description: 'Et verktøy.' },
          ...as(hr),
        }),
      ).rejects.toThrow()
    })

    it('never lets HR change roles, their own or others', async () => {
      await expect(
        payload.update({ collection: 'brukere', id: hr.id, data: { roles: ['admin'] }, ...as(hr) }),
      ).rejects.toThrow()
      await expect(
        payload.update({ collection: 'brukere', id: user.id, data: { roles: ['hr'] }, ...as(hr) }),
      ).rejects.toThrow()
    })

    it('lets an administrator make a user HR', async () => {
      const updated = await payload.update({
        collection: 'brukere',
        id: user.id,
        data: { roles: ['hr'] },
        ...as(admin),
      })
      expect(updated.roles).toEqual(['hr'])
      await payload.update({ collection: 'brukere', id: user.id, data: { roles: [] } })
    })
  })
})
