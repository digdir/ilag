import { describe, expect, it } from 'vitest'

import { iconParts, moodOf } from '../lib/icons'

// How MET's symbol codes are drawn. EXPERIMENT for ADR-0012.

describe('iconParts', () => {
  it('draws a clear sky as the sun, or the moon at night', () => {
    expect(iconParts('clearsky_day')).toMatchObject({ sky: 'sun', cloud: 'none', precipitation: null })
    expect(iconParts('clearsky_night')).toMatchObject({ sky: 'moon', cloud: 'none' })
  })

  it('puts a small cloud by the sun when fair, and a large one when partly cloudy', () => {
    expect(iconParts('fair_day')).toMatchObject({ sky: 'sun', cloud: 'small' })
    expect(iconParts('partlycloudy_day')).toMatchObject({ sky: 'sun', cloud: 'large' })
    expect(iconParts('cloudy')).toMatchObject({ sky: null, cloud: 'large' })
  })

  it('shows the sun behind showers, but not behind steady rain', () => {
    expect(iconParts('rainshowers_day')).toMatchObject({ sky: 'sun', precipitation: 'rain' })
    expect(iconParts('rain')).toMatchObject({ sky: null, precipitation: 'rain' })
  })

  it('draws more or less of it by how heavy it is, with thunder when there is', () => {
    expect(iconParts('lightsnow')).toMatchObject({ precipitation: 'snow', amount: 1 })
    expect(iconParts('heavysleetshowersandthunder_night')).toMatchObject({
      sky: 'moon',
      precipitation: 'sleet',
      amount: 3,
      thunder: true,
    })
  })

  it('draws fog as lines, and an unknown code as a cloud', () => {
    expect(iconParts('fog')).toMatchObject({ fog: true, cloud: 'none' })
    expect(iconParts(null)).toMatchObject({ cloud: 'large', precipitation: null })
  })
})

describe('moodOf', () => {
  it('gives the colour behind the weather', () => {
    expect(moodOf('clearsky_day')).toBe('sun')
    expect(moodOf('fair_night')).toBe('night')
    expect(moodOf('lightrain')).toBe('rain')
    expect(moodOf('sleet')).toBe('snow')
    expect(moodOf('cloudy')).toBe('cloud')
  })
})
