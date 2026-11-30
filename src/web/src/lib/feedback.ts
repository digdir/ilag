import type { Feedback } from '@ilag/shared'

// The categories the form offers, as in FEEDBACK_CATEGORIES in the CMS's
// Feedback collection (TB-01), apart from MEMBERSHIP_CATEGORY.
export const FEEDBACK_CATEGORIES: { value: Feedback['category']; label: string }[] = [
  { value: 'faktafeil', label: 'Faktafeil' },
  { value: 'utdatert', label: 'Utdatert' },
  { value: 'uklart', label: 'Uklart' },
  { value: 'mangler', label: 'Mangler' },
  { value: 'annet', label: 'Annet' },
]

/** Someone listed in a team they aren't in (TB-06). Sent only from the icon by their name, so not in the form. */
export const MEMBERSHIP_CATEGORY: Feedback['category'] = 'medlemskap'

/** The categories /meld-fra accepts: the form's, and MEMBERSHIP_CATEGORY. */
export const isFeedbackCategory = (value: unknown): value is Feedback['category'] =>
  value === MEMBERSHIP_CATEGORY || FEEDBACK_CATEGORIES.some((c) => c.value === value)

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

/** The query /meld-fra adds to the page it sends the visitor back to, so the footer can thank them. */
export const FEEDBACK_SENT = 'tilbakemelding=sendt'
