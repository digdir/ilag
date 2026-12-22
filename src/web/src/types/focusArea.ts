import type { FocusAreas } from '@ilag/shared'

/** An innsatsområde (IO-01). */
export type FocusArea = Omit<NonNullable<FocusAreas['areas']>[number], 'responsible'> & {
  /** The områdeansvarlig; null if nobody is, or they have left. */
  responsible: { id: number; name: string } | null
}
