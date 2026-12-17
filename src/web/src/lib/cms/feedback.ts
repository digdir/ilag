import { authHeaders, sdk, type Feedback } from '@ilag/shared'

type NewFeedback = Pick<Feedback, 'category' | 'text' | 'page' | 'contactMe'> & { team?: number; unit?: number }

/** A team to create, as the form on Teamoversikt describes it (TB-07). */
export type NewTeam = { name: string; owner: number; lead?: number; members: number[]; teamType?: number; description?: string }

/**
 * Reports a new team (TB-07) as the visitor. The CMS gives it to the
 * administrators and stores who sent it.
 */
export async function sendNewTeam(newTeam: NewTeam, page: string, cookie: string | null): Promise<void> {
  await sdk.create(
    {
      collection: 'tilbakemeldinger',
      data: { category: 'nytt-team', text: `Nytt team: ${newTeam.name}`, page, newTeam, status: 'ny' },
    },
    { headers: authHeaders(cookie) },
  )
}

/**
 * Reports an error or gap (TB-01) as the visitor. The CMS decides who gets it
 * and stores the reporter only when they may be contacted (TB-02, TB-05).
 */
export async function sendFeedback(data: NewFeedback, cookie: string | null): Promise<void> {
  // The type requires a status; the CMS sets every new one to «ny» anyway.
  await sdk.create({ collection: 'tilbakemeldinger', data: { ...data, status: 'ny' } }, { headers: authHeaders(cookie) })
}
