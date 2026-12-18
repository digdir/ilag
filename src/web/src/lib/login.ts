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
