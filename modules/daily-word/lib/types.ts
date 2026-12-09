import type { Mark } from './score'

// What the game's endpoints answer, for the backend and the card alike.

export interface Today {
  date: string
  length: number
  maxGuesses: number
}

export interface GuessResult extends Today {
  rows: { word: string; marks: Mark[] }[]
  status: 'playing' | 'won' | 'lost'
  /** Only once the game is over. */
  answer?: string
  source?: { kind: string; title: string; href: string }
}
