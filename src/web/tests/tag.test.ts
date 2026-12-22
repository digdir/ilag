import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'

import Tag from '../src/components/Tag.astro'

const render = async (props: Record<string, unknown> = {}) => {
  const container = await AstroContainer.create()
  return container.renderToString(Tag, { props, slots: { default: 'Produktteam' } })
}

describe('tag', () => {
  it('is a small, non-interactive Designsystemet tag in light grey', async () => {
    const html = await render()

    expect(html).toMatch(/<span class="ds-tag" data-color="neutral" data-size="sm"[^>]*>Produktteam<\/span>/)
  })

  it('links to the page about what it names', async () => {
    const html = await render({ color: 'info', href: '/organisering/teamtyper/1' })

    expect(html).toMatch(
      /<a class="ds-tag" data-color="info" data-size="sm" href="\/organisering\/teamtyper\/1"[^>]*>\s*Produktteam\s*<\/a>/,
    )
  })

  it('takes another colour', async () => {
    expect(await render({ color: 'success' })).toContain('data-color="success"')
  })
})
