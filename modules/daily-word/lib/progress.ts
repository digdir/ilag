import { daysBetween, isDate } from './day'
import { MAX_GUESSES } from './score'

// A player's game and streak, kept in a cookie in their own browser, so the
// module stores nothing about people. The server still checks every guess.
// A cookie that can't be read starts over.

export const PROGRESS_COOKIE = 'ilag-dagens-ord'

export interface Progress {
  /** The day the guesses are for. */
  date: string
  guesses: string[]
  /** Whether today's game has ended, and counted in the numbers below. */
  done: boolean
  played: number
  won: number
  /** Days won in a row, up to the last day won. */
  streak: number
  maxStreak: number
  lastWon: string | null
}

export const freshProgress = (date: string): Progress => ({
  date,
  guesses: [],
  done: false,
  played: 0,
  won: 0,
  streak: 0,
  maxStreak: 0,
  lastWon: null,
})

const count = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0)

/** The progress in a cookie's (decoded) value, moved on to `today`: a new day keeps the numbers and clears the guesses. */
export function readProgress(value: string | undefined | null, today: string): Progress {
  let raw: Record<string, unknown>
  try {
    raw = value ? JSON.parse(value) : {}
    if (!raw || typeof raw !== 'object') raw = {}
  } catch {
    raw = {}
  }
  const guesses = Array.isArray(raw.guesses)
    ? raw.guesses.filter((g): g is string => typeof g === 'string').slice(0, MAX_GUESSES)
    : []
  const lastWon = isDate(raw.lastWon) ? raw.lastWon : null
  const progress: Progress = {
    date: isDate(raw.date) ? raw.date : today,
    guesses,
    done: raw.done === true,
    played: count(raw.played),
    won: count(raw.won),
    streak: count(raw.streak),
    maxStreak: count(raw.maxStreak),
    lastWon,
  }
  if (progress.date !== today) {
    progress.date = today
    progress.guesses = []
    progress.done = false
  }
  // A streak ends when a day goes by without a win.
  if (progress.lastWon && daysBetween(progress.lastWon, today) > 1) progress.streak = 0
  return progress
}

/** The cookie's value; Astro encodes it for the header. */
export const writeProgress = (progress: Progress): string => JSON.stringify(progress)

/** Counts today's game once it has ended. */
export function finishGame(progress: Progress, won: boolean): Progress {
  if (progress.done) return progress
  const next = { ...progress, done: true, played: progress.played + 1 }
  if (won) {
    const continues = next.lastWon !== null && daysBetween(next.lastWon, next.date) === 1
    next.streak = continues ? next.streak + 1 : 1
    next.maxStreak = Math.max(next.maxStreak, next.streak)
    next.won += 1
    next.lastWon = next.date
  } else {
    next.streak = 0
  }
  return next
}
