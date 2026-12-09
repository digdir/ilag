import { daysBetween } from './day'

// Which word becomes today's: a random one of those not played in the last
// REST_DAYS days, or, when every word has been played that recently, the one
// played longest ago.

export const REST_DAYS = 60

export interface Candidate {
  id: number | string
  playedOn?: string | null
}

export function pickWord<T extends Candidate>(words: T[], today: string, random: () => number = Math.random): T | null {
  if (!words.length) return null
  const rested = words.filter((w) => !w.playedOn || daysBetween(w.playedOn, today) > REST_DAYS)
  if (rested.length) return rested[Math.floor(random() * rested.length)]
  return [...words].sort((a, b) => (a.playedOn ?? '').localeCompare(b.playedOn ?? ''))[0]
}
