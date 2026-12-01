import type { FrontPage } from '@ilag/shared'

// The shapes the front page's components work with. The texts and entrances
// come from the global «Forside», which src/lib/cms/frontPage.ts reads; the
// changes come from markdown files, which src/lib/changes.ts reads.

/** An entrance at the bottom of the front page (FS-02, FS-03), with its links. */
export type Entry = NonNullable<FrontPage['entries']>[number]

/** A change in ilag (FS-06), from a file in src/content/endringer/ (ADR-0011). */
export interface Change {
  /** The file name without `.md`, such as `2026-11-30-medlemskap`. */
  id: string
  /** The day it reached readers, at midnight UTC, as ISO 8601. */
  date: string
  /** What the reader can now do, in one sentence. */
  title: string
  /** Where it is, a page in ilag or an https:// address. */
  href?: string
}
