import type { Mandate } from '@ilag/shared'

// The shape the mandate section works with. src/lib/cms/mandates.ts builds it
// from the mandate that Team and Unit join in, and the latest draft.

/** One of the four fields from the mandate template (TO-09, Vedlegg 3). */
export type MandateField = {
  name: 'problem' | 'outcomes' | 'expectations' | 'collaboration'
  label: string
  /** The field's markdown, or null if it isn't filled in. */
  text: string | null
}

/** One version of a team's or a unit's mandate, as the visitor may see it. */
export type MandateView = {
  /** Utkast or gjeldende (TO-16, LO-04). */
  status: NonNullable<Mandate['status']>
  /** The date of the approval, as an ISO date at midnight UTC; null for a draft. */
  approvedAt: string | null
  /** The four fields, in the template's order. */
  fields: MandateField[]
  /** The labels of the fields that are empty (TO-10). */
  missing: string[]
}

/** The latest draft, not approved yet. */
export type MandateDraftView = MandateView & {
  status: 'draft'
  /** When the draft was last saved, as an ISO timestamp. */
  updatedAt: string
  /** Whether it is shown to everyone signed in (`publishDraft`, TO-19). Otherwise only those who edit the mandate see it. */
  shown: boolean
}

/**
 * What the visitor may see of a team's or a unit's mandate (TO-04, LO-02,
 * TO-19): the approved version and the latest draft, either of which may be
 * missing.
 */
export type MandateSection = {
  current: MandateView | null
  draft: MandateDraftView | null
}
