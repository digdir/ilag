// ilag is always in light mode until dark mode has been worked through, whatever
// the device is set to. While developing, `pnpm dev` shows a switch for checking
// pages in dark mode; the choice is kept in a cookie so the page is rendered in
// the right colours from the start.

export type ColorScheme = 'light' | 'dark'

export const COLOR_SCHEME_COOKIE = 'ilag-fargemodus'

/** Light, or dark when chosen with the switch in development. */
export const colorSchemeFrom = (
  cookies: { get(name: string): { value: string } | undefined },
  dev: boolean = import.meta.env.DEV,
): ColorScheme => (dev && cookies.get(COLOR_SCHEME_COOKIE)?.value === 'dark' ? 'dark' : 'light')

/** The cookie that remembers a choice for a year, for `document.cookie`. */
export const colorSchemeCookie = (scheme: ColorScheme) =>
  `${COLOR_SCHEME_COOKIE}=${scheme}; Path=/; Max-Age=31536000; SameSite=Lax`
