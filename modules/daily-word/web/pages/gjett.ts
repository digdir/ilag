import type { APIRoute } from 'astro'

import { osloDate } from '../../lib/day'
import { PROGRESS_COOKIE, readProgress, writeProgress } from '../../lib/progress'
import { addGuess } from '../game'

// Takes a guess from the card on the front page, keeps the visitor's progress
// in their cookie, and answers with the card's state, or, for a plain form
// post, sends the visitor back to the card. The core's middleware asks for
// sign-in, and answers 404 while the module is off.

export const prerender = false

const YEAR = 60 * 60 * 24 * 365

export const POST: APIRoute = async ({ request, cookies, redirect, url }) => {
  const form = await request.formData().catch(() => null)
  const guess = String(form?.get('guess') ?? '')
  const progress = readProgress(cookies.get(PROGRESS_COOKIE)?.value, osloDate())
  const { progress: next, state } = await addGuess(request.headers.get('cookie'), progress, guess)
  cookies.set(PROGRESS_COOKIE, writeProgress(next), {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: url.protocol === 'https:',
    maxAge: YEAR,
  })
  if (request.headers.get('accept')?.includes('application/json')) return Response.json(state)
  return redirect('/#modul-daily-word', 303)
}
