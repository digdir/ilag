import { defineMiddleware } from 'astro:middleware'
import { currentUser } from '@ilag/shared'

import { conceptsFor } from './lib/cms/concepts'
import { isOffModulePath } from './modules'

// Every page needs a logged-in user (NF-11), except the login page itself.
// Payload owns the session: this only asks it who the cookie belongs to.
// Content is still protected in Payload, whose access control decides what
// each user may read.
const PUBLIC_PATHS = ['/logg-inn', '/logg-inn/']

// Endpoints that answer with data, not a page, and need no concepts to explain.
const DATA_PATHS = ['/sok.json']

export const onRequest = defineMiddleware(async (context, next) => {
  // A module's pages answer 404 while it is off in this installation (ADR-0012, point 20).
  if (isOffModulePath(context.url.pathname))
    return new Response('Fant ikke siden.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })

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
    const target = context.url.pathname + context.url.search
    return context.redirect(`/logg-inn?redirect=${encodeURIComponent(target)}`)
  }

  context.locals.user = user
  if (DATA_PATHS.includes(context.url.pathname)) return next()
  // Start reading the concepts Prose explains (BG-06) now, alongside the
  // page's own reads, instead of after them. The read never fails.
  void conceptsFor(context.locals, context.request.headers.get('cookie'))
  return next()
})
