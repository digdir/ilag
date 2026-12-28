import type { Feedback } from '@ilag/shared'

/** Everything from the ordinary form; the CMS shows it as «Generelt» (TB-01). */
export const GENERAL_CATEGORY: Feedback['category'] = 'annet'

/** What to do when a field in the form is left empty. */
export const FEEDBACK_ERRORS = {
  subject: 'Skriv hva du vil gi tilbakemelding om.',
  text: 'Beskriv kort hva som er feil.',
  generalText: 'Skriv tilbakemeldingen din.',
}

/** Someone listed in a team they aren't in, sent from the icon by their name (TB-06). */
export const MEMBERSHIP_CATEGORY: Feedback['category'] = 'medlemskap'

/**
 * What a page is about decides who gets feedback on it (TB-02): the team on a
 * team's page and its mandate's, the unit on a unit's, and the administrators everywhere
 * else.
 */
export function feedbackOwner(path: string): { team?: number; unit?: number; label: string } {
  const team = path.match(/^\/organisering\/team\/(\d+)(?:\/mandat)?\/?$/)
  if (team) return { team: Number(team[1]), label: 'teameier og teamleder for teamet' }
  const unit = path.match(/^\/organisering\/linjeorganisasjon\/(\d+)(?:\/mandat)?\/?$/)
  if (unit) return { unit: Number(unit[1]), label: 'lederen for enheten' }
  return { label: 'administratorene i ilag' }
}

/** The dialog for feedback on ilag as a whole, opened from the banner and the tag in the header (TB-09). */
export const FIRST_VERSION_DIALOG = 'tilbakemelding-ilag'

/** The query /meld-fra adds to the page it sends the visitor back to, so the footer can thank them. */
export const FEEDBACK_SENT = 'tilbakemelding=sendt'
