import { defineMiddleware } from 'astro:middleware'
import { currentUser } from '@ilag/shared'

import { conceptsFor } from './lib/cms/concepts'
import { LOGGED_OUT_COOKIE } from './lib/login'
import { isPreload, PRELOAD_MAX_AGE } from './lib/preload'

// Every page needs a logged-in user (NF-11), except the login pages and
// the health check, which monitoring reads and which only answers with a status.
// Payload owns the session: this only asks it who the cookie belongs to.
// Content is still protected in Payload, whose access control decides what
// each user may read.
const PUBLIC_PATHS = ['/logg-inn', '/logg-inn/', '/logg-inn/reserve', '/logg-inn/reserve/', '/health', '/health/']

// Endpoints that answer with data, not a page, and need no concepts to explain.
const DATA_PATHS = ['/sok.json']

export const onRequest = defineMiddleware(async (context, next) => {
  if (PUBLIC_PATHS.includes(context.url.pathname)) return next()

  let user
  try {
    user = await currentUser(context.request.headers.get('cookie'))
  } catch {
    // Without the CMS nobody can be checked, so nobody gets in.
    return new Response('ilag får ikke kontakt med innloggingen. Prøv igjen om litt.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  if (!user) {
    // The browser's scripts fetch these, and can't follow a redirect to log in.
    if (DATA_PATHS.includes(context.url.pathname)) return new Response(null, { status: 401 })
    // Not on to the login page, where a silent login would start without a click.
    if (isPreload(context.request.headers)) return new Response(null, { status: 401, headers: { 'Cache-Control': 'no-store' } })
    const target = context.url.pathname + context.url.search
    return context.redirect(`/logg-inn?redirect=${encodeURIComponent(target)}`)
  }

  context.locals.user = user
  // Logged in again, so a later visit without a session may log in silently.
  if (context.cookies.has(LOGGED_OUT_COOKIE)) context.cookies.delete(LOGGED_OUT_COOKIE, { path: '/' })
  if (DATA_PATHS.includes(context.url.pathname)) return next()
  // Start reading the concepts Prose explains (BG-06) now, alongside the
  // page's own reads, instead of after them. The read never fails.
  void conceptsFor(context.locals, context.request.headers.get('cookie'))
  const response = await next()
  // Safari and Firefox only use a preloaded page that may be kept. Pages opened
  // with a click are still always fetched anew. Logging out clears them.
  if (response.status === 200 && isPreload(context.request.headers)) {
    response.headers.set('Cache-Control', `private, max-age=${PRELOAD_MAX_AGE}`)
  }
  return response
})
