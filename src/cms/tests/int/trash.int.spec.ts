import { existsSync } from 'node:fs'
import path from 'node:path'

import { type CollectionSlug, type Config, getPayload, type Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Role, Team, TeamType, User } from '@/payload-types'
import { TRASH_RETENTION_DAYS, trashRules } from '@/trash/plugin'

// The trash and its nightly purge (NF-17, ADR-0018).

let payload: Payload
let admin: User
let editor: User
let reader: User
let teamLead: User
let leadPerson: number
let leadRole: Role
let createdLeadRole = false
let teamType: TeamType

const prefix = `int-trash-${Date.now()}`

const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

// The same update the admin panel sends.
const trash = (collection: CollectionSlug, id: number, user = admin, deletedAt = new Date().toISOString()) =>
  payload.update({ collection, id, data: { deletedAt } as never, ...as(user) })
const restore = (collection: CollectionSlug, id: number, user = admin) =>
  payload.update({ collection, id, data: { deletedAt: null } as never, trash: true, ...as(user) })

const purge = async () => {
  await payload.jobs.queue({ task: 'purgeTrash', input: {}, queue: 'imports' })
  await payload.jobs.run({ queue: 'imports' })
}

const exists = async (collection: CollectionSlug, id: number) =>
  Boolean((await payload.count({ collection, where: { id: { equals: id } }, trash: true })).totalDocs)

const concept = (name: string) =>
  payload.create({ collection: 'begreper', data: { name: `${prefix} ${name}`, definition: 'Test', autoLink: false } })

const teamWithLead = async (name: string): Promise<Team> => {
  const team = await payload.create({
    collection: 'team',
    data: { name: `${prefix} ${name}`, teamType: teamType.id, userGroups: ['interne'], active: true },
  })
  await payload.create({
    collection: 'teammedlemskap',
    data: { team: team.id, person: leadPerson, roles: [leadRole.id] } as RequiredDataFromCollectionSlug<'teammedlemskap'>,
  })
  await payload.create({
    collection: 'mandater',
    data: {
      team: team.id,
      problem: 'Test',
      outcomes: 'Test',
      expectations: 'Test',
      collaboration: 'Test',
      _status: 'published',
    } as RequiredDataFromCollectionSlug<'mandater'>,
  })
  return team
}

const belongings = async (team: Team) => {
  const where = { team: { equals: team.id } }
  const [memberships, mandates] = await Promise.all([
    payload.count({ collection: 'teammedlemskap', where }),
    payload.count({ collection: 'mandater', where }),
  ])
  return [memberships.totalDocs, mandates.totalDocs]
}

describe('Trash', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const user = (name: string, data: Partial<User> = {}) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${name}@example.com`, password: 'test-password', ...data } as RequiredDataFromCollectionSlug<'brukere'>,
      })
    // The administrator first: the first user in an empty database becomes one.
    admin = await user('admin', { roles: ['admin'] })
    editor = await user('editor', { roles: ['editor'] })
    reader = await user('reader')
    leadPerson = (
      await payload.create({
        collection: 'personer',
        data: {
          firstName: 'Kari',
          lastName: prefix,
          email: `${prefix}-person@example.com`,
          externalId: `${prefix}-person`,
          employeeNumber: prefix,
          locationCode: 'X',
        } as RequiredDataFromCollectionSlug<'personer'>,
      })
    ).id
    teamLead = await user('lead', { person: leadPerson })
    const { docs } = await payload.find({ collection: 'roller', where: { code: { equals: 'teamleder' } } })
    createdLeadRole = !docs[0]
    leadRole = docs[0] ?? (await payload.create({ collection: 'roller', data: { name: 'Teamleder', code: 'teamleder' } }))
    teamType = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Teamtype` } })
  })

  afterAll(async () => {
    const mine = (field: string) => ({ [field]: { like: prefix } })
    await payload.delete({ collection: 'team', where: mine('name'), trash: true })
    await payload.delete({ collection: 'begreper', where: mine('name'), trash: true })
    await payload.delete({ collection: 'verktoy', where: mine('name'), trash: true })
    await payload.delete({ collection: 'prinsipper', where: mine('title'), trash: true })
    await payload.delete({ collection: 'medier', where: mine('alt'), trash: true })
    await payload.delete({ collection: 'roller', where: mine('name'), trash: true })
    await payload.delete({ collection: 'teamtyper', where: mine('name') })
    if (createdLeadRole) await payload.delete({ collection: 'roller', id: leadRole.id })
    await payload.delete({ collection: 'brukere', where: mine('email') })
    await payload.delete({ collection: 'personer', where: mine('email') })
  })

  it('has a trash for these collections, and not for mandates or personal data', () => {
    expect(payload.config.collections.filter((c) => c.trash).map((c) => c.slug).sort()).toEqual(
      ['begreper', 'lokasjoner', 'medier', 'prinsipper', 'roller', 'team', 'teamtype-veiviser', 'verktoy'].sort(),
    )
  })

  it('refuses a trash for a collection with versions', () => {
    const mandates = { slug: 'mandater', fields: [], trash: true, versions: { drafts: true } }
    expect(() => trashRules({ collections: [mandates] } as unknown as Config)).toThrow('versions')
  })

  it('brings a restored team back with its members, mandate and search hit', async () => {
    const team = await teamWithLead('Gjenopprettet')
    const hits = async () =>
      (await payload.count({ collection: 'sok', where: { title: { equals: team.name } } })).totalDocs
    expect(await hits()).toBe(1)

    await trash('team', team.id)
    await expect(payload.findByID({ collection: 'team', id: team.id })).rejects.toThrow()
    expect(await belongings(team)).toEqual([1, 1])
    expect(await hits()).toBe(0)

    await restore('team', team.id)
    expect((await payload.findByID({ collection: 'team', id: team.id })).name).toBe(team.name)
    expect(await belongings(team)).toEqual([1, 1])
    expect(await hits()).toBe(1)
  })

  it('lets only those who may delete see, change and restore what is in the trash', async () => {
    const team = await teamWithLead('Skjult')
    // The team lead edits the team, but can't delete it.
    await payload.update({ collection: 'team', id: team.id, data: { description: 'Ny' }, ...as(teamLead) })
    await expect(trash('team', team.id, teamLead)).rejects.toThrow()

    await trash('team', team.id)
    for (const user of [teamLead, reader]) {
      const found = await payload.find({ collection: 'team', where: { id: { equals: team.id } }, trash: true, ...as(user) })
      expect(found.totalDocs).toBe(0)
      await expect(restore('team', team.id, user)).rejects.toThrow()
    }
    const found = await payload.find({ collection: 'team', where: { id: { equals: team.id } }, trash: true, ...as(admin) })
    expect(found.totalDocs).toBe(1)
  })

  it('says when a unique value is taken by something in the trash', async () => {
    const trashed = await concept('Opptatt')
    await trash('begreper', trashed.id, editor)
    await expect(concept('Opptatt')).rejects.toMatchObject({
      data: { errors: [{ path: 'name', message: expect.stringContaining('papirkurven') }] },
    })

    const principle = { title: `${prefix} Første`, area: 'felles' as const, number: 90210, description: 'Test' }
    await trash('prinsipper', (await payload.create({ collection: 'prinsipper', data: principle })).id, editor)
    await expect(
      payload.create({ collection: 'prinsipper', data: { ...principle, title: `${prefix} Andre` } }),
    ).rejects.toMatchObject({ data: { errors: [{ path: 'number', message: expect.stringContaining('papirkurven') }] } })
  })

  it('keeps the roles that decide who edits a team from redaktører (RO-07)', async () => {
    await expect(trash('roller', leadRole.id, editor)).rejects.toMatchObject({ status: 403 })
    await expect(
      payload.delete({ collection: 'roller', id: leadRole.id, ...as(editor) }),
    ).rejects.toMatchObject({ status: 403 })
    expect((await payload.findByID({ collection: 'roller', id: leadRole.id })).deletedAt ?? null).toBeNull()
  })

  it('lets redaktører trash, see, restore and delete the other roles, also without a code', async () => {
    const seenInTrash = async (id: number, user: User) =>
      (await payload.find({ collection: 'roller', where: { id: { equals: id } }, trash: true, ...as(user) })).totalDocs
    for (const code of ['med-kode', null]) {
      const { id } = await payload.create({ collection: 'roller', data: { name: `${prefix} ${code}` } })
      // Every role gets a code when it is saved, so take it away in the database.
      if (!code) await payload.db.updateOne({ collection: 'roller', id, data: { code: null } })

      await trash('roller', id, editor)
      expect(await seenInTrash(id, editor)).toBe(1)
      expect(await seenInTrash(id, reader)).toBe(0)
      await restore('roller', id, editor)
      await payload.delete({ collection: 'roller', id, ...as(editor) })
      expect(await exists('roller', id)).toBe(false)
    }
  })

  it('hides a role from redaktører in the trash when only administrators may delete it', async () => {
    await trash('roller', leadRole.id)
    try {
      const where = { id: { equals: leadRole.id } }
      expect((await payload.find({ collection: 'roller', where, trash: true, ...as(editor) })).totalDocs).toBe(0)
      await expect(restore('roller', leadRole.id, editor)).rejects.toMatchObject({ status: 403 })
    } finally {
      await restore('roller', leadRole.id)
    }
  })

  it('leaves out links to what is in the trash', async () => {
    const tool = await payload.create({
      collection: 'verktoy',
      data: { name: `${prefix} Verktøy`, description: 'Test', toolType: 'mal' } as RequiredDataFromCollectionSlug<'verktoy'>,
    })
    const team = await teamWithLead('Verktøy')
    await payload.update({ collection: 'team', id: team.id, data: { tools: [tool.id] } })
    await trash('verktoy', tool.id)
    const tools = async (user: User) =>
      (await payload.findByID({ collection: 'team', id: team.id, depth: 1, ...as(user) })).tools
    // Only the ID for those who may not see the trash.
    expect(await tools(admin)).toEqual([])
    expect(await tools(reader)).toEqual([tool.id])

    await trash('team', team.id)
    const teamOfMembership = async (user: User) => {
      const where = { team: { equals: team.id } }
      return (await payload.find({ collection: 'teammedlemskap', where, depth: 1, ...as(user) })).docs[0]?.team
    }
    expect(await teamOfMembership(admin)).toBeNull()
    expect(await teamOfMembership(reader)).toBe(team.id)
  })

  it('refuses to delete a team type in use, also by a team in the trash', async () => {
    const type = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} I bruk` } })
    const team = await payload.create({
      collection: 'team',
      data: { name: `${prefix} Bruker typen`, teamType: type.id, userGroups: ['interne'], active: true },
    })
    await trash('team', team.id)
    await expect(payload.delete({ collection: 'teamtyper', id: type.id })).rejects.toThrow('i bruk av 1 team')
    await payload.delete({ collection: 'team', id: team.id, trash: true })
    await payload.delete({ collection: 'teamtyper', id: type.id })
  })

  it(`purges what has been in the trash for more than ${TRASH_RETENTION_DAYS} days`, async () => {
    const [old, recent, active] = [await teamWithLead('Gammelt'), await teamWithLead('Nytt'), await teamWithLead('Aktivt')]
    const oldConcept = await concept('Gammelt')
    await trash('team', old.id, admin, daysAgo(TRASH_RETENTION_DAYS + 1))
    await trash('begreper', oldConcept.id, admin, daysAgo(TRASH_RETENTION_DAYS + 1))
    await trash('team', recent.id, admin, daysAgo(TRASH_RETENTION_DAYS - 1))

    await purge()

    expect(await exists('team', old.id)).toBe(false)
    expect(await belongings(old)).toEqual([0, 0])
    expect(await exists('begreper', oldConcept.id)).toBe(false)
    expect(await exists('team', recent.id)).toBe(true)
    expect(await belongings(recent)).toEqual([1, 1])
    expect(await exists('team', active.id)).toBe(true)
  })

  it('keeps a file until the purge, and then deletes it', async () => {
    const pixel = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    )
    const media = await payload.create({
      collection: 'medier',
      data: { alt: prefix },
      file: { data: pixel, mimetype: 'image/png', name: `${prefix}.png`, size: pixel.byteLength },
    })
    const file = path.resolve(payload.collections.medier.config.upload.staticDir!, media.filename!)
    await trash('medier', media.id, admin, daysAgo(TRASH_RETENTION_DAYS + 1))
    expect(existsSync(file)).toBe(true)
    await purge()
    expect(existsSync(file)).toBe(false)
  })
})
