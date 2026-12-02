import { describe, expect, it } from 'vitest'

import { COLOR_SCHEME_COOKIE, colorSchemeCookie, colorSchemeFrom } from '../src/lib/colorScheme'

const cookies = (value?: string) => ({
  get: (name: string) => (name === COLOR_SCHEME_COOKIE && value !== undefined ? { value } : undefined),
})

describe('colour scheme', () => {
  it('follows the device when the visitor has not chosen', () => {
    expect(colorSchemeFrom(cookies())).toBe('auto')
  })

  it('follows the device when the cookie holds something else', () => {
    expect(colorSchemeFrom(cookies('auto'))).toBe('auto')
    expect(colorSchemeFrom(cookies('purple'))).toBe('auto')
  })

  it('uses the scheme the visitor chose', () => {
    expect(colorSchemeFrom(cookies('dark'))).toBe('dark')
    expect(colorSchemeFrom(cookies('light'))).toBe('light')
  })

  it('remembers a choice for the whole site for a year', () => {
    expect(colorSchemeCookie('dark')).toBe('ilag-fargemodus=dark; Path=/; Max-Age=31536000; SameSite=Lax')
  })
})
