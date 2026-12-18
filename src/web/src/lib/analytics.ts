/**
 * Measuring how ilag is used, with PostHog (NF-08), without sending personal
 * data about others (NF-09), and anonymously, without identifiers, until the
 * visitor accepts cookies (NF-10).
 */

/** Where PostHog stores the data: its EU region. */
export const POSTHOG_EU = 'https://eu.i.posthog.com'

/** What the visitor chose under «Måling av bruk»: `ja` to cookies, `nei`, or nothing yet. */
export type AnalyticsChoice = 'ja' | 'nei'

const CHOICE_KEY = 'ilag-maling-av-bruk'

/** The calls ilag makes on PostHog's `window.posthog`, which its loader in `PostHog.astro` sets up. */
export interface PostHogApi {
  init(key: string, options: Record<string, unknown>): void
  opt_in_capturing(): void
  opt_out_capturing(): void
  /** Only once PostHog's library has loaded, not on the loader's stand-in. */
  get_explicit_consent_status?(): 'granted' | 'denied' | 'pending'
}

declare global {
  interface Window {
    posthog?: PostHogApi
  }
}

export interface AnalyticsConfig {
  /** The PostHog project's key, which is public: it is sent to every browser. */
  key: string
  host: string
}

/**
 * PostHog's project and host from the environment ilag runs in, read when it
 * runs rather than when it is built, so one image serves every environment.
 * Without `POSTHOG_KEY`, such as locally and in the tests, nothing is measured.
 */
export const analyticsConfig = (env: Record<string, string | undefined> = process.env) => {
  const key = env.POSTHOG_KEY?.trim()
  if (!key) return undefined
  return { key, host: env.POSTHOG_HOST?.trim() || POSTHOG_EU } satisfies AnalyticsConfig
}

/** The part of a PostHog event that `sanitizeEvent` reads and changes. */
export interface AnalyticsEvent {
  properties?: Record<string, unknown>
  $set?: Record<string, unknown>
  $set_once?: Record<string, unknown>
}

/** `value` without its query and fragment, when it is an address in ilag. */
const withoutQuery = (value: unknown, origin: string) => {
  if (typeof value !== 'string' || !value.startsWith(origin)) return value
  try {
    const url = new URL(value)
    return url.origin === origin ? url.origin + url.pathname : value
  } catch {
    return value
  }
}

const cleanUrls = (properties: Record<string, unknown> | undefined, origin: string) => {
  if (!properties) return
  for (const [name, value] of Object.entries(properties)) properties[name] = withoutQuery(value, origin)
}

/**
 * Takes out what can name other people before an event leaves the browser
 * (NF-09): the page title, which on a person's page is their name, and the
 * query of addresses in ilag, such as the title of the page a report is about.
 * Addresses keep their path, which only has IDs. The text of what was clicked
 * is left out by `mask_all_text` in `posthogOptions`.
 */
export const sanitizeEvent = <T extends AnalyticsEvent>(event: T, origin: string): T => {
  delete event.properties?.title
  cleanUrls(event.properties, origin)
  cleanUrls(event.$set, origin)
  cleanUrls(event.$set_once, origin)
  return event
}

/**
 * How PostHog is set up. Until the visitor accepts cookies, and after they
 * decline, it counts in cookieless mode: no cookies, no storage and no
 * identifier in the browser (NF-10). The project must allow cookieless events
 * in PostHog's settings, or it drops them.
 */
export const posthogOptions = (host: string, origin: string): Record<string, unknown> => ({
  api_host: host,
  defaults: '2026-08-30',
  cookieless_mode: 'on_reject',
  opt_out_capturing_by_default: true,
  // ilag never tells PostHog who someone is.
  person_profiles: 'never',
  // What was clicked is recorded by its kind and place, not by its text or
  // attributes, which can be a colleague's name (NF-09).
  mask_all_text: true,
  mask_all_element_attributes: true,
  // Recordings and error messages can show anything on the page.
  disable_session_recording: true,
  capture_exceptions: false,
  capture_dead_clicks: false,
  disable_surveys: true,
  disable_conversations: true,
  advanced_disable_flags: true,
  before_send: <T extends AnalyticsEvent>(event: T | null) => event && sanitizeEvent(event, origin),
})

/** What the visitor has chosen, if anything. Storage that can't be read counts as no choice. */
export const analyticsChoice = (storage: Pick<Storage, 'getItem'> = localStorage): AnalyticsChoice | undefined => {
  try {
    const choice = storage.getItem(CHOICE_KEY)
    return choice === 'ja' || choice === 'nei' ? choice : undefined
  } catch {
    return undefined
  }
}

export const saveAnalyticsChoice = (choice: AnalyticsChoice, storage: Pick<Storage, 'setItem'> = localStorage) => {
  try {
    storage.setItem(CHOICE_KEY, choice)
  } catch {
    // The choice holds for this page; the question comes back on the next.
  }
}
