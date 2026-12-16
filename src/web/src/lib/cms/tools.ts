import { authHeaders, PayloadSDKError, sdk, type Tool } from '@ilag/shared'

import type { NewTool, ToolDetail, ToolSummary, ToolWithTypes } from '../../types/tool'

// The toolbox queries the pages use. Reads as the visitor, so Payload's access
// control decides what comes back. Depth 1 brings each tool's team types;
// `populate` keeps only their names, and `joins` leaves out the teams that use
// the tool, which its page gets from getTeamsUsingTool. Who is responsible for
// a tool is only on its own page, so the lists leave it out.

const populate = { teamtyper: { name: true } } as const
const select = { responsible: false } as const

/** All tools in the toolbox by name (VK-01). */
export async function getTools(cookie: string | null): Promise<ToolWithTypes[]> {
  const { docs } = await sdk.find(
    { collection: 'verktoy', sort: 'name', pagination: false, depth: 1, select, populate, joins: { teams: false } },
    { headers: authHeaders(cookie) },
  )
  return docs.map(withTypes)
}

/** The tools in the toolbox linked to a team type (VK-05), by name. */
export async function getToolsForTeamType(teamTypeId: number, cookie: string | null): Promise<ToolWithTypes[]> {
  const { docs } = await sdk.find(
    {
      collection: 'verktoy',
      where: { teamTypes: { in: [teamTypeId] } },
      sort: 'name',
      pagination: false,
      depth: 1,
      select,
      populate,
      joins: { teams: false },
    },
    { headers: authHeaders(cookie) },
  )
  return docs.map(withTypes)
}

/** One tool, or null if it doesn't exist or the visitor may not see it. */
export async function getTool(id: string, cookie: string | null): Promise<ToolDetail | null> {
  if (!/^\d+$/.test(id)) return null
  try {
    const tool = await sdk.findByID(
      {
        collection: 'verktoy',
        id: Number(id),
        depth: 1,
        populate: { ...populate, personer: { fullName: true, active: true } },
        joins: { teams: false },
      },
      { headers: authHeaders(cookie) },
    )
    const { responsible } = tool
    return {
      ...withTypes(tool),
      responsible:
        typeof responsible === 'object' && responsible?.active
          ? { id: responsible.id, name: responsible.fullName ?? '' }
          : null,
    }
  } catch (err) {
    if (err instanceof PayloadSDKError && err.status === 404) return null
    throw err
  }
}

// The generated types allow a relationship to be either the document or just
// its ID, whatever depth was asked for, so the IDs are left out.
const withTypes = ({ teamTypes, teams: _teams, responsible: _responsible, ...tool }: Tool): ToolWithTypes => ({
  ...tool,
  teamTypes: (teamTypes ?? [])
    .flatMap((t) => (typeof t === 'object' ? [{ id: t.id, name: t.name }] : []))
    .sort((a, b) => a.name.localeCompare(b.name, 'nb')),
})

/** The tools the visitor is responsible for (FS-08), by name. Empty without a person. */
export async function getMyTools(personId: number | null, cookie: string | null): Promise<ToolSummary[]> {
  if (personId === null) return []
  const { docs } = await sdk.find(
    {
      collection: 'verktoy',
      where: { responsible: { equals: personId } },
      sort: 'name',
      pagination: false,
      depth: 0,
      select: { name: true, toolType: true },
    },
    { headers: authHeaders(cookie) },
  )
  return docs
}

/** The tools most recently added to the toolbox, newest first (FS-05). */
export async function getNewestTools(cookie: string | null, limit = 3): Promise<NewTool[]> {
  const { docs } = await sdk.find(
    {
      collection: 'verktoy',
      sort: '-createdAt',
      limit,
      depth: 0,
      select: { name: true, description: true, createdAt: true },
    },
    { headers: authHeaders(cookie) },
  )
  return docs
}
