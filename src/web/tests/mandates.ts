import { json } from './teams'

// Mandates as the CMS returns them in the `mandate` join on Team and Unit.

export const approvedMandate = (overrides: Record<string, unknown> = {}) => ({
  id: 9,
  problem: 'Det er vanskelig å lage **gode** skjema. Se [innsikten](https://example.com/innsikt).',
  outcomes: '- Et nytt skjema på under en dag.\n- Alle skjema er universelt utformet.',
  expectations: 'Teamet eier skjemaverktøyet.',
  collaboration: 'Samarbeider med Team Innlogging.',
  approvedAt: '2026-09-15T00:00:00.000Z',
  _status: 'published',
  status: 'current',
  complete: true,
  missingFields: [],
  ...overrides,
})

export const joined = (...docs: unknown[]) => ({ docs, hasNextPage: false })

// The latest version of a mandate as the CMS returns it from
// /api/mandater/versions: a draft (TO-19), shown to readers unless
// `publishDraft` is false.
export const draftVersion = (overrides: Record<string, unknown> = {}) => ({
  id: 41,
  parent: 9,
  latest: true,
  updatedAt: '2026-12-10T09:30:00.000Z',
  version: {
    ...approvedMandate(),
    problem: 'Det er fortsatt vanskelig å lage skjema, og nå også å endre dem.',
    approvedAt: null,
    _status: 'draft',
    status: 'draft',
    publishDraft: true,
    ...overrides,
  },
})

/** A fetch stub that answers the versions query with these versions, and everything else with `rest`. */
export const withVersions = (rest: (url: string) => Response | Promise<Response>, ...versions: unknown[]) =>
  async (url: string) =>
    new URL(url).pathname === '/api/mandater/versions' ? json({ docs: versions, hasNextPage: false }) : rest(url)
