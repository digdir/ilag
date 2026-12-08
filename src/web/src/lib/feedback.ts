import type { Feedback } from '@ilag/shared'

// The categories the form offers, as in FEEDBACK_CATEGORIES in the CMS's
// Feedback collection (TB-01). Medlemskap only on a team's page (TB-06).
export const FEEDBACK_CATEGORIES: { value: Feedback['category']; label: string; teamOnly?: boolean }[] = [
  { value: 'faktafeil', label: 'Faktafeil' },
  { value: 'utdatert', label: 'Utdatert' },
  { value: 'uklart', label: 'Uklart' },
  { value: 'mangler', label: 'Mangler' },
  { value: 'medlemskap', label: 'Medlemskap', teamOnly: true },
  { value: 'annet', label: 'Annet' },
]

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

/** The query /meld-fra adds to the page it sends the visitor back to, so the footer can thank them. */
export const FEEDBACK_SENT = 'tilbakemelding=sendt'

/**
 * Whether the page has the footer's «Meld fra om feil» dialog: every page
 * but /meld-fra itself, which is the form. The header's menu opens it too.
 */
export const hasReportDialog = (path: string) => path !== '/meld-fra'
