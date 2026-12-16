import type { TeamSummary } from '../types/team'

/** The address of a team's page. */
export const teamHref = (id: number) => `/organisering/team/${id}`

/** A team as a small card in `LinkTiles`, with its type under the name. */
export const teamTile = ({ id, name, teamType }: TeamSummary) => ({ href: teamHref(id), name, meta: teamType })
