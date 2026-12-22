import { getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Person, User } from '@/payload-types'

// The page about innsatsområder (IO-01, IO-06, IO-07): administrators and
// redaktører edit it, and signed-in readers see only what is published.

let payload: Payload
let admin: User
let editor: User
let user: User
let person: Person

const prefix = `int-focus-areas-${Date.now()}`
const slug = 'innsatsomrader'
const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })
const publish = (text: string, u: User) =>
  payload.updateGlobal({ slug, data: { text, areas: [{ name: text }], _status: 'published' }, ...as(u) })

describe('Innsatsområder', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const create = (name: string, roles?: User['roles']) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${name}@example.com`, password: 'test-password', roles },
      })
    admin = await create('admin', ['admin'])
    editor = await create('editor', ['editor'])
    user = await create('user')
    person = await payload.create({
      collection: 'personer',
      data: {
        firstName: 'Kari',
        lastName: 'Område',
        email: `${prefix}-person@example.com`,
        employeeNumber: `${prefix}-person`,
        locationCode: 'LEIK',
      } as RequiredDataFromCollectionSlug<'personer'>,
    })
  })

  afterAll(async () => {
    await payload.updateGlobal({ slug, data: { text: null, areas: [], _status: 'published' } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { employeeNumber: { like: prefix } } })
  })

  it('IO-06, IO-07: administrators and redaktører publish the text and the areas, and readers see them', async () => {
    for (const u of [admin, editor]) {
      await publish(`Fra ${u.email}`, u)
      const read = await payload.findGlobal({ slug, ...as(user) })
      expect(read.text).toBe(`Fra ${u.email}`)
      expect(read.areas?.map((area) => area.name)).toEqual([`Fra ${u.email}`])
    }
  })

  it('shows a draft only to those who edit it', async () => {
    await publish('Publisert', editor)
    await payload.updateGlobal({
      slug,
      data: { text: 'Utkast', areas: [{ name: 'Utkast' }] },
      draft: true,
      ...as(editor),
    })

    for (const draft of [false, true]) {
      const read = await payload.findGlobal({ slug, draft, ...as(user) })
      expect(read.text).toBe('Publisert')
      expect(read.areas?.map((area) => area.name)).toEqual(['Publisert'])
    }
    for (const u of [admin, editor]) {
      expect((await payload.findGlobal({ slug, draft: true, ...as(u) })).text).toBe('Utkast')
    }
  })

  it('IO-06: other users can’t change it or read its versions', async () => {
    await expect(publish('Ikke lov', user)).rejects.toThrow()
    await expect(payload.findGlobalVersions({ slug, ...as(user) })).rejects.toThrow()
  })

  it('NF-11: refuses anonymous readers', async () => {
    await expect(payload.findGlobal({ slug, overrideAccess: false })).rejects.toThrow()
  })

  it('IO-01: an area needs a name', async () => {
    await expect(
      payload.updateGlobal({
        slug,
        data: { areas: [{ purpose: 'Uten navn' } as never], _status: 'published' },
        ...as(editor),
      }),
    ).rejects.toThrow()
  })

  it('IO-01: an area has an områdeansvarlig, whom readers see', async () => {
    await payload.updateGlobal({
      slug,
      data: { areas: [{ name: 'Innlogging', responsible: person.id }], _status: 'published' },
      ...as(editor),
    })
    const read = await payload.findGlobal({ slug, depth: 1, ...as(user) })
    expect(read.areas?.[0].responsible).toMatchObject({ id: person.id, fullName: 'Kari Område' })
  })

  it('IO-01: the områdeansvarlig works in Digdir, and doesn’t block saving the page after they leave', async () => {
    const save = (areas: { name: string; responsible?: number }[]) =>
      payload.updateGlobal({ slug, data: { areas, _status: 'published' }, ...as(editor) })
    await save([{ name: 'Innlogging', responsible: person.id }])
    await payload.update({ collection: 'personer', id: person.id, data: { active: false } })

    const saved = await save([{ name: 'Nytt navn', responsible: person.id }])
    expect(saved.areas?.[0].name).toBe('Nytt navn')
    // Someone who has left can't be chosen anew.
    await save([{ name: 'Innlogging' }])
    await expect(save([{ name: 'Innlogging', responsible: person.id }])).rejects.toThrow()
  })
})
