import type { CoreContract } from '@ilag/contract'
import type { Endpoint, PayloadRequest } from 'payload'

import { osloDate } from '../lib/day'
import { pickWord } from '../lib/pick'
import { MAX_GUESSES, isWordShape, normalize, score } from '../lib/score'
import type { GuessResult, Today } from '../lib/types'
import { PLAY_CONTEXT, slug } from './collection'
import { dictionary } from './dictionary'

// The game's endpoints, /api/dagens-ord/i-dag and /gjett, as the player.
// They are the collection's own endpoints, which Payload matches before its
// /api/dagens-ord/:id. They keep no
// state: the player's browser sends all of today's guesses each time, and
// gets the marks back. The answer is only in the reply once the game is over.

type Contract = (req: PayloadRequest) => CoreContract

export interface WordDoc {
  id: number
  word: string
  sourceKind: string
  sourceId: string
  approved?: boolean | null
  playedOn?: string | null
}

/** Reads and writes the module's words as the player, for the game only. */
const asPlayer = (req: PayloadRequest) => {
  req.context = { ...req.context, [PLAY_CONTEXT]: true }
  return { req, overrideAccess: false, depth: 0 } as const
}

const approvedWords = async (req: PayloadRequest): Promise<WordDoc[]> =>
  (
    await req.payload.find({
      collection: slug,
      where: { approved: { equals: true } },
      pagination: false,
      sort: 'id',
      ...asPlayer(req),
    })
  ).docs as unknown as WordDoc[]

/**
 * Today's word. The first request of the day picks one and marks it. Two
 * requests at once may each mark one; then both take the lowest ID marked
 * today, so everyone gets the same word.
 */
export async function todaysWord(req: PayloadRequest, today: string, random?: () => number): Promise<WordDoc | null> {
  const words = await approvedWords(req)
  const marked = () => words.filter((w) => w.playedOn === today).sort((a, b) => a.id - b.id)[0] ?? null
  if (marked()) return marked()
  const word = pickWord(words, today, random)
  if (!word) return null
  await req.payload.update({ collection: slug, id: word.id, data: { playedOn: today }, ...asPlayer(req) })
  const again = await approvedWords(req)
  return again.filter((w) => w.playedOn === today).sort((a, b) => a.id - b.id)[0] ?? null
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

export const gameEndpoints = (enabled: boolean, contract: Contract): Endpoint[] => {
  const guard = async (req: PayloadRequest) => {
    if (!enabled) return json({ error: 'Not found' }, 404)
    if (!(await contract(req).visitor()).signedIn) return json({ error: 'Unauthorized' }, 401)
    return null
  }

  return [
    {
      path: '/i-dag',
      method: 'get',
      handler: async (req) => {
        const refused = await guard(req)
        if (refused) return refused
        const date = osloDate()
        const word = await todaysWord(req, date)
        if (!word) return json({ error: 'Ingen ord i dag' }, 404)
        return json({ date, length: [...word.word].length, maxGuesses: MAX_GUESSES } satisfies Today)
      },
    },
    {
      path: '/gjett',
      method: 'post',
      handler: async (req) => {
        const refused = await guard(req)
        if (refused) return refused
        const body = (typeof req.json === 'function' ? await req.json().catch(() => ({})) : {}) as { date?: unknown; guesses?: unknown }
        const date = osloDate()
        if (body.date !== date) return json({ error: 'Ny dag', date }, 409)
        if (!Array.isArray(body.guesses) || body.guesses.some((g) => typeof g !== 'string'))
          return json({ error: 'Ugyldig forespørsel' }, 400)
        const word = await todaysWord(req, date)
        if (!word) return json({ error: 'Ingen ord i dag' }, 404)

        const answer = word.word
        const length = [...answer].length
        const guesses = (body.guesses as string[]).map(normalize)
        if (guesses.length > MAX_GUESSES || guesses.slice(0, -1).includes(answer))
          return json({ error: 'Spillet er over' }, 400)
        const words = dictionary()
        const others = new Set((await approvedWords(req)).map((w) => w.word))
        for (const [index, guess] of guesses.entries()) {
          if ([...guess].length !== length || !isWordShape(guess))
            return json({ error: `Ordet har ${length} bokstaver`, index }, 422)
          if (!words.has(guess) && !others.has(guess)) return json({ error: 'Kjenner ikke det ordet', index }, 422)
        }

        const rows = guesses.map((g) => ({ word: g, marks: score(g, answer) }))
        const won = guesses.at(-1) === answer
        const status = won ? 'won' : guesses.length === MAX_GUESSES ? 'lost' : 'playing'
        const result: GuessResult = { date, length, maxGuesses: MAX_GUESSES, rows, status }
        if (status !== 'playing') {
          result.answer = answer
          const kind = word.sourceKind as Parameters<CoreContract['catalogItem']>[0]
          const item = await contract(req).catalogItem(kind, word.sourceId)
          if (item) result.source = { kind: item.kind, title: item.title, href: item.href }
        }
        return json(result)
      },
    },
  ]
}
