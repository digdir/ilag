import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'

import MoreUnder from '../src/components/MoreUnder.astro'

describe('«Mer under …»', () => {
  it('is a navigation headed with the group, linking to its pages', async () => {
    const container = await AstroContainer.create()
    const html = await container.renderToString(MoreUnder, {
      props: {
        group: {
          label: 'Styring',
          pages: [
            { label: 'Prinsipper', href: '/styring/prinsipper', built: true },
            { label: 'Porteføljestyring', href: '/styring/portefolje', built: true },
          ],
        },
      },
    })

    expect(html).toMatch(/<nav aria-labelledby="mer-under"[^>]*>/)
    expect(html).toMatch(/<h2 id="mer-under"[^>]*>Mer under Styring<\/h2>/)
    const links = [...html.matchAll(/<a class="ds-link" href="([^"]*)"[^>]*>\s*<span[^>]*>([^<]*)<\/span>/g)].map((m) => [m[2], m[1]])
    expect(links).toEqual([
      ['Prinsipper', '/styring/prinsipper'],
      ['Porteføljestyring', '/styring/portefolje'],
    ])
  })
})
