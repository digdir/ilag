// A dark mode switch for checking pages in dark and light mode while
// developing; only `pnpm dev` shows it. The choice is kept in a cookie so the
// page is rendered in the right colours from the start. Without a choice
// Designsystemet follows the device (`auto`).

export type ColorScheme = 'auto' | 'light' | 'dark'

export const COLOR_SCHEME_COOKIE = 'ilag-fargemodus'

/** The scheme the visitor chose, or `auto` when they have not chosen. */
export const colorSchemeFrom = (cookies: { get(name: string): { value: string } | undefined }): ColorScheme => {
  const value = cookies.get(COLOR_SCHEME_COOKIE)?.value
  return value === 'light' || value === 'dark' ? value : 'auto'
}

/** The cookie that remembers a choice, for `document.cookie`. A year, then it follows the device again. */
export const colorSchemeCookie = (scheme: 'light' | 'dark') =>
  `${COLOR_SCHEME_COOKIE}=${scheme}; Path=/; Max-Age=31536000; SameSite=Lax`
