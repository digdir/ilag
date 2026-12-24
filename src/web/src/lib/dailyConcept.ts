import type { ConceptSummary } from '../types/concept'
import { today } from './dates'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The concept of the day (FS-04): the next one in the list each day in Norway,
 * starting over after the last. Everyone sees the same one all day.
 */
export function dailyConcept(concepts: ConceptSummary[], now = new Date()): ConceptSummary | undefined {
  return concepts[(Date.parse(today(now)) / DAY_MS) % concepts.length]
}
