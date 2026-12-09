// How to draw MET's symbol codes (https://api.met.no/weatherapi/weathericon/2.0/documentation):
// a sun or a moon, a cloud, and what falls from it. The icons themselves are
// drawn in ../web/WeatherIcon.astro.

export type Precipitation = 'rain' | 'sleet' | 'snow'

export interface IconParts {
  /** The sun or the moon behind the cloud, or none when it is overcast. */
  sky: 'sun' | 'moon' | null
  /** No cloud, a small one beside the sun, or a large one. */
  cloud: 'none' | 'small' | 'large'
  precipitation: Precipitation | null
  /** 1 light, 2 normal, 3 heavy. */
  amount: 1 | 2 | 3
  thunder: boolean
  fog: boolean
}

/** The mood of the weather, for the colour behind it. */
export type Mood = 'sun' | 'night' | 'cloud' | 'rain' | 'snow'

export function iconParts(symbol: string | null): IconParts {
  const parts: IconParts = { sky: null, cloud: 'large', precipitation: null, amount: 2, thunder: false, fog: false }
  if (!symbol) return parts

  const [rawBase, variant] = symbol.split('_') as [string, string | undefined]
  let base = rawBase
  const sky = variant === 'night' ? 'moon' : variant ? 'sun' : null
  if (base.endsWith('andthunder')) {
    parts.thunder = true
    base = base.slice(0, -'andthunder'.length)
  }
  if (base.startsWith('light')) {
    parts.amount = 1
    base = base.slice('light'.length)
  } else if (base.startsWith('heavy')) {
    parts.amount = 3
    base = base.slice('heavy'.length)
  }
  const showers = base.endsWith('showers')
  if (showers) base = base.slice(0, -'showers'.length)

  switch (base) {
    case 'clearsky':
      return { ...parts, sky: sky ?? 'sun', cloud: 'none' }
    case 'fair':
      return { ...parts, sky: sky ?? 'sun', cloud: 'small' }
    case 'partlycloudy':
      return { ...parts, sky: sky ?? 'sun' }
    case 'cloudy':
      return parts
    case 'fog':
      return { ...parts, cloud: 'none', fog: true }
    case 'rain':
    case 'sleet':
    case 'snow':
      return { ...parts, sky: showers ? sky : null, precipitation: base }
    default:
      return parts
  }
}

export function moodOf(symbol: string | null): Mood {
  const { sky, cloud, precipitation, fog } = iconParts(symbol)
  if (precipitation === 'snow' || precipitation === 'sleet') return 'snow'
  if (precipitation === 'rain') return 'rain'
  if (sky === 'moon') return 'night'
  if (sky === 'sun' && cloud !== 'large' && !fog) return 'sun'
  return 'cloud'
}
