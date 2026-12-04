import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearCache, describeSymbol, getForecast, parseForecast, type MetResponse } from '../lib/met'

// The weather from MET Norway. EXPERIMENT for ADR-0012.

const step = (time: string, temperature: number, symbol?: string, six?: string) => ({
  time,
  data: {
    instant: { details: { air_temperature: temperature } },
    ...(symbol ? { next_1_hours: { summary: { symbol_code: symbol } } } : {}),
    ...(six ? { next_6_hours: { summary: { symbol_code: six } } } : {}),
  },
})

// Times in UTC; Norway is UTC+1 in December.
export const metResponse: MetResponse = {
  properties: {
    timeseries: [
      step('2026-12-02T09:00:00Z', -2, 'cloudy'),
      step('2026-12-02T10:00:00Z', -1, 'lightsnow'),
      step('2026-12-03T05:00:00Z', -6, undefined, 'clearsky_night'),
      step('2026-12-03T11:00:00Z', -3, undefined, 'fair_day'),
      step('2026-12-03T17:00:00Z', -5, undefined, 'cloudy'),
      step('2026-12-04T11:00:00Z', 1, undefined, 'rainshowersandthunder_day'),
      step('2026-12-05T11:00:00Z', 2, undefined, 'rain'),
      step('2026-12-06T11:00:00Z', 3, undefined, 'rain'),
    ],
  },
}

describe('parseForecast', () => {
  const now = new Date('2026-12-02T09:30:00Z')

  it('takes the weather now from the step that is under way', () => {
    const forecast = parseForecast(metResponse, now)

    expect(forecast.temperature).toBe(-2)
    expect(forecast.symbol).toBe('cloudy')
  })

  it('gives the next three days from tomorrow, with the lowest, the highest and the symbol at midday', () => {
    const { days } = parseForecast(metResponse, now)

    expect(days.map((d) => d.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
    expect(days[0]).toEqual({ date: '2026-12-03', min: -6, max: -3, symbol: 'fair_day' })
    expect(days[1].symbol).toBe('rainshowersandthunder_day')
  })
})

describe('describeSymbol', () => {
  it('says the weather in words, with or without thunder', () => {
    expect(describeSymbol('partlycloudy_night')).toBe('Delvis skyet')
    expect(describeSymbol('rainshowersandthunder_day')).toBe('Regnbyger og torden')
    expect(describeSymbol(null)).toBe('Ukjent')
  })
})

describe('getForecast', () => {
  beforeEach(() => clearCache())
  afterEach(() => vi.unstubAllGlobals())

  const now = new Date('2026-12-02T09:30:00Z')
  const answer = () =>
    new Response(JSON.stringify(metResponse), { headers: { Expires: 'Wed, 02 Dec 2026 10:00:00 GMT' } })

  it('sends only the coordinates, with four decimals, and says who is asking (NF-09)', async () => {
    const fetchMock = vi.fn(async () => answer())
    vi.stubGlobal('fetch', fetchMock)

    await getForecast(59.912734, 10.746098, now)

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=59.9127&lon=10.7461')
    expect(new Headers(init.headers).get('User-Agent')).toMatch(/^ilag/)
    expect(new Headers(init.headers).get('Cookie')).toBeNull()
    expect(new Headers(init.headers).get('Authorization')).toBeNull()
  })

  it('asks MET again only when the answer has expired', async () => {
    const fetchMock = vi.fn(async () => answer())
    vi.stubGlobal('fetch', fetchMock)

    await getForecast(60, 10, now)
    await getForecast(60, 10, new Date('2026-12-02T09:59:00Z'))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await getForecast(60, 10, new Date('2026-12-02T10:01:00Z'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps an expired answer when MET fails, and throws when it has none', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer()))
    await getForecast(60, 10, now)

    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    expect((await getForecast(60, 10, new Date('2026-12-02T11:00:00Z'))).temperature).toBe(-2)
    await expect(getForecast(61, 11, now)).rejects.toThrow('MET 503')
  })
})
