import { createLocalReq, getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Person, TeamType, Tool, User } from '@/payload-types'
import { hiddenFrom } from '../helpers/menu'
import { isHttpUrl } from '@/utils/links'

// The toolbox (VK-01–VK-10): everyone signed in reads it, administrators
// maintain it, and the person responsible for a tool may change that tool.

let payload: Payload
let admin: User
let user: User
let integration: User
let projectTeam: TeamType
let tool: Tool

const prefix = `int-tools-${Date.now()}`

const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

const toolData = (name: string, extra: Partial<RequiredDataFromCollectionSlug<'verktoy'>> = {}) =>
  ({
    name: `${prefix} ${name}`,
    toolType: 'mal',
    description: 'Beskriver formål, mål, rammer og myndighet for et prosjekt.',
    ...extra,
  }) as RequiredDataFromCollectionSlug<'verktoy'>

describe('Tools', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    // In an empty database the first user becomes an administrator.
    admin = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}-admin@example.com`, password: 'test-password', roles: ['admin'] },
    })
    user = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}@example.com`, password: 'test-password' },
    })
    integration = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}-integration@example.com`, password: 'test-password', roles: ['integration'] },
    })
    projectTeam = await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Prosjektteam` } })
    tool = await payload.create({
      collection: 'verktoy',
      data: toolData('Prosjektmandat', {
        teamTypes: [projectTeam.id],
        resources: [{ label: 'Mal for prosjektmandat', url: 'https://example.org/mal' }],
      }),
      ...as(admin),
    })
  })

  afterAll(async () => {
    await payload.delete({ collection: 'team', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'verktoy', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'teamtyper', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { employeeNumber: { like: prefix } } })
  })

  it('VK-01–VK-03, VK-05, VK-07, VK-08: lets everyone signed in read a tool with all its parts', async () => {
    const found = await payload.findByID({ collection: 'verktoy', id: tool.id, depth: 1, ...as(user) })

    expect(found.name).toBe(`${prefix} Prosjektmandat`)
    expect(found.toolType).toBe('mal')
    expect(found.description).toContain('rammer og myndighet')
    expect(found.teamTypes).toEqual([expect.objectContaining({ name: `${prefix} Prosjektteam` })])
    expect(found.resources).toEqual([expect.objectContaining({ label: 'Mal for prosjektmandat' })])
  })

  it('NF-11: shows no tools to anyone not signed in, or to integrations', async () => {
    await expect(payload.find({ collection: 'verktoy', overrideAccess: false })).rejects.toThrow()
    await expect(payload.find({ collection: 'verktoy', ...as(integration) })).rejects.toThrow()
  })

  it('leaves creating, changing and deleting tools to administrators', async () => {
    await expect(payload.create({ collection: 'verktoy', data: toolData('Ny'), ...as(user) })).rejects.toThrow()
    await expect(
      payload.update({ collection: 'verktoy', id: tool.id, data: { description: 'Nei' }, ...as(user) }),
    ).rejects.toThrow()
    await expect(payload.delete({ collection: 'verktoy', id: tool.id, ...as(user) })).rejects.toThrow()
  })

  it('VK-02: only takes the tool types in the list', async () => {
    await expect(
      payload.create({ collection: 'verktoy', data: toolData('Ukjent type', { toolType: 'app' as 'mal' }), ...as(admin) }),
    ).rejects.toThrow()
  })

  it('VK-07, VK-08: refuses links that are not absolute http(s) links, saying how to write them', async () => {
    // The message for each invalid field, such as «Lenken må starte med https://».
    const messages = (data: RequiredDataFromCollectionSlug<'verktoy'>) =>
      payload.create({ collection: 'verktoy', data, ...as(admin) }).then(
        () => [],
        (err: { data?: { errors?: { message: string }[] } }) => (err.data?.errors ?? []).map((e) => e.message),
      )

    for (const bad of ['www.figma.com', 'figma', 'javascript:alert(1)', 'mailto:post@digdir.no']) {
      expect(await messages(toolData(`Ressurs ${bad}`, { resources: [{ label: 'Veileder', url: bad }] }))).toEqual([
        expect.stringContaining('https://'),
      ])
    }
  })

  it('checks links: absolute http(s) with a domain', () => {
    expect(isHttpUrl('https://www.figma.com')).toBe(true)
    expect(isHttpUrl('http://intranett.digdir.no/side')).toBe(true)
    expect(isHttpUrl('https://localhost')).toBe(false)
    expect(isHttpUrl('ftp://digdir.no')).toBe(false)
    expect(isHttpUrl('')).toBe(false)
    expect(isHttpUrl(undefined)).toBe(false)
  })

  it('VK-06: shows the admin panel which teams use a tool', async () => {
    const team = await payload.create({
      collection: 'team',
      data: { userGroups: ['interne' as const], name: `${prefix} Team`, teamType: projectTeam.id, tools: [tool.id] } as RequiredDataFromCollectionSlug<'team'>,
    })

    const found = await payload.findByID({ collection: 'verktoy', id: tool.id, depth: 0 })

    expect(found.teams?.docs).toEqual([team.id])
  })

  describe('the person responsible (VK-09, VK-10)', () => {
    let person: Person
    let other: Person
    let responsible: User
    let bystander: User
    let editor: User
    let own: Tool

    const makePerson = (n: string) =>
      payload.create({
        collection: 'personer',
        data: {
          firstName: 'Kari',
          lastName: n,
          email: `${prefix}-${n}@example.com`,
          employeeNumber: `${prefix}-${n}`,
          locationCode: 'LEIK',
        } as RequiredDataFromCollectionSlug<'personer'>,
      })
    const makeUser = (n: string, p?: Person, roles?: User['roles']) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-user-${n}@example.com`, password: 'test-password', person: p?.id, roles },
      })
    const reqFor = (u: User) => createLocalReq({ user: { ...u, collection: 'brukere' } }, payload)
    const mayUseAdminPanel = async (u: User) =>
      payload.collections.brukere.config.access.admin!({ req: await reqFor(u) })
    const change = (u: User, id: number, data: Partial<Tool>) =>
      payload.update({ collection: 'verktoy', id, data, depth: 0, ...as(u) })

    beforeAll(async () => {
      person = await makePerson('ansvarlig')
      other = await makePerson('annen')
      responsible = await makeUser('ansvarlig', person)
      bystander = await makeUser('annen', other)
      editor = await makeUser('redaktor', undefined, ['editor'])
      own = await payload.create({ collection: 'verktoy', data: toolData('Eget', { responsible: person.id }), ...as(editor) })
    })

    it('VK-09, FO-02: is on the tool, and the tool on the person, for everyone signed in', async () => {
      const found = await payload.findByID({ collection: 'verktoy', id: own.id, depth: 1, ...as(user) })
      expect(found.responsible).toMatchObject({ id: person.id, fullName: 'Kari ansvarlig' })

      const onPerson = await payload.findByID({ collection: 'personer', id: person.id, depth: 0, ...as(user) })
      expect(onPerson.tools?.docs).toEqual([own.id])
    })

    it('VK-10: may change their own tool, and no other', async () => {
      expect((await change(responsible, own.id, { description: 'Ny tekst.' })).description).toBe('Ny tekst.')
      await expect(change(responsible, tool.id, { description: 'Nei' })).rejects.toThrow()
      await expect(change(bystander, own.id, { description: 'Nei' })).rejects.toThrow()
      // Without a linked person, a tool with nobody responsible isn't theirs.
      await expect(change(user, tool.id, { description: 'Nei' })).rejects.toThrow()
    })

    it('VK-10: may not create or delete tools', async () => {
      await expect(
        payload.create({ collection: 'verktoy', data: toolData('Nytt', { responsible: person.id }), ...as(responsible) }),
      ).rejects.toThrow()
      await expect(payload.delete({ collection: 'verktoy', id: own.id, ...as(responsible) })).rejects.toThrow()
    })

    it('VK-10: is chosen by administrators and redaktører, not by the person themselves', async () => {
      const unchanged = await change(responsible, own.id, { responsible: other.id })
      expect(unchanged.responsible).toBe(person.id)
    })

    it('VK-10: uses the admin panel, with only their own tools in the list, until someone else takes over', async () => {
      const { baseFilter } = payload.collections.verktoy.config.admin
      const filter = async (u: User) => baseFilter!({ req: await reqFor(u), limit: 10, page: 1, sort: 'name' })

      expect(await mayUseAdminPanel(responsible)).toBe(true)
      expect(await mayUseAdminPanel(bystander)).toBe(false)
      expect(await mayUseAdminPanel(user)).toBe(false)
      expect(await filter(responsible)).toEqual({ responsible: { equals: person.id } })
      expect(await filter(user)).toEqual({ id: { in: [] } })
      expect(await filter(editor)).toBeNull()
      const hidden = async (u: User) =>
        hiddenFrom(payload, 'verktoy', await payload.findByID({ collection: 'brukere', id: u.id, depth: 0 }))
      expect(await hidden(responsible)).toBe(false)
      expect(await hidden(editor)).toBe(false)
      expect(await hidden(bystander)).toBe(true)

      await change(editor, own.id, { responsible: other.id })
      expect(await hidden(responsible)).toBe(true)
      expect(await hidden(bystander)).toBe(false)
      expect(await mayUseAdminPanel(responsible)).toBe(false)
      expect(await mayUseAdminPanel(bystander)).toBe(true)
      await expect(change(responsible, own.id, { description: 'Nei' })).rejects.toThrow()
      await change(admin, own.id, { responsible: person.id })
    })

    it('VK-09: is someone who works in Digdir, and doesn’t block saving the tool after they leave', async () => {
      await payload.update({ collection: 'personer', id: person.id, data: { active: false } })
      try {
        const saved = await change(editor, own.id, { description: 'Etter at Kari sluttet.' })
        expect(saved).toMatchObject({ description: 'Etter at Kari sluttet.', responsible: person.id })
        // Someone who has left can't be chosen anew.
        await change(editor, own.id, { responsible: null })
        await expect(change(editor, tool.id, { responsible: person.id })).rejects.toThrow()
      } finally {
        await payload.update({ collection: 'personer', id: person.id, data: { active: true } })
        await change(editor, own.id, { responsible: person.id })
      }
    })
  })
})
