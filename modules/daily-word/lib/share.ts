import type { Mark } from './score'

// The result to paste elsewhere: the day and the pattern, never the words or
// who played.

const tile: Record<Mark, string> = { correct: '🟩', present: '🟨', absent: '⬜' }
const day = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export function shareText(date: string, rows: Mark[][], won: boolean, maxGuesses: number): string {
  const when = day.format(new Date(`${date}T12:00:00Z`)).replace(/\.$/, '')
  const result = `${won ? rows.length : 'X'}/${maxGuesses}`
  return [`ilag · Dagens ord ${when} · ${result}`, '', ...rows.map((marks) => marks.map((m) => tile[m]).join(''))].join('\n')
}
