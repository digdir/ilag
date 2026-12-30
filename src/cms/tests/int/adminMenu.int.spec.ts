import { getPayload } from 'payload'
import { describe, expect, it } from 'vitest'

import config from '@/payload.config'

// The groups in the admin panel's menu, in Payload's order: collections before
// globals, and each group where its first entry is.

describe('The admin panel menu', () => {
  it('lists every collection and global in its group, in order', async () => {
    const payload = await getPayload({ config: await config })
    const groups: Record<string, string[]> = {}
    const ungrouped: string[] = []
    for (const { slug, admin } of [...payload.config.collections, ...payload.config.globals]) {
      // Payload's own, such as its jobs, which it hides.
      if (slug.startsWith('payload-')) continue
      if (typeof admin?.group === 'string') (groups[admin.group] ??= []).push(slug)
      else ungrouped.push(slug)
    }

    expect(Object.entries(groups)).toEqual([
      [
        'Sidetekster',
        [
          'sider',
          'forside',
          'styringsfundament',
          'portefoljestyring',
          'innsatsomrader',
          'personvernerklaering',
          'tilgjengelighetserklaering',
        ],
      ],
      ['Faginnhold', ['prinsipper', 'teamtyper', 'roller', 'verktoy', 'begreper', 'teamtype-veiviser']],
      ['Team og organisasjon', ['team', 'teammedlemskap', 'mandater', 'enheter', 'personer', 'lokasjoner']],
      ['System', ['brukere', 'medier', 'importkjoringer', 'sok']],
    ])
    // Has its own links above the groups (FeedbackNav).
    expect(ungrouped).toEqual(['tilbakemeldinger'])
  })
})
