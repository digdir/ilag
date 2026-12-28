import type { ConceptSource } from '../types/concept'

// The sources of the concepts (BG-04) by their stored value. The same values
// as CONCEPT_SOURCES in the CMS (collections/Concepts.ts).
const SOURCE_LABELS: Record<ConceptSource, string> = {
  ilag: 'Definert i ilag',
  'digdir-2-0': 'Digdir 2.0',
  'team-agile': 'Team Agile',
  prosjektveiviseren: 'Prosjektveiviseren',
  'smidige-begreper': 'Prosjektveiviseren · smidige begreper',
  produktveilederen: 'Produktveilederen',
}

/** Where a concept is from, such as «Definert i ilag | Produktveilederen». */
export const sourceLabel = (sources: ConceptSource[]) => sources.map((source) => SOURCE_LABELS[source]).join(' | ')

/** The sources the concept list can be filtered by, as in the ilag 2.0 design. */
export const SOURCE_FILTERS: { value: ConceptSource; label: string }[] = [
  { value: 'ilag', label: 'ilag' },
  { value: 'prosjektveiviseren', label: 'Prosjektveiviseren' },
  { value: 'smidige-begreper', label: 'Smidige begreper' },
  { value: 'produktveilederen', label: 'Produktveilederen' },
]

/** The filters a concept matches. The smidige begreper are part of Prosjektveiviseren, so they match both. */
export const sourceFilterValues = (sources: ConceptSource[]): ConceptSource[] =>
  sources.flatMap((source) => (source === 'smidige-begreper' ? ['prosjektveiviseren', source] : [source]))
