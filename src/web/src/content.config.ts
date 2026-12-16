import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

import { isSiteLink } from './lib/links'

// The changes in ilag (FS-06, ADR-0011): one markdown file per change in
// src/content/endringer/, written in the pull request that makes it. The
// frontmatter is checked when the site is built, so a missing date or a
// malformed link fails the build rather than the front page.
const endringer = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/endringer' }),
  schema: z.object({
    /** The day the change reaches readers, as `2026-11-30`. */
    date: z.coerce.date(),
    /** One sentence in plain Norwegian: what the reader can now do. */
    title: z.string().min(1),
    /** Where the change is: a page in ilag, such as `/verktoy/veiviser`, or an https:// address. */
    href: z
      .string()
      .refine(
        isSiteLink,
        'Lenken må være en side i ilag som starter med /, som «/verktoy/veiviser», eller starte med https://.',
      )
      .optional(),
  }),
})

export const collections = { endringer }
