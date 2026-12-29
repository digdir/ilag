import { expect, test } from 'vitest'

import { COLOR_SCHEME_COOKIE, colorSchemeFrom } from '../src/lib/colorScheme'

const cookies = (value?: string) => ({
  get: (name: string) => (name === COLOR_SCHEME_COOKIE && value ? { value } : undefined),
})

test('pages are light without a choice', () => {
  expect(colorSchemeFrom(cookies(), true)).toBe('light')
  expect(colorSchemeFrom(cookies(), false)).toBe('light')
})

test('dark can only be chosen in development', () => {
  expect(colorSchemeFrom(cookies('dark'), true)).toBe('dark')
  expect(colorSchemeFrom(cookies('dark'), false)).toBe('light')
})
