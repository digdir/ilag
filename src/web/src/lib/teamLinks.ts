import type { Team } from '@ilag/shared'

export type TeamLink = NonNullable<Team['links']>[number]
export type TeamLinkType = NonNullable<TeamLink['type']>

// The kinds of team link (TO-18) by their stored value, in the order the team
// page shows them. The same values as LINK_TYPES in the CMS
// (collections/Teams.ts).
export const LINK_TYPE_LABELS: Record<TeamLinkType, string> = {
  dokumentasjon: 'Dokumentasjon',
  kodelager: 'Kodelager',
  verktoy: 'Verktøy',
  kommunikasjon: 'Kommunikasjon',
  oppgavestyring: 'Oppgavestyring',
}

export type LinkGroup = { type: TeamLinkType | null; label: string; links: TeamLink[] }

/**
 * The links by type, in the order of LINK_TYPE_LABELS, with those without a
 * type last. Types with no links are left out; links keep their order.
 */
export function groupLinks(links: TeamLink[]): LinkGroup[] {
  const types = [...(Object.keys(LINK_TYPE_LABELS) as TeamLinkType[]), null]
  return types.flatMap((type) => {
    const inGroup = links.filter((l) => (l.type ?? null) === type)
    if (!inGroup.length) return []
    return [{ type, label: type ? LINK_TYPE_LABELS[type] : 'Andre lenker', links: inGroup }]
  })
}

/** Where a link goes, such as «github.com», shown under it. Empty if the address can't be read. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
