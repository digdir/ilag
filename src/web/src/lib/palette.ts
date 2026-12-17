import { mainMenu, NAV, type NavGroup } from './navigation'

// The palette for going anywhere in ilag from the keyboard (FS-09): the pages
// in the menu, by group, filtered as you type, then hits from the search.

/** A page in the palette, in a group named as in the menu. */
export interface PaletteGroup {
  label: string
  pages: { label: string; href: string }[]
}

/** The menu's built pages, in its groups and order. */
export const paletteGroups = (nav: NavGroup[] = NAV): PaletteGroup[] =>
  mainMenu(nav).map((group) => ({
    label: group.label,
    pages: group.pages.filter((page) => page.built).map(({ label, href }) => ({ label, href })),
  }))

const words = (text: string) => text.toLocaleLowerCase('nb').split(/\s+/).filter(Boolean)

/** Whether `text` contains every word in `query`, as the search matches names. */
export const matches = (text: string, query: string) => {
  const haystack = text.toLocaleLowerCase('nb')
  return words(query).every((word) => haystack.includes(word))
}

/** «Ctrl K», or «⌘ K» on a Mac, where the shortcut is with Command. `platform` is the browser's platform or user agent. */
export const shortcutLabel = (platform: string) =>
  /mac|iphone|ipad/i.test(platform) ? '⌘ K' : 'Ctrl K'

/** Whether a key press is the palette's shortcut: Ctrl+K, or Command+K on a Mac. */
export const isShortcut = (
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
) =>
  event.key.toLowerCase() === 'k' &&
  (event.ctrlKey || event.metaKey) &&
  !event.altKey &&
  !event.shiftKey
