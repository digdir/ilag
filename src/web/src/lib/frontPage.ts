import type { Change } from '../types/frontPage'

/** How many changes the front page shows (FS-06). */
export const CHANGES_SHOWN = 5

/**
 * The newest changes, newest first (FS-06). Changes on the same day come in
 * reverse order of their file names, so the list doesn't shift between builds.
 */
export const newestChanges = (changes: Change[], count = CHANGES_SHOWN): Change[] =>
  [...changes].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, count)
