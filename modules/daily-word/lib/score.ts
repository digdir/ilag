// Scoring a guess against the answer, as in Wordle: a letter in the right
// place is correct; a letter elsewhere in the answer is present, but only as
// many times as the answer has it left over; the rest are absent.

export type Mark = 'correct' | 'present' | 'absent'

export const MIN_LENGTH = 5
export const MAX_LENGTH = 8
export const MAX_GUESSES = 6

/** A guess or answer as the game compares them: trimmed, in capitals. */
export const normalize = (word: string): string => word.trim().toLocaleUpperCase('nb-NO')

export const isWordShape = (word: string): boolean => /^[A-ZÆØÅ]{5,8}$/.test(word)

export function score(guess: string, answer: string): Mark[] {
  const g = [...guess]
  const a = [...answer]
  const marks: Mark[] = g.map(() => 'absent')
  const left = new Map<string, number>()
  g.forEach((letter, i) => {
    if (letter === a[i]) marks[i] = 'correct'
    else left.set(a[i], (left.get(a[i]) ?? 0) + 1)
  })
  g.forEach((letter, i) => {
    if (marks[i] === 'correct') return
    const n = left.get(letter) ?? 0
    if (n > 0) {
      marks[i] = 'present'
      left.set(letter, n - 1)
    }
  })
  return marks
}
