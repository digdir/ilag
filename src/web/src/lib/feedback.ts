import type { Feedback } from '@ilag/shared'

// The categories the form offers, as in FEEDBACK_CATEGORIES in the CMS's
// Feedback collection (TB-01). Medlemskap only on a team's page (TB-06).
// «Nytt team» has a form of its own on Teamoversikt (TB-07).
export const FEEDBACK_CATEGORIES: { value: Feedback['category']; label: string; teamOnly?: boolean }[] = [
  { value: 'faktafeil', label: 'Faktafeil' },
  { value: 'utdatert', label: 'Utdatert' },
  { value: 'uklart', label: 'Uklart' },
  { value: 'mangler', label: 'Mangler' },
  { value: 'medlemskap', label: 'Medlemskap', teamOnly: true },
  { value: 'annet', label: 'Annet' },
]

/** What to do when a field in the form is left empty. */
export const FEEDBACK_ERRORS = {
  category: 'Velg hva tilbakemeldingen gjelder.',
  text: 'Beskriv kort hva som er feil.',
  generalText: 'Skriv tilbakemeldingen din.',
}

/** Someone listed in a team they aren't in, sent from the icon by their name (TB-06). */
export const MEMBERSHIP_CATEGORY: Feedback['category'] = 'medlemskap'

/** The categories the form offers, and /meld-fra accepts, about a page. */
export const feedbackCategories = (page: string) =>
  FEEDBACK_CATEGORIES.filter((c) => !c.teamOnly || feedbackOwner(page).team !== undefined)

export const isFeedbackCategory = (value: unknown, page: string): value is Feedback['category'] =>
  feedbackCategories(page).some((c) => c.value === value)

/**
 * What a page is about decides who gets feedback on it (TB-02): the team on a
 * team's page, the unit on a unit's page, and the administrators everywhere
 * else.
 */
export function feedbackOwner(path: string): { team?: number; unit?: number; label: string } {
  const team = path.match(/^\/organisering\/team\/(\d+)\/?$/)
  if (team) return { team: Number(team[1]), label: 'teameier og teamleder for teamet' }
  const unit = path.match(/^\/organisering\/linjeorganisasjon\/(\d+)\/?$/)
  if (unit) return { unit: Number(unit[1]), label: 'lederen for enheten' }
  return { label: 'administratorene i ilag' }
}

/** The dialog for feedback on ilag as a whole, opened from the banner and the tag in the header (TB-09). */
export const FIRST_VERSION_DIALOG = 'tilbakemelding-ilag'

/** The query /meld-fra adds to the page it sends the visitor back to, so the footer can thank them. */
export const FEEDBACK_SENT = 'tilbakemelding=sendt'
