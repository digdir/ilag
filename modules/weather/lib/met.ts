// The weather from MET Norway's Locationforecast
// (https://api.met.no/weatherapi/locationforecast/2.0/documentation). Only an
// office's coordinates are sent, never anything about people (NF-09). MET's
// terms ask for a User-Agent that identifies the client, coordinates with at
// most four decimals, and no new request before the answer expires, so
// answers are kept until their Expires header.

const ENDPOINT = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'
const USER_AGENT = 'ilag-weather-test github.com/digdir/ilag'
const TIMEOUT_MS = 3000
const TIME_ZONE = 'Europe/Oslo'

export interface DayForecast {
  /** The day in Norway, YYYY-MM-DD. */
  date: string
  min: number
  max: number
  /** MET's symbol code around midday, such as `partlycloudy_day`. */
  symbol: string | null
}

export interface Forecast {
  temperature: number | null
  symbol: string | null
  /** The next days, starting tomorrow. */
  days: DayForecast[]
}

interface Timestep {
  time: string
  data: {
    instant: { details: { air_temperature?: number } }
    next_1_hours?: { summary: { symbol_code: string } }
    next_6_hours?: { summary: { symbol_code: string } }
    next_12_hours?: { summary: { symbol_code: string } }
  }
}

export interface MetResponse {
  properties: { timeseries: Timestep[] }
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const hourFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' })

/** The day in Norway that a moment falls on, YYYY-MM-DD. */
export const norwegianDay = (date: Date) => dayFormat.format(date)

const symbolOf = (step: Timestep) =>
  step.data.next_1_hours?.summary.symbol_code ??
  step.data.next_6_hours?.summary.symbol_code ??
  step.data.next_12_hours?.summary.symbol_code ??
  null

/** Today's weather and the next `days` days from MET's answer. */
export function parseForecast(response: MetResponse, now: Date, days = 3): Forecast {
  const series = response.properties.timeseries
  const current = series.find((step) => new Date(step.time) >= new Date(now.getTime() - 60 * 60 * 1000)) ?? series[0]
  const today = norwegianDay(now)

  const byDay = new Map<string, Timestep[]>()
  for (const step of series) {
    const day = norwegianDay(new Date(step.time))
    if (day <= today) continue
    byDay.set(day, [...(byDay.get(day) ?? []), step])
  }

  const forecastDays = [...byDay.entries()].slice(0, days).flatMap(([date, steps]): DayForecast[] => {
    const temperatures = steps.flatMap((s) => {
      const t = s.data.instant.details.air_temperature
      return t === undefined ? [] : [t]
    })
    if (!temperatures.length) return []
    // The symbol for the six hours from midday, or the first one that day.
    const midday = steps.find((s) => hourFormat.format(new Date(s.time)) === '12' && s.data.next_6_hours)
    return [
      {
        date,
        min: Math.min(...temperatures),
        max: Math.max(...temperatures),
        symbol: midday?.data.next_6_hours?.summary.symbol_code ?? steps.map(symbolOf).find(Boolean) ?? null,
      },
    ]
  })

  return {
    temperature: current?.data.instant.details.air_temperature ?? null,
    symbol: current ? symbolOf(current) : null,
    days: forecastDays,
  }
}

const words: Record<string, string> = {
  clearsky: 'Klarvær',
  fair: 'Lettskyet',
  partlycloudy: 'Delvis skyet',
  cloudy: 'Skyet',
  fog: 'Tåke',
  lightrain: 'Lett regn',
  rain: 'Regn',
  heavyrain: 'Kraftig regn',
  lightrainshowers: 'Lette regnbyger',
  rainshowers: 'Regnbyger',
  heavyrainshowers: 'Kraftige regnbyger',
  lightsleet: 'Lett sludd',
  sleet: 'Sludd',
  heavysleet: 'Kraftig sludd',
  lightsleetshowers: 'Lette sluddbyger',
  sleetshowers: 'Sluddbyger',
  heavysleetshowers: 'Kraftige sluddbyger',
  lightsnow: 'Lett snø',
  snow: 'Snø',
  heavysnow: 'Kraftig snøfall',
  lightsnowshowers: 'Lette snøbyger',
  snowshowers: 'Snøbyger',
  heavysnowshowers: 'Kraftige snøbyger',
}

/** MET's symbol code in words, such as «Lette regnbyger og torden». */
export function describeSymbol(symbol: string | null): string {
  if (!symbol) return 'Ukjent'
  let base = symbol.replace(/_(day|night|polartwilight)$/, '')
  const thunder = base.endsWith('andthunder')
  if (thunder) base = base.slice(0, -'andthunder'.length)
  const text = words[base] ?? base
  return thunder ? `${text} og torden` : text
}

interface Cached {
  expires: number
  forecast: Forecast
}

const cache = new Map<string, Cached>()

/** Forgets every answer; for the tests. */
export const clearCache = () => cache.clear()

/**
 * The forecast for a place, from the cache until MET's answer expires. If MET
 * fails, an expired answer is better than none; with none, it throws.
 */
export async function getForecast(latitude: number, longitude: number, now = new Date()): Promise<Forecast> {
  const lat = latitude.toFixed(4)
  const lon = longitude.toFixed(4)
  const key = `${lat},${lon}`
  const cached = cache.get(key)
  if (cached && cached.expires > now.getTime()) return cached.forecast

  try {
    const res = await fetch(`${ENDPOINT}?lat=${lat}&lon=${lon}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) throw new Error(`MET ${res.status}`)
    const forecast = parseForecast((await res.json()) as MetResponse, now)
    const expires = Date.parse(res.headers.get('Expires') ?? '') || now.getTime() + 30 * 60 * 1000
    cache.set(key, { expires, forecast })
    return forecast
  } catch (err) {
    if (cached) return cached.forecast
    throw err
  }
}
