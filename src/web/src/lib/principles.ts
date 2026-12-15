import type { PrincipleArea } from '../types/principle'

// The principle areas (PR-02) by their stored value, in the order the
// chips show them. The same values as PRINCIPLE_AREAS in the CMS
// (collections/Principles.ts).
export const PRINCIPLE_AREA_LABELS: Record<PrincipleArea, string> = {
  felles: 'Alle i Digdir',
  team: 'Team',
  ledelse: 'Ledelse',
  arkitektur: 'Arkitektur',
}

/** The area's label, such as «Ledelse». */
export const principleAreaLabel = (area: PrincipleArea) => PRINCIPLE_AREA_LABELS[area]

/** The principle's code, numbered within its area: `3` for Alle i Digdir, `T1` or `L2` for the others. */
export const principleCode = (area: PrincipleArea, number: number) =>
  area === 'felles' ? `${number}` : `${PRINCIPLE_AREA_LABELS[area][0]}${number}`
