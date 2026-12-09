import { describe, expect, it } from 'vitest'

import { daysBetween, osloDate } from '../lib/day'
import { REST_DAYS, pickWord } from '../lib/pick'
import { finishGame, freshProgress, readProgress, writeProgress } from '../lib/progress'
import { isWordShape, normalize, score } from '../lib/score'
import { shareText } from '../lib/share'
import { boardHTML, describeRow, revealMs } from '../web/render'

// The game's rules, without the core. EXPERIMENT for ADR-0012.

describe('Scoring a guess', () => {
  it('marks letters in the right place, elsewhere in the word, and not in it', () => {
    expect(score('STYRE', 'STRAM')).toEqual(['correct', 'correct', 'absent', 'present', 'absent'])
  })

  it('counts a repeated letter only as often as the answer has it', () => {
    // SKJEMA has one E and one K: the first K is right, the other K and the second E are not.
    expect(score('EKKOER', 'SKJEMA')).toEqual(['present', 'correct', 'absent', 'absent', 'absent', 'absent'])
    expect(score('KLOKKE', 'KLOKKE')).toEqual(Array(6).fill('correct'))
  })

  it('takes æ, ø and å as letters of their own', () => {
    expect(score('BLÅBÆR', 'BLABÆR')).toEqual(['correct', 'correct', 'absent', 'correct', 'correct', 'correct'])
  })

  it('compares words in capitals, five to eight letters from A to Å', () => {
    expect(normalize(' innkjøp ')).toBe('INNKJØP')
    expect(isWordShape('INNKJØP')).toBe(true)
    expect(isWordShape('FIRE')).toBe(false)
    expect(isWordShape('NIBOKSTAV')).toBe(false)
    expect(isWordShape('KI-AGENT')).toBe(false)
  })
})

describe('The day', () => {
  it('turns at midnight in Oslo', () => {
    expect(osloDate(new Date('2026-12-02T22:59:00Z'))).toBe('2026-12-02')
    expect(osloDate(new Date('2026-12-02T23:00:00Z'))).toBe('2026-12-03')
    expect(daysBetween('2026-12-31', '2027-01-02')).toBe(2)
  })
})

describe('Picking the word', () => {
  const today = '2026-12-03'

  it('picks among the words not played lately', () => {
    const words = [
      { id: 1, playedOn: '2026-12-01' },
      { id: 2, playedOn: null },
      { id: 3, playedOn: '2026-01-01' },
    ]
    expect(pickWord(words, today, () => 0)?.id).toBe(2)
    expect(pickWord(words, today, () => 0.99)?.id).toBe(3)
  })

  it('takes the one played longest ago when all were played lately', () => {
    const words = [
      { id: 1, playedOn: '2026-12-01' },
      { id: 2, playedOn: '2026-11-20' },
    ]
    expect(daysBetween('2026-11-20', today)).toBeLessThanOrEqual(REST_DAYS)
    expect(pickWord(words, today)?.id).toBe(2)
    expect(pickWord([], today)).toBeNull()
  })
})

describe('The progress cookie', () => {
  it('starts over when the cookie is missing or broken', () => {
    expect(readProgress(undefined, '2026-12-03')).toEqual(freshProgress('2026-12-03'))
    expect(readProgress('{not json', '2026-12-03')).toEqual(freshProgress('2026-12-03'))
    expect(readProgress(JSON.stringify({ played: -4, guesses: 'ARKIV' }), '2026-12-03')).toEqual(freshProgress('2026-12-03'))
  })

  it('keeps the numbers and clears the guesses on a new day', () => {
    const yesterday = { ...freshProgress('2026-12-02'), guesses: ['ARKIV'], done: true, played: 3, won: 2, streak: 2, maxStreak: 2, lastWon: '2026-12-02' }
    const today = readProgress(writeProgress(yesterday), '2026-12-03')

    expect(today).toMatchObject({ date: '2026-12-03', guesses: [], done: false, played: 3, won: 2, streak: 2 })
  })

  it('ends the streak when a day goes by without a win', () => {
    const old = { ...freshProgress('2026-11-30'), streak: 5, maxStreak: 5, lastWon: '2026-11-30' }

    expect(readProgress(writeProgress(old), '2026-12-03')).toMatchObject({ streak: 0, maxStreak: 5 })
  })

  it('counts a won game once, and the days won in a row', () => {
    const before = { ...freshProgress('2026-12-03'), played: 1, won: 1, streak: 1, maxStreak: 1, lastWon: '2026-12-02' }
    const after = finishGame(before, true)

    expect(after).toMatchObject({ done: true, played: 2, won: 2, streak: 2, maxStreak: 2, lastWon: '2026-12-03' })
    expect(finishGame(after, true)).toBe(after)
    expect(finishGame(before, false)).toMatchObject({ played: 2, won: 1, streak: 0, maxStreak: 1 })
  })
})

describe('What the card shows', () => {
  it('shares the day and the pattern, and no words', () => {
    const text = shareText('2026-12-03', [['absent', 'present', 'absent', 'absent', 'absent'], Array(5).fill('correct')], true, 6)

    expect(text).toBe('ilag · Dagens ord 3. des · 2/6\n\n⬜🟨⬜⬜⬜\n🟩🟩🟩🟩🟩')
    expect(shareText('2026-12-03', [], false, 6)).toMatch(/· X\/6/)
  })

  it('reads a guess out letter by letter', () => {
    expect(describeRow('ARKIV', ['correct', 'absent', 'present', 'absent', 'absent'])).toBe(
      'ARKIV: A riktig plass, R ikke med, K finnes et annet sted, I ikke med, V ikke med',
    )
  })

  it('turns only the newest guess over, box by box, and makes a won row jump', () => {
    const rows = [
      { word: 'ALARM', marks: ['correct', 'absent', 'absent', 'present', 'absent'] as ('correct' | 'present' | 'absent')[] },
      { word: 'ARKIV', marks: Array(5).fill('correct') },
    ]
    const state = { game: { date: '', length: 5, maxGuesses: 6, status: 'won' as const, rows }, stats: { played: 1, won: 1, streak: 1, maxStreak: 1 } }

    expect(boardHTML(state)).not.toContain('data-reveal')
    const html = boardHTML(state, true)
    expect(html.match(/data-reveal/g)).toHaveLength(1)
    expect(html).toContain('data-reveal data-won')
    expect(html).toContain('style="--i: 4"')
    expect(revealMs(5)).toBe(1500)
  })
})
