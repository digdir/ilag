import type { Mark } from '../lib/score'
import type { PanelState } from './game'

// The card's board and result as HTML, drawn the same way on the server and
// in the browser after each guess, so there is one way to draw it.

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const markText: Record<Mark, string> = { correct: 'riktig plass', present: 'finnes et annet sted', absent: 'ikke med' }

const sourceText: Record<string, string> = {
  concept: 'Fra begrepet',
  tool: 'Fra verktøyet',
  team: 'Fra teamet',
  unit: 'Fra enheten',
  role: 'Fra rollen',
  'team-type': 'Fra teamtypen',
}

export const guessLabel = (length: number) => `Gjett et ord med ${length} bokstaver`

/** A guess for a screen reader: «ARKIV: A riktig plass, R ikke med, …». */
export const describeRow = (word: string, marks: Mark[]) =>
  `${word}: ${[...word].map((letter, i) => `${letter} ${markText[marks[i]]}`).join(', ')}`

const days = (n: number) => `${n} ${n === 1 ? 'dag' : 'dager'} på rad`

/** The streak: the number of days won in a row, in a flame that is grey at 0. */
export function flameHTML(streak: number): string {
  const label = days(streak)
  return (
    `<span class="flame" role="img" aria-label="${label}" title="${label}"${streak > 0 ? ' data-lit' : ''}>` +
    '<svg viewBox="0 0 24 28" aria-hidden="true">' +
    '<path class="outer" d="M12 .8c.9 4.6 4.3 6.8 6.4 10.2A9 9 0 1 1 4.2 12c.9-2 2.3-3.4 3.6-4.6-.1 2.1.6 3.7 1.9 4.6C9.3 7.9 10.2 3.9 12 .8z"/>' +
    '<path class="inner" d="M12 12.5c.6 2.3 2.4 3.4 3.4 5.2a4.6 4.6 0 1 1-8.5.5c.4-1 1.1-1.7 1.9-2.3 0 1 .3 1.8.9 2.3-.2-2.1.9-4 2.3-5.7z"/>' +
    `</svg><span class="count" aria-hidden="true">${streak}</span></span>`
  )
}

/** How the newest guess turns over, one box after the other, as in the card's styles. */
export const FLIP_MS = 500
export const STAGGER_MS = 250

/** How long the newest guess takes to turn over. */
export const revealMs = (length: number) => (length - 1) * STAGGER_MS + FLIP_MS

/** The board; with `reveal`, the newest guess turns over box by box. */
export function boardHTML(state: PanelState, reveal = false): string {
  const game = state.game
  if (!game) return ''
  const rows: string[] = []
  for (let i = 0; i < game.maxGuesses; i++) {
    const row = game.rows[i]
    if (row) {
      const turning = reveal && i === game.rows.length - 1
      const attrs = turning ? ` data-reveal${game.status === 'won' ? ' data-won' : ''}` : ''
      const tiles = [...row.word]
        .map((l, j) => `<span class="tile" data-mark="${row.marks[j]}"${turning ? ` style="--i: ${j}"` : ''}>${escape(l)}</span>`)
        .join('')
      rows.push(`<li class="row"${attrs} aria-label="${escape(describeRow(row.word, row.marks))}">${tiles}</li>`)
    } else {
      // The row the visitor types into, while the game goes on.
      const current = i === game.rows.length && game.status === 'playing' ? ' data-current' : ''
      rows.push(`<li class="row"${current} aria-hidden="true">${'<span class="tile"></span>'.repeat(game.length)}</li>`)
    }
  }
  const parts = [`<ol class="board" style="--length: ${game.length}" aria-label="Gjetninger">${rows.join('')}</ol>`]


  if (game.status !== 'playing' && game.answer) {
    const won = game.status === 'won'
    parts.push('<div class="result" tabindex="-1">')
    parts.push(
      `<p class="answer">${won ? 'Riktig! ' : ''}Dagens ord var <strong>${escape(game.answer)}</strong>.</p>`,
    )
    if (game.source)
      parts.push(
        `<p class="source">${sourceText[game.source.kind] ?? 'Fra'} <a class="ds-link" href="${escape(game.source.href)}">${escape(game.source.title)}</a></p>`,
      )
    if (state.share)
      parts.push(
        `<button type="button" class="ds-button" data-variant="secondary" data-size="sm" data-share="${escape(state.share)}">Kopier resultat</button>`,
      )
    parts.push('<p class="next">Nytt ord i morgen.</p></div>')
  }
  return parts.join('')
}
