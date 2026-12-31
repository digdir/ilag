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

/** Who gets the feedback from every page (TB-02), as in «sendt til administratorene i ilag». */
export const FEEDBACK_RECIPIENT = 'administratorene i ilag'

/** Who gets a report on membership (TB-06). */
export const MEMBERSHIP_RECIPIENT = 'teameier og teamleder for teamet'

/** The team or unit a page, or its mandate's page, is about, stored with the feedback. */
export function feedbackSubject(path: string): { team?: number; unit?: number } {
  const team = path.match(/^\/organisering\/team\/(\d+)(?:\/mandat)?\/?$/)
  if (team) return { team: Number(team[1]) }
  const unit = path.match(/^\/organisering\/linjeorganisasjon\/(\d+)(?:\/mandat)?\/?$/)
  if (unit) return { unit: Number(unit[1]) }
  return {}
}

/** The dialog for feedback on ilag as a whole, opened from the banner and the tag in the header (TB-09). */
export const FIRST_VERSION_DIALOG = 'tilbakemelding-ilag'

/** The query /meld-fra adds to the page it sends the visitor back to, so the footer can thank them. */
export const FEEDBACK_SENT = 'tilbakemelding=sendt'

/** The same for a report on membership, which goes to others. */
export const MEMBERSHIP_SENT = 'tilbakemelding=medlemskap-sendt'
