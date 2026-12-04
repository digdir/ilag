import { ContractError, visitorFetch } from '@ilag/contract/rest'

import { finishGame, readProgress, writeProgress, type Progress } from '../lib/progress'
import { normalize } from '../lib/score'
import { shareText } from '../lib/share'
import type { GuessResult, Today } from '../lib/types'

// The card's side of the game, on the server: asks the module's endpoints as
// the visitor, with the guesses from the visitor's progress cookie.

export interface PanelState {
  /** Null when there is no word today, or the game can't be reached. */
  game: GuessResult | null
  unavailable?: 'none' | 'error'
  stats: { played: number; won: number; streak: number; maxStreak: number }
  /** Why the last guess wasn't counted. */
  error?: string
  /** The result to copy, once the game is over. */
  share?: string
}

const statsOf = ({ played, won, streak, maxStreak }: Progress) => ({ played, won, streak, maxStreak })

const errorOf = (err: unknown) =>
  err instanceof ContractError && err.body && typeof err.body === 'object' && 'error' in err.body ? String(err.body.error) : undefined

const withShare = (game: GuessResult, progress: Progress, error?: string): PanelState => ({
  game,
  stats: statsOf(progress),
  error,
  share:
    game.status === 'playing'
      ? undefined
      : shareText(game.date, game.rows.map((r) => r.marks), game.status === 'won', game.maxGuesses),
})

/** The card as the progress has it. Guesses the core no longer accepts start the day over. */
export async function loadState(cookie: string | null, progress: Progress, error?: string): Promise<PanelState> {
  const api = visitorFetch(cookie)
  let today: Today
  try {
    today = await api<Today>('/dagens-ord/i-dag')
  } catch (err) {
    const none = err instanceof ContractError && err.status === 404
    return { game: null, unavailable: none ? 'none' : 'error', stats: statsOf(progress) }
  }
  const empty: GuessResult = { ...today, rows: [], status: 'playing' }
  if (!progress.guesses.length || progress.date !== today.date) return withShare(empty, progress, error)
  try {
    const game = await api<GuessResult>('/dagens-ord/gjett', { method: 'POST', json: { date: today.date, guesses: progress.guesses } })
    return withShare(game, progress, error)
  } catch (err) {
    if (err instanceof ContractError && err.status < 500) return withShare(empty, progress, error)
    return { game: null, unavailable: 'error', stats: statsOf(progress) }
  }
}

/** Adds a guess. A guess the core refuses isn't counted, and its reason comes back with the card. */
export async function addGuess(cookie: string | null, progress: Progress, guess: string): Promise<{ progress: Progress; state: PanelState }> {
  if (progress.done) return { progress, state: await loadState(cookie, progress) }
  const guesses = [...progress.guesses, normalize(guess)]
  try {
    const game = await visitorFetch(cookie)<GuessResult>('/dagens-ord/gjett', {
      method: 'POST',
      json: { date: progress.date, guesses },
    })
    let next: Progress = { ...progress, guesses }
    if (game.status !== 'playing') next = finishGame(next, game.status === 'won')
    return { progress: next, state: withShare(game, next) }
  } catch (err) {
    if (err instanceof ContractError && err.status === 409) {
      // A new day began in Oslo: keep the numbers and start today's game.
      const body = err.body as { date?: string } | undefined
      const next = readProgress(writeProgress({ ...progress, date: '1970-01-01' }), body?.date ?? progress.date)
      return { progress: next, state: await loadState(cookie, next, 'Det er en ny dag, med et nytt ord.') }
    }
    if (err instanceof ContractError && err.status < 500)
      return { progress, state: await loadState(cookie, progress, errorOf(err) ?? 'Det gikk ikke å gjette det ordet.') }
    return { progress, state: { game: null, unavailable: 'error', stats: statsOf(progress) } }
  }
}
