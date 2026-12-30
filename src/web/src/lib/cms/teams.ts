import {
  authHeaders,
  PayloadSDKError,
  sdk,
  type Team,
  type TeamMembership,
} from '@ilag/shared'

import type { Member, TeamSummary, TeamWithMembers } from '../../types/team'
import { getMandateDraft, mandateFrom } from './mandates'
import { isPopulated } from '../populated'

// The team queries the pages use. Reads as the visitor, so Payload's access
// control decides what comes back. The members join on Team brings each
// membership with its person and roles (maxDepth in Teams.ts).

/** All active teams by name, with their members (TO-01, TO-03). */
export async function getTeams(cookie: string | null): Promise<TeamWithMembers[]> {
  return findActiveTeams(cookie)
}

/** The active teams of a team type by name, with their members (TK-01). */
export async function getTeamsOfType(teamTypeId: number, cookie: string | null): Promise<TeamWithMembers[]> {
  return findActiveTeams(cookie, teamTypeId)
}

/** How many active teams the visitor can see of each team type, by its id. */
export async function countTeamsByType(cookie: string | null): Promise<Map<number, number>> {
  const { docs } = await sdk.find(
    {
      collection: 'team',
      where: { active: { equals: true } },
      select: { teamType: true },
      depth: 0,
      pagination: false,
    },
    { headers: authHeaders(cookie) },
  )
  const counts = new Map<number, number>()
  for (const { teamType } of docs) {
    const id = typeof teamType === 'object' ? teamType?.id : teamType
    if (id != null) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return counts
}

async function findActiveTeams(cookie: string | null, teamTypeId?: number): Promise<TeamWithMembers[]> {
  const where = {
    active: { equals: true },
    ...(teamTypeId === undefined ? {} : { teamType: { equals: teamTypeId } }),
  }
  const { docs } = await sdk.find(
    // The overviews show no mandate, so it isn't fetched.
    { collection: 'team', where, sort: 'name', pagination: false, joins: { mandate: false } },
    { headers: authHeaders(cookie) },
  )
  return docs.map(withMembers)
}

/** One team with its members, or null if it doesn't exist or the visitor may not see it. */
export async function getTeam(id: string, cookie: string | null): Promise<TeamWithMembers | null> {
  if (!/^\d+$/.test(id)) return null
  try {
    // Depth 3 reaches the people's location and units (team → membership →
    // person → location), for the team owner. It would also fill in each
    // person's manager and teams and each unit's people, so `populate` keeps
    // only the fields the page shows from each collection.
    const [team, draft] = await Promise.all([
      sdk.findByID(
        {
          collection: 'team',
          id: Number(id),
          depth: 3,
          populate: {
            team: { name: true },
            teamtyper: { name: true },
            personer: { fullName: true, active: true, location: true, units: true },
            roller: { name: true, code: true },
            lokasjoner: { name: true },
            enheter: { name: true },
            verktoy: { name: true, toolType: true },
          },
        },
        { headers: authHeaders(cookie) },
      ),
      // The latest draft of the mandate (TO-19), beside the approved one.
      getMandateDraft({ team: Number(id) }, cookie),
    ])
    return { ...withMembers(team), mandate: mandateFrom(team.mandate, draft) }
  } catch (err) {
    if (err instanceof PayloadSDKError && err.status === 404) return null
    throw err
  }
}

/**
 * The active teams the visitor's person is a member of, by name, for the
 * front page (FS-08). Empty when the visitor has no person.
 */
export async function getMyTeams(personId: number | null, cookie: string | null): Promise<TeamSummary[]> {
  if (personId === null) return []
  // Depth 2 reaches the team type (membership → team → team type); `populate`
  // keeps only what the card shows.
  const { docs } = await sdk.find(
    {
      collection: 'teammedlemskap',
      where: { person: { equals: personId } },
      select: { team: true },
      populate: { team: { name: true, active: true, teamType: true }, teamtyper: { name: true } },
      depth: 2,
      limit: 0,
    },
    { headers: authHeaders(cookie) },
  )
  return docs
    .flatMap((m) => (isPopulated(m.team) && m.team.active ? [m.team] : []))
    .map(toSummary)
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'))
}

/** The active teams that use a tool, by name (VK-11). */
export async function getTeamsUsingTool(toolId: number, cookie: string | null): Promise<TeamSummary[]> {
  const { docs } = await sdk.find(
    {
      collection: 'team',
      where: { active: { equals: true }, tools: { in: [toolId] } },
      select: { name: true, teamType: true },
      populate: { teamtyper: { name: true } },
      depth: 1,
      pagination: false,
    },
    { headers: authHeaders(cookie) },
  )
  return docs.map(toSummary).sort((a, b) => a.name.localeCompare(b.name, 'nb'))
}

const toSummary = ({ id, name, teamType }: Pick<Team, 'id' | 'name' | 'teamType'>): TeamSummary => ({
  id,
  name,
  teamType: typeof teamType === 'object' ? (teamType?.name ?? null) : null,
})

/** The names of the members with a role, by its code (ROLE_CODES). */
export const withRole = (members: Member[], code: string) =>
  members.filter((m) => m.roleCodes.includes(code)).map((m) => m.name)

// The generated types allow a relationship to be either the document or just
// its ID, whatever depth was asked for, so the IDs are left out.
const withMembers = ({ members, teamType, tools, mandate, ...team }: Team): TeamWithMembers => ({
  ...team,
  mandate: mandateFrom(mandate),
  teamType: typeof teamType === 'object' ? teamType : null,
  tools: (tools ?? [])
    .flatMap((t) => (isPopulated(t) ? [{ id: t.id, name: t.name, toolType: t.toolType }] : []))
    .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
  members: (members?.docs ?? [])
    .filter((m) => typeof m === 'object')
    .map(toMember)
    .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
})

const toMember = ({ id, person, roles, contributesToTeamWith }: TeamMembership): Member => ({
  id,
  // Only a person who still works in Digdir has a page to link to.
  personId: typeof person === 'object' && person.active ? person.id : null,
  name: typeof person === 'object' ? (person.fullName ?? '') : '',
  roles: roles.flatMap((r) => (isPopulated(r) ? [r.name] : [])),
  roleCodes: roles.flatMap((r) => (isPopulated(r) && r.code ? [r.code] : [])),
  contributesWith: contributesToTeamWith || null,
  location:
    typeof person === 'object' && typeof person.location === 'object'
      ? (person.location?.name ?? null)
      : null,
  units:
    typeof person === 'object'
      ? (person.units ?? []).flatMap((u) => (typeof u === 'object' ? [u.name] : []))
      : [],
})
