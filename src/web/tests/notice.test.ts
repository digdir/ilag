import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Notice from '../src/components/Notice.astro'

const render = async (props: Record<string, unknown> = {}) => {
  const container = await AstroContainer.create()
  return container.renderToString(Notice, { props, slots: { default: '<p>Under oppdatering.</p>' } })
}

describe('notice', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is a Designsystemet alert in the warning colour with the text from the slot', async () => {
    const html = await render()

    expect(html).toMatch(/<div class="ds-alert" data-color="warning" data-size="md"[^>]*>\s*<p>Under oppdatering.<\/p>/)
  })

  it('takes another colour and size', async () => {
    const html = await render({ color: 'info', size: 'sm' })

    expect(html).toContain('data-color="info"')
    expect(html).toContain('data-size="sm"')
  })

  it('shows until the end of its last day in Norway, then disappears', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })

    vi.setSystemTime(new Date('2027-01-31T22:59:00Z'))
    expect(await render({ until: '2027-01-31' })).toContain('Under oppdatering.')

    vi.setSystemTime(new Date('2027-01-31T23:00:00Z'))
    expect(await render({ until: '2027-01-31' })).not.toContain('Under oppdatering.')
  })
})
