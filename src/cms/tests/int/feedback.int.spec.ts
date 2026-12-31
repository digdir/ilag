import { createLocalReq, getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import {
  categoryOf,
  countFeedback,
  feedbackListURL,
  showsOverview,
  statusFilterOf,
} from '@/components/feedback/feedbackQuery'
import { createFromRequestEndpoint, rolesByPerson } from '@/feedback/createFromRequest'
import type { Feedback, Person, Team, Unit, User } from '@/payload-types'

// Feedback goes to the administrators and the reporter, and to the team only
// when it is about membership (TB-01–TB-06).

let payload: Payload
let admin: User
let teamOwner: User
let teamLead: User
let unitLeader: User
let reporter: User
let otherUser: User
let editor: User
let integration: User
let team: Team
let otherTeam: Team
let unit: Unit
let teamOwnerPerson: Person
let teamLeadPerson: Person
let teamType: number
const createdRoles: number[] = []

const prefix = `int-feedback-${Date.now()}`

const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

const report = (u: User, extra: Partial<Feedback> = {}) =>
  payload.create({
    collection: 'tilbakemeldinger',
    data: {
      category: 'annet',
      subject: `${prefix} emne`,
      text: `${prefix} feil`,
      page: '/',
      contactMe: true,
      ...extra,
    } as RequiredDataFromCollectionSlug<'tilbakemeldinger'>,
    depth: 0,
    ...as(u),
  })

const readable = async (u: User) => {
  const { docs } = await payload.find({
    collection: 'tilbakemeldinger',
    where: { text: { like: prefix } },
    pagination: false,
    depth: 0,
    ...as(u),
  })
  return docs.map((d) => d.id).sort()
}

// POST /api/tilbakemeldinger/:id/opprett as the user.
const createFrom = async (u: User, id: number) => {
  const req = await createLocalReq({ user: { ...u, collection: 'brukere' } }, payload)
  req.routeParams = { id: String(id) }
  const response = await createFromRequestEndpoint.handler(req)
  return { status: response.status, body: await response.json() }
}

const mayUseAdminPanel = async (u: User) => {
  const req = await createLocalReq({ user: { ...u, collection: 'brukere' } }, payload)
  return payload.collections.brukere.config.access.admin!({ req })
}

describe('Feedback', () => {
  let location: string
  let n = 0
  const person = () =>
    payload.create({
      collection: 'personer',
      data: {
        firstName: 'Kari',
        lastName: `Nordmann ${++n}`,
        email: `${prefix}-person-${n}@example.com`,
        externalId: `${prefix}-person-${n}`,
        employeeNumber: `${prefix}-${n}`,
        locationCode: location,
      } as RequiredDataFromCollectionSlug<'personer'>,
    })
  const userFor = (name: string, p?: Person, roles?: User['roles']) =>
    payload.create({
      collection: 'brukere',
      data: {
        email: `${prefix}-${name}@example.com`,
        password: 'test-password',
        person: p?.id,
        roles,
      },
    })
  const roleWithCode = async (code: string) => {
    const { docs } = await payload.find({ collection: 'roller', where: { code: { equals: code } } })
    if (docs[0]) return docs[0]
    const role = await payload.create({
      collection: 'roller',
      data: { name: `${prefix} ${code}`, code },
    })
    createdRoles.push(role.id)
    return role
  }

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    admin = await userFor('admin', undefined, ['admin'])
    location = (
      await payload.create({
        collection: 'lokasjoner',
        data: { code: `${prefix}-LEI`, name: 'Leikanger' },
      })
    ).code
    teamType = (
      await payload.create({ collection: 'teamtyper', data: { name: `${prefix} Produktteam` } })
    ).id
    const newTeam = (name: string) =>
      payload.create({
        collection: 'team',
        data: { userGroups: ['interne' as const], name: `${prefix} ${name}`, teamType } as RequiredDataFromCollectionSlug<'team'>,
      })
    team = await newTeam('Eget')
    otherTeam = await newTeam('Annet')

    const [ownerP, leadP, unitLeaderP] = await Promise.all([person(), person(), person()])
    teamOwnerPerson = ownerP
    teamLeadPerson = leadP
    const [ownerRole, leadRole] = await Promise.all([
      roleWithCode('teameier'),
      roleWithCode('teamleder'),
    ])
    await payload.create({
      collection: 'teammedlemskap',
      data: { team: team.id, person: ownerP.id, roles: [ownerRole.id] },
    })
    await payload.create({
      collection: 'teammedlemskap',
      data: { team: team.id, person: leadP.id, roles: [leadRole.id] },
    })
    unit = await payload.create({
      collection: 'enheter',
      data: {
        externalUnitId: `${prefix}-unit`,
        name: `${prefix} Enhet`,
        level: 'division',
        leader: unitLeaderP.id,
        advisesAllOfDigdir: false,
        active: true,
      },
    })

    teamOwner = await userFor('owner', ownerP)
    teamLead = await userFor('lead', leadP)
    unitLeader = await userFor('unit-leader', unitLeaderP)
    reporter = await userFor('reporter', await person())
    otherUser = await userFor('other', await person())
    editor = await userFor('editor', await person(), ['editor'])
    integration = await userFor('integration', undefined, ['integration'])
  })

  afterAll(async () => {
    await payload.delete({ collection: 'tilbakemeldinger', where: { text: { like: prefix } } })
    await payload.delete({ collection: 'enheter', where: { externalUnitId: { like: prefix } } })
    await payload.delete({ collection: 'team', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'verktoy', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'teamtyper', where: { name: { like: prefix } } })
    if (createdRoles.length)
      await payload.delete({ collection: 'roller', where: { id: { in: createdRoles } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { externalId: { like: prefix } } })
    await payload.delete({ collection: 'lokasjoner', where: { code: { like: prefix } } })
  })

  it('TB-01: lets anyone signed in report, and not the integration user', async () => {
    const created = await report(otherUser)
    expect(created.status).toBe('ny')
    await expect(report(integration)).rejects.toThrow()
  })

  it('TB-05: stores the reporter only when they may be contacted, and never someone else', async () => {
    const named = await report(reporter, { reporter: otherUser.id, status: 'rettet' })
    expect(named.reporter).toBe(reporter.id)
    expect(named.status).toBe('ny')

    const anonymous = await report(reporter, { contactMe: false, reporter: reporter.id })
    expect(anonymous.reporter).toBeFalsy()
  })

  it('TB-02: shows feedback only to administrators and the reporter, not to the team or unit it is about', async () => {
    const onTeam = await report(reporter, { team: team.id })
    const onOtherTeam = await report(otherUser, { team: otherTeam.id })
    const onUnit = await report(reporter, { unit: unit.id })
    const shared = await report(otherUser, { contactMe: false })

    for (const u of [teamOwner, teamLead, unitLeader]) {
      const visible = await readable(u)
      for (const { id } of [onTeam, onOtherTeam, onUnit, shared]) expect(visible).not.toContain(id)
    }

    const reporterSees = await readable(reporter)
    expect(reporterSees).toContain(onTeam.id)
    expect(reporterSees).toContain(onUnit.id)
    expect(reporterSees).not.toContain(onOtherTeam.id)
    expect(reporterSees).not.toContain(shared.id)

    // Anonymous feedback belongs to no one, not even the one who sent it.
    expect(await readable(otherUser)).not.toContain(shared.id)
    expect(await readable(admin)).toEqual(
      expect.arrayContaining([onTeam.id, onOtherTeam.id, onUnit.id, shared.id]),
    )
  })

  it('TB-06: gives a report on membership to the teameier and teamleder of the team, who set its status', async () => {
    const own = await report(reporter, { category: 'medlemskap', team: team.id })
    const other = await report(reporter, { category: 'medlemskap', team: otherTeam.id })
    for (const u of [teamOwner, teamLead]) {
      const visible = await readable(u)
      expect(visible).toContain(own.id)
      expect(visible).not.toContain(other.id)
    }
    for (const u of [unitLeader, otherUser, editor]) expect(await readable(u)).not.toContain(own.id)

    const updated = await payload.update({
      collection: 'tilbakemeldinger',
      id: own.id,
      data: { status: 'under-arbeid', text: 'Endret', team: otherTeam.id, category: 'annet' },
      depth: 0,
      ...as(teamLead),
    })
    expect(updated).toMatchObject({ status: 'under-arbeid', text: own.text, team: team.id, category: 'medlemskap' })
    await expect(
      payload.update({ collection: 'tilbakemeldinger', id: other.id, data: { status: 'avvist' }, ...as(teamLead) }),
    ).rejects.toThrow()
  })

  it('TB-03: lets only administrators set the status of general feedback, and no one the reporter', async () => {
    const onTeam = await report(reporter, { team: team.id })
    for (const u of [teamOwner, teamLead, reporter, unitLeader, otherUser]) {
      await expect(
        payload.update({
          collection: 'tilbakemeldinger',
          id: onTeam.id,
          data: { status: 'avvist' },
          ...as(u),
        }),
      ).rejects.toThrow()
    }
    const byAdmin = await payload.update({
      collection: 'tilbakemeldinger',
      id: onTeam.id,
      data: { status: 'rettet', reporter: otherUser.id },
      depth: 0,
      ...as(admin),
    })
    expect(byAdmin.status).toBe('rettet')
    expect(byAdmin.reporter).toBe(reporter.id)
    await expect(
      payload.delete({ collection: 'tilbakemeldinger', id: onTeam.id, ...as(teamLead) }),
    ).rejects.toThrow()
  })

  it('TB-07: gives a new team to the administrators and the sender, whom it always stores', async () => {
    const newTeam = {
      name: `${prefix} Nytt`,
      owner: teamOwnerPerson.id,
      lead: teamLeadPerson.id,
      members: [teamLeadPerson.id],
      userGroups: ['interne' as const],
    }
    const created = await report(reporter, {
      category: 'nytt-team',
      newTeam,
      // Neither may decide who gets it, or leave out the sender.
      team: team.id,
      unit: unit.id,
      contactMe: false,
    })
    expect(created).toMatchObject({ newTeam, contactMe: true, reporter: reporter.id, status: 'ny' })
    expect(created.team).toBeFalsy()
    expect(created.unit).toBeFalsy()

    expect(await readable(admin)).toContain(created.id)
    expect(await readable(reporter)).toContain(created.id)
    // Being named as teameier or teamleder gives no access.
    for (const u of [teamOwner, teamLead, unitLeader, otherUser]) {
      expect(await readable(u)).not.toContain(created.id)
    }
  })

  it('TB-07, TO-14: refuses a new team without a name, a teameier or a user group', async () => {
    const newTeam = { name: `${prefix} Nytt`, owner: teamOwnerPerson.id, userGroups: ['interne' as const] }
    for (const incomplete of [
      undefined,
      { ...newTeam, name: '' },
      { ...newTeam, owner: undefined as unknown as number },
      { ...newTeam, userGroups: [] },
      { ...newTeam, userGroups: undefined },
    ]) {
      await expect(
        report(reporter, { category: 'nytt-team', newTeam: incomplete }),
      ).rejects.toThrow()
    }
  })

  it('TO-14: lets a new team sent before user groups get a status', async () => {
    const created = await report(reporter, {
      category: 'nytt-team',
      newTeam: { name: `${prefix} Gammelt`, owner: teamOwnerPerson.id, userGroups: ['interne' as const] },
    })
    // As if it was sent before the field existed.
    await payload.update({ collection: 'tilbakemeldinger', id: created.id, data: { newTeam: { ...created.newTeam, userGroups: [] } } })
    const updated = await payload.update({
      collection: 'tilbakemeldinger',
      id: created.id,
      data: { status: 'rettet' },
      depth: 0,
      ...as(admin),
    })
    expect(updated.status).toBe('rettet')
    expect(updated.newTeam?.userGroups).toEqual([])
  })

  it('TB-07: stores no new team with other feedback', async () => {
    const created = await report(reporter, {
      newTeam: { name: `${prefix} Nytt`, owner: teamOwnerPerson.id },
    })
    expect(created.newTeam?.name).toBeFalsy()
    expect(created.newTeam?.owner).toBeFalsy()
  })

  it('TB-08: gives a new tool to the administrators, the redaktører and the sender, whom it always stores', async () => {
    const newTool = {
      name: `${prefix} Miro`,
      toolType: 'verktoy' as const,
      description: 'Digital tavle',
      responsible: teamLeadPerson.id,
      linkLabel: 'Kom i gang',
      url: 'https://miro.com',
    }
    const created = await report(reporter, {
      category: 'nytt-verktoy',
      newTool,
      team: team.id,
      unit: unit.id,
      contactMe: false,
    })
    expect(created).toMatchObject({ newTool, contactMe: true, reporter: reporter.id, status: 'ny' })
    expect(created.team).toBeFalsy()
    expect(created.unit).toBeFalsy()

    for (const u of [admin, editor, reporter]) expect(await readable(u)).toContain(created.id)
    // Being suggested as responsible gives no access.
    for (const u of [teamOwner, teamLead, unitLeader, otherUser]) {
      expect(await readable(u)).not.toContain(created.id)
    }

    // A redaktør sets its status (TB-03) and corrects the tool before
    // creating it, and changes nothing else.
    const updated = await payload.update({
      collection: 'tilbakemeldinger',
      id: created.id,
      data: { status: 'under-arbeid', text: 'endret', newTool: { ...newTool, name: `${prefix} Miro endret` } },
      depth: 0,
      ...as(editor),
    })
    expect(updated).toMatchObject({ status: 'under-arbeid', text: created.text, newTool: { name: `${prefix} Miro endret` } })
  })

  it('TB-02: gives redaktører no other feedback, not even a new team', async () => {
    const created = await Promise.all([
      report(reporter),
      report(reporter, {
        category: 'nytt-team',
        newTeam: { name: `${prefix} Nytt`, owner: teamOwnerPerson.id, userGroups: ['interne' as const] },
      }),
    ])
    const visible = await readable(editor)
    for (const { id } of created) expect(visible).not.toContain(id)
  })

  it('TB-08: refuses a new tool without a name, with a link that is not http(s), or with a link text and no link', async () => {
    const name = `${prefix} Miro`
    for (const incomplete of [
      undefined,
      { name: '' },
      { name, url: 'javascript:alert(1)' },
      { name, linkLabel: 'Kom i gang' },
    ]) {
      await expect(report(reporter, { category: 'nytt-verktoy', newTool: incomplete })).rejects.toThrow()
    }
  })

  it('TB-08: stores no new tool with other feedback, nor a new team with a new tool', async () => {
    const other = await report(reporter, { newTool: { name: `${prefix} Miro` } })
    expect(other.newTool?.name).toBeFalsy()
    const tool = await report(reporter, {
      category: 'nytt-verktoy',
      newTool: { name: `${prefix} Miro` },
      newTeam: { name: `${prefix} Nytt`, owner: teamOwnerPerson.id },
    })
    expect(tool.newTeam?.name).toBeFalsy()
  })

  it('TB-07: lets only administrators correct a new team', async () => {
    const newTeam = { name: `${prefix} Rettes`, owner: teamOwnerPerson.id, userGroups: ['interne' as const] }
    const created = await report(reporter, { category: 'nytt-team', newTeam })
    const updated = await payload.update({
      collection: 'tilbakemeldinger',
      id: created.id,
      data: { newTeam: { ...newTeam, name: 'endret' } },
      depth: 0,
      ...as(admin),
    })
    expect(updated.newTeam?.name).toBe('endret')
    await expect(
      payload.update({ collection: 'tilbakemeldinger', id: created.id, data: { status: 'avvist' }, ...as(editor) }),
    ).rejects.toThrow()
  })

  it('TB-07: gives each person in a new team one membership with all their roles', () => {
    const people = rolesByPerson({ owner: 1, lead: { id: 2 }, members: [2, 3, 3] })
    expect(Object.fromEntries(people)).toEqual({
      1: ['teameier'],
      2: ['teamleder', 'teammedlem'],
      3: ['teammedlem'],
    })
  })

  it('TB-07: lets an administrator create the team from the report, with its members and their roles', async () => {
    const memberPerson = await person()
    const [ownerRole, leadRole, memberRole] = await Promise.all(
      ['teameier', 'teamleder', 'teammedlem'].map(roleWithCode),
    )
    const created = await report(reporter, {
      category: 'nytt-team',
      newTeam: {
        name: `${prefix} Godkjent`,
        owner: teamOwnerPerson.id,
        lead: teamLeadPerson.id,
        members: [teamLeadPerson.id, memberPerson.id],
        teamType,
        userGroups: ['interne', 'innbyggarar'],
        description: 'Et nytt team',
      },
    })

    // Not the team's would-be owner, a redaktør or the reporter.
    for (const u of [teamOwner, editor, reporter]) {
      expect((await createFrom(u, created.id)).status).toBeGreaterThanOrEqual(403)
    }

    const { status, body } = await createFrom(admin, created.id)
    expect(status).toBe(201)
    expect(body.collection).toBe('team')
    const team = await payload.findByID({ collection: 'team', id: body.id, depth: 0 })
    expect(team).toMatchObject({
      name: `${prefix} Godkjent`,
      teamType,
      userGroups: ['interne', 'innbyggarar'],
      description: 'Et nytt team',
      active: true,
    })
    const { docs: memberships } = await payload.find({
      collection: 'teammedlemskap',
      where: { team: { equals: team.id } },
      depth: 0,
    })
    const roles = Object.fromEntries(memberships.map((m) => [m.person, [...(m.roles as number[])].sort()]))
    expect(roles).toEqual({
      [teamOwnerPerson.id]: [ownerRole.id],
      [teamLeadPerson.id]: [leadRole.id, memberRole.id].sort(),
      [memberPerson.id]: [memberRole.id],
    })
    expect((await payload.findByID({ collection: 'tilbakemeldinger', id: created.id })).status).toBe('rettet')

    // Done once: a second time, or a refused report, is turned away.
    expect((await createFrom(admin, created.id)).status).toBe(409)
    const refused = await report(reporter, {
      category: 'nytt-team',
      newTeam: { name: `${prefix} Avvist`, owner: teamOwnerPerson.id, teamType, userGroups: ['interne'] },
    })
    await payload.update({ collection: 'tilbakemeldinger', id: refused.id, data: { status: 'avvist' } })
    expect((await createFrom(admin, refused.id)).status).toBe(409)
  })

  it('TB-07: creates nothing from a report that lacks what a team needs', async () => {
    const created = await report(reporter, {
      category: 'nytt-team',
      newTeam: { name: `${prefix} Uten type`, owner: teamOwnerPerson.id, userGroups: ['interne'] },
    })
    const { status, body } = await createFrom(admin, created.id)
    expect(status).toBe(400)
    expect(body.message).toContain('teamtype')
    expect((await payload.count({ collection: 'team', where: { name: { equals: `${prefix} Uten type` } } })).totalDocs).toBe(0)
    expect((await payload.findByID({ collection: 'tilbakemeldinger', id: created.id })).status).toBe('ny')
  })

  it('TB-07: rolls back the team when a membership fails', async () => {
    const created = await report(reporter, {
      category: 'nytt-team',
      newTeam: { name: `${prefix} Rulles tilbake`, owner: teamOwnerPerson.id, teamType, userGroups: ['interne'] },
    })
    const create = payload.create.bind(payload)
    const spy = vi.spyOn(payload, 'create').mockImplementation(((args: Parameters<typeof create>[0]) => {
      if (args.collection === 'teammedlemskap') throw new Error('Medlemskapet feilet')
      return create(args)
    }) as typeof create)
    try {
      expect((await createFrom(admin, created.id)).status).toBe(500)
    } finally {
      spy.mockRestore()
    }
    expect(
      (await payload.count({ collection: 'team', where: { name: { equals: `${prefix} Rulles tilbake` } } })).totalDocs,
    ).toBe(0)
  })

  it('TB-08: lets a redaktør create the tool from the report, with the responsible person and the link', async () => {
    const created = await report(reporter, {
      category: 'nytt-verktoy',
      newTool: {
        name: `${prefix} Figma`,
        toolType: 'verktoy',
        description: 'Design',
        responsible: teamLeadPerson.id,
        url: 'https://figma.com',
      },
    })
    for (const u of [teamOwner, reporter]) expect((await createFrom(u, created.id)).status).toBeGreaterThanOrEqual(403)

    const { status, body } = await createFrom(editor, created.id)
    expect(status).toBe(201)
    expect(body.collection).toBe('verktoy')
    const tool = await payload.findByID({ collection: 'verktoy', id: body.id, depth: 0 })
    expect(tool).toMatchObject({
      name: `${prefix} Figma`,
      toolType: 'verktoy',
      description: 'Design',
      responsible: teamLeadPerson.id,
      resources: [expect.objectContaining({ label: `${prefix} Figma`, url: 'https://figma.com' })],
    })
    expect((await payload.findByID({ collection: 'tilbakemeldinger', id: created.id })).status).toBe('rettet')
  })

  it('TB-08: gives the link the text from the report', async () => {
    const created = await report(reporter, {
      category: 'nytt-verktoy',
      newTool: {
        name: `${prefix} Miro`,
        toolType: 'verktoy',
        description: 'Tavle',
        linkLabel: 'Kom i gang',
        url: 'https://miro.com',
      },
    })
    const { body } = await createFrom(editor, created.id)
    const tool = await payload.findByID({ collection: 'verktoy', id: body.id, depth: 0 })
    expect(tool.resources).toMatchObject([{ label: 'Kom i gang', url: 'https://miro.com' }])
  })

  it('TB-08: creates no tool without a type and a description', async () => {
    const created = await report(reporter, { category: 'nytt-verktoy', newTool: { name: `${prefix} Halvt` } })
    const { status, body } = await createFrom(editor, created.id)
    expect(status).toBe(400)
    expect(body.message).toContain('verktøytype og beskrivelse')
  })

  it('TB-07, TB-08: creates nothing from other feedback', async () => {
    const created = await report(reporter)
    expect((await createFrom(admin, created.id)).status).toBe(400)
  })

  it('TB-02: gives unit leaders no way into the admin panel, where they have nothing to read', async () => {
    expect(await mayUseAdminPanel(unitLeader)).toBe(false)
    expect(await mayUseAdminPanel(reporter)).toBe(false)
  })

  it('TB-01: files feedback without a category as general, and requires what it is about', async () => {
    expect(await report(reporter, { category: undefined })).toMatchObject({ category: 'annet', subject: `${prefix} emne` })
    await expect(report(reporter, { subject: undefined })).rejects.toThrow()
    await expect(report(reporter, { category: 'medlemskap', subject: undefined })).resolves.toBeTruthy()
  })

  it('TB-01: lets administrators set the status on feedback from before it had a subject', async () => {
    const old = await report(reporter, { team: team.id })
    await payload.db.updateOne({ collection: 'tilbakemeldinger', id: old.id, data: { subject: null } })
    const updated = await payload.update({
      collection: 'tilbakemeldinger',
      id: old.id,
      data: { status: 'rettet' },
      ...as(admin),
    })
    expect(updated.status).toBe('rettet')
  })

  it('TB-02: counts in the overview only the feedback the user may read, by category', async () => {
    const text = `${prefix} oversikt`
    const open = await report(reporter, { team: team.id, text })
    const inProgress = await report(reporter, { team: team.id, text })
    const fixed = await report(reporter, { team: team.id, text, category: 'medlemskap' })
    await report(otherUser, { text, category: 'nytt-verktoy', newTool: { name: `${prefix} Miro` } })
    expect(open.status).toBe('ny')
    await payload.update({ collection: 'tilbakemeldinger', id: inProgress.id, data: { status: 'under-arbeid' } })
    await payload.update({ collection: 'tilbakemeldinger', id: fixed.id, data: { status: 'rettet' } })

    const counts = (u: User) =>
      countFeedback(payload, { ...u, collection: 'brukere' }, { text: { equals: text } })

    expect(await counts(admin)).toEqual([
      { category: 'annet', label: 'Generelt', new: 1, inProgress: 1, total: 2 },
      { category: 'medlemskap', label: 'Medlemskap', new: 0, inProgress: 0, total: 1 },
      { category: 'nytt-verktoy', label: 'Nytt verktøy', new: 1, inProgress: 0, total: 1 },
    ])
    expect((await counts(teamOwner)).map((c) => c.category)).toEqual(['medlemskap'])
    expect((await counts(editor)).map((c) => c.category)).toEqual(['nytt-verktoy'])
    expect((await counts(otherUser)).map((c) => c.category)).toEqual(['nytt-verktoy'])
    expect(await counts(unitLeader)).toEqual([])
  })

  it('links each card to the open feedback of its category, and back', () => {
    const params = (url: string) => Object.fromEntries(new URL(url, 'http://ilag').searchParams)
    expect(showsOverview({})).toBe(true)
    expect(showsOverview({ limit: '10', sort: '-createdAt' })).toBe(true)

    const open = params(feedbackListURL('/admin', { category: 'nytt-team' }))
    expect(showsOverview(open)).toBe(false)
    expect(categoryOf(open)).toBe('nytt-team')
    expect(statusFilterOf(open)).toBe('open')
    expect(JSON.parse(open.columns)).toContain('newTeam.name')

    for (const status of ['rettet', 'avvist', 'all'] as const) {
      const query = params(feedbackListURL('/admin', { category: 'annet', status }))
      expect(statusFilterOf(query)).toBe(status)
    }

    const all = params(feedbackListURL('/admin', { status: 'all' }))
    expect(showsOverview(all)).toBe(false)
    expect(categoryOf(all)).toBeUndefined()
  })
})
