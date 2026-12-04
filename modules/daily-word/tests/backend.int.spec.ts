import type { CoreContract } from '@ilag/contract'
import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { osloDate } from '../lib/day'
import { slug } from '../backend/collection'
import { gameEndpoints, todaysWord } from '../backend/endpoints'

// The backend of «Dagens ord», an integrated module (ADR-0012, points 2, 5, 7
// and 20). Run by the CMS's integration tests, against the core's assembled
// config with the module on. EXPERIMENT for ADR-0012.

process.env.ILAG_MODULES ||= 'weather,daily-word'

let payload: Payload
const prefix = `int-daily-word-${Date.now()}`
type AnyUser = { id: number | string; collection: 'brukere' } & Record<string, unknown>
let editor: AnyUser
let user: AnyUser
let conceptId: string
const ANSWER = 'BLÅBÆR'
const today = osloDate()

const as = (u: AnyUser) => ({ user: u, overrideAccess: false }) as const

const endpoint = (path: string): Endpoint => {
  const endpoints = (payload.collections[slug].config.endpoints || []) as Endpoint[]
  const found = endpoints.find((e) => `/dagens-ord${e.path}` === path)
  if (!found) throw new Error(`No endpoint ${path}`)
  return found
}

const call = async (path: string, u: AnyUser | null, body?: unknown) => {
  const { createLocalReq } = await import('payload')
  const req = await createLocalReq({ user: (u ?? undefined) as never }, payload)
  if (body !== undefined) req.json = async () => body
  const res = await endpoint(path).handler(req)
  return { status: res.status, body: await res.json() }
}

const guess = (guesses: string[], date = today) => call('/dagens-ord/gjett', user, { date, guesses })

describe('The daily-word module', () => {
  beforeAll(async () => {
    const { getPayload } = await import('payload')
    const config = (await import('@payload-config')).default
    payload = await getPayload({ config: await config })
    const make = async (who: string, roles: string[]) => ({
      ...(await payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${who}@example.com`, password: 'test-password', roles } as never,
      })),
      collection: 'brukere' as const,
    })
    await make('admin', ['admin'])
    editor = await make('editor', ['editor'])
    user = await make('user', [])
    conceptId = String(
      (await payload.create({ collection: 'begreper', data: { name: `${prefix} blåbær`, definition: 'Til testen.', autoLink: false } })).id,
    )
  })

  afterAll(async () => {
    await payload.delete({ collection: slug, where: { id: { exists: true } } })
    await payload.delete({ collection: 'begreper', where: { name: { like: prefix } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('keeps its words in a table of its own', () => {
    expect(payload.collections[slug].config.dbName).toBe('daily_words')
  })

  it('lets a redaktør add a word from something the core has, in capitals', async () => {
    const word = await payload.create({
      collection: slug,
      data: { word: 'blåbær', sourceKind: 'concept', sourceId: conceptId, approved: true },
      ...as(editor),
    })

    expect(word.word).toBe(ANSWER)
  })

  it('refuses a word of the wrong length, and a source the core has none of', async () => {
    await expect(
      payload.create({ collection: slug, data: { word: 'BÆR', sourceKind: 'concept', sourceId: conceptId }, ...as(editor) }),
    ).rejects.toThrow()
    await expect(
      payload.create({ collection: slug, data: { word: 'SOMMER', sourceKind: 'concept', sourceId: '999999999' }, ...as(editor) }),
    ).rejects.toThrow(/ID i ilag/)
  })

  it('keeps the words from everyone else, so the answer stays hidden', async () => {
    const read = payload.find({ collection: slug, ...as(user) }).then((r) => r.docs, () => [])
    expect(await read).toEqual([])

    const [word] = (await payload.find({ collection: slug, where: { word: { equals: ANSWER } }, ...as(editor) })).docs
    await expect(payload.update({ collection: slug, id: word.id, data: { playedOn: '2000-01-01' }, ...as(user) })).rejects.toThrow()
    await expect(payload.create({ collection: slug, data: { word: 'VINTER', sourceKind: 'concept', sourceId: conceptId }, ...as(user) })).rejects.toThrow()
  })

  it('picks one word for the day, the same for requests at the same time', async () => {
    const { createLocalReq } = await import('payload')
    const reqs = await Promise.all([0, 1, 2].map(() => createLocalReq({ user: user as never }, payload)))
    const words = await Promise.all(reqs.map((req) => todaysWord(req, today)))

    expect(new Set(words.map((w) => w?.id)).size).toBe(1)
    expect(words[0]?.word).toBe(ANSWER)
    expect(words[0]?.playedOn).toBe(today)
  })

  it('tells the length of the day, never the word', async () => {
    const { status, body } = await call('/dagens-ord/i-dag', user)

    expect(status).toBe(200)
    expect(body).toEqual({ date: today, length: 6, maxGuesses: 6 })
  })

  it('refuses a guess that is not a word, or not as long as the answer', async () => {
    expect(await guess(['QXZQXZ'])).toEqual({ status: 422, body: { error: 'Kjenner ikke det ordet', index: 0 } })
    expect((await guess(['ARKIV'])).status).toBe(422)
  })

  it('scores guesses without giving the answer away', async () => {
    const one = await guess(['SOMMER'])
    expect(one.status).toBe(200)
    expect(one.body).toMatchObject({ status: 'playing', rows: [{ word: 'SOMMER' }] })
    expect(one.body).not.toHaveProperty('answer')

    const three = await guess(['SOMMER', 'VINTER', 'KLOKKE'])
    expect(three.body).toMatchObject({ status: 'playing' })
    expect(three.body).not.toHaveProperty('answer')
  })

  it('gives the answer and where it comes from once the game is won', async () => {
    const { body } = await guess(['SOMMER', ANSWER.toLowerCase()])

    expect(body).toMatchObject({
      status: 'won',
      answer: ANSWER,
      source: { kind: 'concept', title: `${prefix} blåbær`, href: '/verktoy/begreper' },
    })
    expect(body.rows[1].marks).toEqual(Array(6).fill('correct'))
  })

  it('gives the answer after six wrong guesses, and takes no more', async () => {
    const six = ['SOMMER', 'VINTER', 'KLOKKE', 'HUSKER', 'SOMMER', 'VINTER']
    expect((await guess(six)).body).toMatchObject({ status: 'lost', answer: ANSWER })
    expect((await guess([...six, 'KLOKKE'])).status).toBe(400)
    expect((await guess([ANSWER, 'SOMMER'])).status).toBe(400)
  })

  it('answers 409 with the new day for guesses from another day', async () => {
    expect(await guess(['SOMMER'], '2000-01-01')).toEqual({ status: 409, body: { error: 'Ny dag', date: today } })
  })

  it('has its endpoints on its collection, matched before Payload finds a word by ID', () => {
    expect(((payload.collections[slug].config.endpoints || []) as Endpoint[]).map((e) => e.path)).toEqual(expect.arrayContaining(['/i-dag', '/gjett']))
  })

  it('answers nobody who is not signed in', async () => {
    expect((await call('/dagens-ord/i-dag', null)).status).toBe(401)
  })

  describe('while off', () => {
    const contract = (() => ({})) as unknown as (req: PayloadRequest) => CoreContract

    it('answers 404 from its endpoints', async () => {
      const [iDag] = gameEndpoints(false, contract)
      const res = await iDag.handler({} as PayloadRequest)
      expect(res.status).toBe(404)
    })
  })
})
