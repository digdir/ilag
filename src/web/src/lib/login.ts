import { login } from '@ilag/shared'

import { sameSiteURL } from './paths'

// Silent login: someone already signed in with Entra ID is logged in to ilag
// without pressing a button. The login page sends them to the provider with
// `prompt=none` and comes back to the page they asked for. These cookies stop
// it from doing that when it shouldn't. See ADR-0012.

/**
 * Set by the login page when it tries a silent login. While it lasts, the page
 * shows itself instead of trying again, so a silent login that doesn't end in
 * a session (because the provider wants the user to choose an account, or the
 * session cookie doesn't stick) can't send the browser round in circles.
 */
export const SILENT_ATTEMPT_COOKIE = 'ilag-stille-innlogging'
export const SILENT_ATTEMPT_MAX_AGE = 60

/**
 * Set when someone logs out, so they stay out until they choose to log in
 * again instead of being logged straight back in. It lasts until the browser
 * closes, and the middleware removes it at the next request with a session.
 */
export const LOGGED_OUT_COOKIE = 'ilag-utlogget'

/**
 * A Set-Cookie header for one of these. Neither holds anything secret; they
 * only say which page to show. Without `maxAge`, it lasts until the browser
 * closes.
 */
export const flagCookie = (name: string, url: URL, { path, maxAge }: { path: string; maxAge?: number }) =>
  [
    `${name}=1`,
    `Path=${path}`,
    ...(maxAge === undefined ? [] : [`Max-Age=${maxAge}`]),
    'HttpOnly',
    'SameSite=Lax',
    ...(url.protocol === 'https:' ? ['Secure'] : []),
  ].join('; ')

// Logging in with email and password, which only the break-glass account may
// do (NF-12, ADR-0002). Its form is on /logg-inn/reserve, and on /logg-inn
// only when no provider is configured (ADR-0017).

/** Who people who can't log in should contact. */
export const LOGIN_HELP_EMAIL = 'drift@digdir.no'

/**
 * Where to go after logging in: the page in `redirect`, but only on this
 * site, so a crafted link can't send people elsewhere.
 */
export const loginRedirect = (url: URL): string => {
  const target = sameSiteURL(url.searchParams.get('redirect'), url)
  return target ? target.pathname + target.search + target.hash : '/'
}

export const PASSWORD_LOGIN_FAILED = 'Feil e-post eller passord. Etter fem forsøk blir kontoen låst i ti minutter.'

/**
 * Logs in with the email and password posted by the form. Returns a redirect
 * to `redirect` that passes the session on, or null if Payload refused.
 */
export const passwordLogin = async (request: Request, redirect: string): Promise<Response | null> => {
  const form = await request.formData()
  const cookies = await login(String(form.get('email') ?? ''), String(form.get('password') ?? ''))
  if (!cookies) return null
  const headers = new Headers({ Location: redirect })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(null, { status: 303, headers })
}
