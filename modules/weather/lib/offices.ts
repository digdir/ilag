import { restContract } from '@ilag/contract/rest'

import { getForecast, type Forecast } from './met'

// The offices with the weather at each, as the visitor. The offices and
// where they are come from the core's contract; an office with no
// coordinates is left out.

export interface OfficeWeather {
  code: string
  name: string
  /** Null when MET has no answer for this office right now. */
  forecast: Forecast | null
}

/** The code of the visitor's own office, if their person has one. */
export async function ownOfficeCode(cookie: string | null): Promise<string | null> {
  return (await restContract(cookie).visitor()).locationCode
}

export async function officeWeather(cookie: string | null): Promise<OfficeWeather[]> {
  const locations = await restContract(cookie).locations()
  return Promise.all(
    locations.flatMap(({ code, name, latitude, longitude }) =>
      latitude == null || longitude == null
        ? []
        : [
            getForecast(latitude, longitude)
              .catch(() => null)
              .then((forecast) => ({ code, name, forecast })),
          ],
    ),
  )
}
