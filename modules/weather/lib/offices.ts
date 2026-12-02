import { restContract, visitorFetch } from '@ilag/contract/rest'

import { getForecast, type Forecast } from './met'

// The offices with the weather at each, as the visitor: the offices from the
// core's contract, and where they are from the module's own collection,
// joined by the office's code (ADR-0012, point 2). An office with no
// coordinates is left out, and so are coordinates for an office the core no
// longer has.

interface WeatherLocationDoc {
  locationCode: string
  latitude: number
  longitude: number
}

export interface OfficeWeather {
  code: string
  name: string
  /** Null when MET has no answer for this office right now. */
  forecast: Forecast | null
}

export async function officeWeather(cookie: string | null): Promise<OfficeWeather[]> {
  const [locations, places] = await Promise.all([
    restContract(cookie).locations(),
    visitorFetch(cookie)<{ docs: WeatherLocationDoc[] }>('/vaer-lokasjoner?pagination=false&depth=0'),
  ])
  const where = new Map(places.docs.map((p) => [p.locationCode, p]))
  return Promise.all(
    locations.flatMap((location) => {
      const place = where.get(location.code)
      if (!place) return []
      return [
        getForecast(place.latitude, place.longitude)
          .catch(() => null)
          .then((forecast) => ({ code: location.code, name: location.name, forecast })),
      ]
    }),
  )
}
