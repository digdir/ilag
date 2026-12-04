import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The core's test setup: its module registry and DOM helper.
import { frontPanels, isOffModulePath } from '../../../src/web/src/modules'
import { parse } from '../../../src/web/tests/dom'
import { osloDate } from '../lib/day'
import { freshProgress, PROGRESS_COOKIE, writeProgress, type Progress } from '../lib/progress'
import type { GuessResult } from '../lib/types'
import FrontPanel from '../web/FrontPanel.astro'
import { addGuess } from '../web/game'

// «Dagens ord» in the frontend (ADR-0012, points 14 to 16 and 20). Run by the
// frontend's tests, with the module's endpoints answered here. EXPERIMENT.

const today = osloDate()
const token = 'payload-token=visitor-token'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const todayBody = { date: today, length: 5, maxGuesses: 6 }
const playing: GuessResult = {
  ...todayBody,
  status: 'playing',
  rows: [{ word: 'ALARM', marks: ['correct', 'absent', 'absent', 'present', 'absent'] }],
}
const won: GuessResult = {
  ...todayBody,
  status: 'won',
  rows: [...playing.rows, { word: 'ARKIV', marks: Array(5).fill('correct') }],
  answer: 'ARKIV',
  source: { kind: 'unit', title: 'VIS- Arkiv og dokumentforvaltning', href: '/organisering/linjeorganisasjon/7' },
}

/** Answers the module's endpoints: i-dag, and gjett with `guessed`. */
const core = (guessed: (body: { date: string; guesses: string[] }) => Response, iDag = () => json(todayBody)) =>
  vi.fn(async (url: string, init?: RequestInit) => {
    expect(new Headers(init?.headers).get('Authorization')).toBe('JWT visitor-token')
    if (url.endsWith('/api/dagens-ord/i-dag')) return iDag()
    if (url.endsWith('/api/dagens-ord/gjett')) return guessed(JSON.parse(String(init?.body)))
    return json({ error: 'unexpected' }, 500)
  })

const render = async (progress?: Progress) => {
  const container = await AstroContainer.create()
  const cookie = progress ? `${token}; ${PROGRESS_COOKIE}=${encodeURIComponent(writeProgress(progress))}` : token
  return parse(await container.renderToString(FrontPanel, { request: new Request('http://localhost/', { headers: { cookie } }) }))
}

describe('The «Dagens ord» card', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('starts with an empty board and a field for a word as long as today’s', async () => {
    vi.stubGlobal('fetch', core(() => json({}, 500)))
    const { getByRole, getByLabelText, queryByText } = await render()

    expect(getByRole('list', { name: 'Gjetninger' })).toBeTruthy()
    const field = getByLabelText('Gjett et ord med 5 bokstaver') as HTMLInputElement
    expect(field.maxLength).toBe(5)
    expect(getByRole('button', { name: 'Gjett' })).toBeTruthy()
    // The streak shows from the start, at 0 until a day is won.
    expect(getByRole('img', { name: '0 dager på rad' }).textContent).toBe('0')
    expect(queryByText(/Dagens ord var/)).toBeNull()
  })

  it('shows the guesses from the visitor’s cookie, scored by the module, without the answer', async () => {
    vi.stubGlobal('fetch', core(({ guesses }) => (guesses.join() === 'ALARM' ? json(playing) : json({}, 500))))
    const { getByRole, getByText, queryByText } = await render({ ...freshProgress(today), guesses: ['ALARM'] })

    expect(getByRole('listitem', { name: /^ALARM: A riktig plass, L ikke med/ })).toBeTruthy()
    expect(queryByText(/Ikke med/)).toBeNull()
    expect(queryByText(/ARKIV/)).toBeNull()
  })

  it('shows the answer, where it comes from and the streak once the game is won', async () => {
    vi.stubGlobal('fetch', core(() => json(won)))
    const progress = { ...freshProgress(today), guesses: ['ALARM', 'ARKIV'], done: true, played: 4, won: 4, streak: 3, maxStreak: 3, lastWon: today }
    const { getByRole, getByText, queryByText, queryByLabelText } = await render(progress)

    expect(getByText('ARKIV').closest('p')?.textContent).toBe('Riktig! Dagens ord var ARKIV.')
    expect(getByRole('link', { name: 'VIS- Arkiv og dokumentforvaltning' }).getAttribute('href')).toBe('/organisering/linjeorganisasjon/7')
    expect(getByRole('img', { name: '3 dager på rad' })).toBeTruthy()
    expect(queryByText(/Klart på/)).toBeNull()
    expect(getByRole('button', { name: 'Kopier resultat' }).getAttribute('data-share')).toMatch(/^ilag · Dagens ord .* · 2\/6\n\n🟨⬜⬜⬜⬜|🟩/)
    expect(queryByLabelText(/Gjett et ord/)).toBeNull()
  })

  it('says so when there is no word today, or the game can’t be reached', async () => {
    vi.stubGlobal('fetch', core(() => json({}), () => json({ error: 'Ingen ord i dag' }, 404)))
    expect((await render()).getByText('Det er ikke noe ord i dag. Kom tilbake i morgen.')).toBeTruthy()

    vi.stubGlobal('fetch', core(() => json({}), () => json({}, 500)))
    expect((await render()).getByText('Dagens ord er ikke tilgjengelig akkurat nå.')).toBeTruthy()
  })
})

describe('Adding a guess', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('counts a guess the module accepts, and the game once it is won', async () => {
    vi.stubGlobal('fetch', core(({ guesses }) => json(guesses.length === 2 ? won : playing)))
    const start = { ...freshProgress(today), guesses: ['ALARM'], streak: 1, maxStreak: 1, lastWon: null }

    const { progress, state } = await addGuess(token, start, 'arkiv')

    expect(progress).toMatchObject({ guesses: ['ALARM', 'ARKIV'], done: true, played: 1, won: 1, streak: 1 })
    expect(state.game?.answer).toBe('ARKIV')
    expect(state.share).toMatch(/2\/6/)
  })

  it('does not count a guess the module refuses, and says why', async () => {
    vi.stubGlobal('fetch', core(({ guesses }) => (guesses.length === 1 ? json(playing) : json({ error: 'Kjenner ikke det ordet', index: 1 }, 422))))
    const start = { ...freshProgress(today), guesses: ['ALARM'] }

    const { progress, state } = await addGuess(token, start, 'QXZQX')

    expect(progress).toBe(start)
    expect(state.error).toBe('Kjenner ikke det ordet')
    expect(state.game?.rows).toHaveLength(1)
  })

  it('starts the new day when the guesses are from yesterday', async () => {
    vi.stubGlobal('fetch', core(({ date }) => (date === today ? json(playing) : json({ error: 'Ny dag', date: today }, 409))))
    const yesterday = { ...freshProgress('2000-01-01'), guesses: ['ALARM'], played: 2 }

    const { progress, state } = await addGuess(token, yesterday, 'ARKIV')

    expect(progress).toMatchObject({ date: today, guesses: [], played: 2 })
    expect(state.error).toMatch(/ny dag/)
  })
})

describe('The module in the frontend', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('has a card on the front page while on, and its endpoint answers 404 while off', () => {
    vi.stubEnv('ILAG_MODULES', 'daily-word')
    expect(frontPanels().map((p) => [p.id, p.heading])).toEqual([['daily-word', 'Dagens ord']])
    expect(isOffModulePath('/dagens-ord/gjett')).toBe(false)

    vi.stubEnv('ILAG_MODULES', 'weather')
    expect(frontPanels().map((p) => p.id)).toEqual(['weather'])
    expect(isOffModulePath('/dagens-ord/gjett')).toBe(true)
  })
})
