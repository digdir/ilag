import { getCollection } from 'astro:content'

import type { Change } from '../types/frontPage'

// The changes in ilag (FS-06), from the markdown files in
// src/content/endringer/ (ADR-0011), in the shape the front page takes.
export const getChanges = async (): Promise<Change[]> =>
  (await getCollection('endringer')).map(({ id, data }) => ({
    id,
    date: data.date.toISOString(),
    title: data.title,
    href: data.href,
  }))
