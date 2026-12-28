import { APIError, ValidationError, type Endpoint, type PayloadRequest } from 'payload'

import type { Feedback } from '../payload-types'
import { canEditSharedContent } from '../access/isEditor'
import { isAdmin } from '../access/isAdmin'
import { ROLE_CODES } from '../access/teamEditor'
import { idOf } from '../utils/ids'

// Creates the team or tool a «nytt team» or «nytt verktøy» report asks for,
// from the report as it is saved, and marks it rettet (TB-07, TB-08). The
// administrator or redaktør corrects the report first, in the report itself.

const MEMBER_ROLE = 'teammedlem'

// Only open reports: rettet ones are done, and avviste refused.
export const CREATABLE_STATUSES: readonly string[] = ['ny', 'under-arbeid']

export type Created = { collection: 'team' | 'verktoy'; id: number }

const problem = (status: number, message: string) => new APIError(message, status, null, true)

const missing = (fields: string[]) =>
  problem(400, `Fyll ut ${fields.join(' og ')} i meldingen og lagre den før du oppretter.`)

// The people in a new team with their roles there: one entry per person, so
// someone named both teamleder and teammedlem gets both roles on one
// membership, as TeamMemberships requires.
export const rolesByPerson = (team: {
  owner?: unknown
  lead?: unknown
  members?: unknown[] | null
}): Map<number, string[]> => {
  const people = new Map<number, string[]>()
  const add = (person: unknown, code: string) => {
    const id = idOf(person as number | { id: number } | null)
    if (id == null) return
    const roles = people.get(id) ?? []
    if (!roles.includes(code)) roles.push(code)
    people.set(id, roles)
  }
  add(team.owner, ROLE_CODES.teamOwner)
  add(team.lead, ROLE_CODES.teamLead)
  for (const member of team.members ?? []) add(member, MEMBER_ROLE)
  return people
}

// Everything is written with the user's access, so the collections' own
// access functions decide, and in the request's transaction.
export const createFromRequest = async (req: PayloadRequest, id: number | string): Promise<Created> => {
  const { payload, user } = req
  if (!user) throw problem(401, 'Du må være logget inn.')
  const as = { req, user, overrideAccess: false, depth: 0 } as const

  const report = await payload.findByID({ collection: 'tilbakemeldinger', id, ...as, disableErrors: true })
  if (!report) throw problem(404, 'Fant ikke meldingen.')
  if (report.category !== 'nytt-team' && report.category !== 'nytt-verktoy') {
    throw problem(400, 'Bare meldinger om et nytt team eller et nytt verktøy kan opprettes.')
  }
  const mayCreate = report.category === 'nytt-team' ? isAdmin(user) : canEditSharedContent(user)
  if (!mayCreate) throw problem(403, 'Du har ikke tilgang til å opprette dette.')
  if (!CREATABLE_STATUSES.includes(report.status)) {
    throw problem(409, 'Meldingen er allerede behandlet.')
  }

  let created: Created
  if (report.category === 'nytt-team') {
    const team: Partial<NonNullable<Feedback['newTeam']>> = report.newTeam ?? {}
    const lacking = [!team.name && 'navn', !team.teamType && 'teamtype', !team.userGroups?.length && 'brukergrupper']
    if (lacking.some(Boolean)) throw missing(lacking.filter((f): f is string => Boolean(f)))

    const people = rolesByPerson(team)
    const codes = [...new Set([...people.values()].flat())]
    const { docs: roles } = await payload.find({
      collection: 'roller',
      where: { code: { in: codes } },
      pagination: false,
      req,
      depth: 0,
    })
    const roleId = new Map(roles.map((r) => [r.code, r.id]))
    const absent = codes.filter((c) => !roleId.has(c))
    if (absent.length) throw problem(500, `Rollene ${absent.join(', ')} finnes ikke i ilag.`)

    const doc = await payload.create({
      collection: 'team',
      data: {
        name: team.name!,
        description: team.description,
        teamType: idOf(team.teamType)!,
        userGroups: team.userGroups!,
        active: true,
      },
      ...as,
    })
    for (const [person, personRoles] of people) {
      await payload.create({
        collection: 'teammedlemskap',
        data: { team: doc.id, person, roles: personRoles.map((c) => roleId.get(c)!) },
        ...as,
      })
    }
    created = { collection: 'team', id: doc.id }
  } else {
    const tool: Partial<NonNullable<Feedback['newTool']>> = report.newTool ?? {}
    const lacking = [!tool.name && 'navn', !tool.toolType && 'verktøytype', !tool.description && 'beskrivelse']
    if (lacking.some(Boolean)) throw missing(lacking.filter((f): f is string => Boolean(f)))

    const doc = await payload.create({
      collection: 'verktoy',
      data: {
        name: tool.name!,
        toolType: tool.toolType!,
        description: tool.description!,
        responsible: idOf(tool.responsible),
        resources: tool.url ? [{ label: tool.linkLabel || tool.name!, url: tool.url }] : [],
      },
      ...as,
    })
    created = { collection: 'verktoy', id: doc.id }
  }

  await payload.update({ collection: 'tilbakemeldinger', id: report.id, data: { status: 'rettet' }, ...as })
  return created
}

// The message of a validation error, which names the fields, for the admin panel.
const messageOf = (error: unknown) => {
  if (error instanceof ValidationError) {
    const fields = error.data.errors.map((e) => `${e.label ?? e.path}: ${e.message}`)
    return `Kunne ikke opprette: ${fields.join('; ')}`
  }
  return error instanceof Error ? error.message : String(error)
}

// POST /api/tilbakemeldinger/:id/opprett. All or nothing: a team without its
// members is not created.
export const createFromRequestEndpoint: Endpoint = {
  path: '/:id/opprett',
  method: 'post',
  handler: async (req) => {
    const { payload } = req
    const transactionID = await payload.db.beginTransaction()
    if (!transactionID) return Response.json({ message: 'Databasen startet ingen transaksjon.' }, { status: 500 })
    req.transactionID = transactionID
    try {
      const created = await createFromRequest(req, req.routeParams!.id as string)
      await payload.db.commitTransaction(transactionID)
      return Response.json(created, { status: 201 })
    } catch (error) {
      await payload.db.rollbackTransaction(transactionID)
      const status = error instanceof APIError ? error.status : 500
      if (status >= 500) payload.logger.error({ err: error }, 'Creating from a feedback report failed')
      return Response.json({ message: messageOf(error) }, { status })
    }
  },
}
