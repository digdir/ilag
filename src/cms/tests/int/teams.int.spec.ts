import { createLocalReq, getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { contributionsEndpoint } from '@/collections/TeamMemberships'
import type { Location, Role, Team, TeamType, User } from '@/payload-types'


let payload: Payload
let user: User
let admin: User
let location: Location
let teamLead: Role
let productOwner: Role
let teamMember: Role
let productTeam: TeamType

// Prefix for every test row, so cleanup never touches other data.
const prefix = `int-teams-${Date.now()}`

const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

const person = (n: number) =>
  payload.create({
    collection: 'personer',
    data: {
      firstName: 'Kari',
      lastName: `Nordmann ${n}`,
      email: `${prefix}-${n}@example.com`,
      externalId: `${prefix}-person-${n}`,
      employeeNumber: `${prefix}-${n}`,
      locationCode: location.code,
    } as RequiredDataFromCollectionSlug<'personer'>,
  })

const team = (n: number) =>
  payload.create({
    collection: 'team',
    data: {
      userGroups: ['interne' as const],
      name: `${prefix} Team ${n}`,
      teamType: productTeam.id,
    } as RequiredDataFromCollectionSlug<'team'>,
  })

const ids = (docs: (number | { id: number })[] | undefined) =>
  (docs ?? []).map((d) => (typeof d === 'object' ? d.id : d))

describe('Teams', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    // The administrator first: in an empty database, the first user becomes
    // an administrator whatever their roles.
    admin = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}-admin@example.com`, password: 'test-password', roles: ['admin'] },
    })
    user = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}@example.com`, password: 'test-password' },
    })
    location = await payload.create({
      collection: 'lokasjoner',
      data: { code: `${prefix}-LEI`, name: 'Leikanger' },
    })
    // Roles and team types are content that administrators create.
    const role = (name: string) =>
      payload.create({ collection: 'roller', data: { name: `${prefix} ${name}` } })
    teamLead = await role('Teamleder')
    productOwner = await role('Produkteier')
    teamMember = await role('Teammedlem')
    productTeam = await payload.create({
      collection: 'teamtyper',
      data: { name: `${prefix} Produktteam` },
    })
  })

  afterAll(async () => {
    // Deleting the teams deletes their memberships.
    await payload.delete({ collection: 'team', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'roller', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'teamtyper', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { externalId: { like: prefix } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('TO-02: requires a team type that exists', async () => {
    await expect(
      payload.create({
        collection: 'team',
        data: { userGroups: ['interne' as const], name: `${prefix} Uten type` } as RequiredDataFromCollectionSlug<'team'>,
      }),
    ).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'team',
        data: {
          userGroups: ['interne' as const],
          name: `${prefix} Ukjent type`,
          teamType: 999999999,
        } as RequiredDataFromCollectionSlug<'team'>,
      }),
    ).rejects.toThrow()
  })

  it('TO-14: requires at least one user group', async () => {
    for (const userGroups of [undefined, [] as Team['userGroups']]) {
      await expect(
        payload.create({
          collection: 'team',
          data: { name: `${prefix} Uten brukergruppe`, teamType: productTeam.id, userGroups } as RequiredDataFromCollectionSlug<'team'>,
        }),
      ).rejects.toThrow()
    }
  })

  it('TO-14: refuses a user group that is not in the styringsfundament', async () => {
    await expect(
      payload.create({
        collection: 'team',
        data: { name: `${prefix} Ukjent brukergruppe`, teamType: productTeam.id, userGroups: ['ukjent'] } as unknown as RequiredDataFromCollectionSlug<'team'>,
      }),
    ).rejects.toThrow()
  })

  it('TK-01: lets only administrators create team types', async () => {
    await expect(
      payload.create({ collection: 'teamtyper', data: { name: `${prefix} Squad` }, ...as(user) }),
    ).rejects.toThrow()
    const created = await payload.create({
      collection: 'teamtyper',
      data: { name: `${prefix} Squad`, description: 'Et lite team.' },
      ...as(admin),
    })
    expect(created.description).toBe('Et lite team.')
  })

  it('RO-03: shows the roles relevant for a team type', async () => {
    const coordinator = await payload.create({
      collection: 'roller',
      data: { name: `${prefix} Produkteier for typen`, teamTypes: [productTeam.id] },
    })
    const withRoles = await payload.findByID({ collection: 'teamtyper', id: productTeam.id })
    expect(ids(withRoles.roles?.docs)).toEqual([coordinator.id])
  })

  it('marks new teams as active by default', async () => {
    expect((await team(1)).active).toBe(true)
  })

  it('requires at least one role, chosen by whoever adds the person', async () => {
    const t = await team(2)
    const p = await person(1)
    await expect(
      payload.create({
        collection: 'teammedlemskap',
        data: { team: t.id, person: p.id, roles: [] },
      }),
    ).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'teammedlemskap',
        data: { team: t.id, person: p.id } as RequiredDataFromCollectionSlug<'teammedlemskap'>,
      }),
    ).rejects.toThrow()
  })

  it('allows only one membership per person and team', async () => {
    const t = await team(3)
    const p = await person(2)
    await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: p.id, roles: [teamMember.id] },
    })
    await expect(
      payload.create({
        collection: 'teammedlemskap',
        data: { team: t.id, person: p.id, roles: [productOwner.id] },
      }),
    ).rejects.toThrow()
  })

  it('TO-03, FO-02, RO-05: shows members with their roles on the team, and teams on the person', async () => {
    const t = await team(4)
    const kari = await person(3)
    const ola = await person(4)
    const lead = await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: kari.id, roles: [teamLead.id, productOwner.id] },
    })
    const member = await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: ola.id, roles: [teamMember.id] },
    })

    const found = await payload.findByID({ collection: 'team', id: t.id, depth: 1 })
    expect(ids(found.members?.docs)).toEqual(expect.arrayContaining([lead.id, member.id]))

    const withTeams = await payload.findByID({ collection: 'personer', id: kari.id, depth: 1 })
    expect(ids(withTeams.teams?.docs)).toEqual([lead.id])

    const leads = await payload.find({
      collection: 'teammedlemskap',
      where: { team: { equals: t.id }, roles: { in: [teamLead.id] } },
      depth: 0,
    })
    expect(leads.docs.map((d) => d.person)).toEqual([kari.id])
  })

  it('deletes the memberships with the team', async () => {
    const t = await team(5)
    await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: (await person(5)).id, roles: [teamMember.id] },
    })
    await payload.delete({ collection: 'team', id: t.id })
    const { totalDocs } = await payload.count({
      collection: 'teammedlemskap',
      where: { team: { equals: t.id } },
    })
    expect(totalDocs).toBe(0)
  })

  it('hides teams, roles and memberships from anonymous users', async () => {
    for (const collection of ['team', 'teamtyper', 'roller', 'teammedlemskap'] as const) {
      await expect(payload.find({ collection, overrideAccess: false })).rejects.toThrow()
      await expect(payload.find({ collection, ...as(user) })).resolves.toBeDefined()
    }
  })

  it('TO-08, RO-06: only administrators change teams and memberships for now', async () => {
    const t = await team(6)
    const p = await person(6)
    await expect(
      payload.create({
        collection: 'team',
        data: {
          userGroups: ['interne' as const],
          name: `${prefix} Team 7`,
          teamType: productTeam.id,
        } as RequiredDataFromCollectionSlug<'team'>,
        ...as(user),
      }),
    ).rejects.toThrow()
    await expect(
      payload.update({
        collection: 'team',
        id: t.id,
        data: { name: `${prefix} Nytt navn` },
        ...as(user),
      }),
    ).rejects.toThrow()
    await expect(
      payload.create({
        collection: 'teammedlemskap',
        data: { team: t.id, person: p.id, roles: [teamMember.id] },
        ...as(user),
      }),
    ).rejects.toThrow()

    const membership = await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: p.id, roles: [teamLead.id] },
      ...as(admin),
    })
    expect(ids(membership.roles)).toEqual([teamLead.id])
  })

  it('RO-08: records what a member contributes to the team with, without surrounding spaces', async () => {
    const t = await team(8)
    const filled = await payload.create({
      collection: 'teammedlemskap',
      data: {
        team: t.id,
        person: (await person(80)).id,
        roles: [teamMember.id],
        contributesToTeamWith: `  ${prefix} Frontendutvikler `,
      },
    })
    expect(filled.contributesToTeamWith).toBe(`${prefix} Frontendutvikler`)

    const blank = await payload.create({
      collection: 'teammedlemskap',
      data: { team: t.id, person: (await person(81)).id, roles: [teamMember.id], contributesToTeamWith: '   ' },
    })
    expect(blank.contributesToTeamWith ?? null).toBeNull()
  })

  it('RO-08: suggests each text used on a membership once, sorted, to signed-in users only', async () => {
    const t = await team(9)
    for (const [n, text] of [
      [90, `${prefix} QA`],
      [91, `${prefix} Backendutvikler`],
      [92, `${prefix} QA`],
      [93, null],
    ] as const) {
      await payload.create({
        collection: 'teammedlemskap',
        data: { team: t.id, person: (await person(n)).id, roles: [teamMember.id], contributesToTeamWith: text },
      })
    }

    const suggestions = async (u?: User) => {
      const req = await createLocalReq(u ? { user: { ...u, collection: 'brukere' } } : {}, payload)
      return contributionsEndpoint.handler(req)
    }

    const response = await suggestions(user)
    expect(response.status).toBe(200)
    const { values } = (await response.json()) as { values: string[] }
    expect(values).not.toContain(null)
    expect(values.filter((v) => v.startsWith(`${prefix} `) && !v.includes('Frontend'))).toEqual([
      `${prefix} Backendutvikler`,
      `${prefix} QA`,
    ])

    expect((await suggestions()).status).toBe(401)
  })

  it('RO-02: describes a role after RAMO, with parts that can be filled in later', async () => {
    const created = await payload.create({
      collection: 'roller',
      data: {
        name: `${prefix} Fagkoordinator`,
        role: 'Utpekt som koordinator for fagnettverket.',
        responsibility: 'Sikre at nettverket har et tydelig formål.',
      },
    })
    expect(created.responsibility).toBe('Sikre at nettverket har et tydelig formål.')
    expect(created.authority ?? null).toBeNull()
    expect(created.tasks ?? null).toBeNull()
  })

  it('RO-07: lets only administrators create and delete roles', async () => {
    await expect(
      payload.create({ collection: 'roller', data: { name: `${prefix} Rolle 1` }, ...as(user) }),
    ).rejects.toThrow()

    const created = await payload.create({
      collection: 'roller',
      data: { name: `${prefix} Rolle 2` },
      ...as(admin),
    })
    await expect(
      payload.delete({ collection: 'roller', id: created.id, ...as(user) }),
    ).rejects.toThrow()
    await payload.delete({ collection: 'roller', id: created.id, ...as(admin) })
  })
})
