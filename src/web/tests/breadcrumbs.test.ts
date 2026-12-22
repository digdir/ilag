import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { describe, expect, it } from 'vitest'

import Breadcrumbs from '../src/components/Breadcrumbs.astro'
import { backLink, trail } from './breadcrumbs'

// Rendered on the page at `path`, the team's page unless said otherwise.
const render = async (items: { label: string; href: string }[], path = '/organisering/team/7') => {
  const container = await AstroContainer.create()
  return container.renderToString(Breadcrumbs, {
    props: { items },
    request: new Request(`http://localhost${path}`),
  })
}

const home = { label: 'Hjem', href: '/' }
const team = { label: 'Team', href: '/organisering/team' }
const skjema = { label: 'Team Skjemabygger', href: '/organisering/team/7' }

describe('breadcrumbs', () => {
  it('is Designsystemet\'s breadcrumbs, labelled «Du er her:»', async () => {
    expect(await render([home, team, skjema])).toMatch(/<nav class="ds-breadcrumbs" aria-label="Du er her:">/)
  })

  it('shows the trail from «Hjem» with the current page last, marked as current', async () => {
    const html = await render([home, team, skjema])

    expect(trail(html)).toEqual([
      ['Hjem', '/'],
      ['Team', '/organisering/team'],
      ['Team Skjemabygger', '/organisering/team/7'],
    ])
    expect(html).toMatch(/href="\/organisering\/team\/7" aria-current="page"/)
    expect(html).not.toMatch(/href="\/organisering\/team" aria-current/)
  })

  it('links back to the page above, for narrow screens', async () => {
    const html = await render([home, team, skjema])

    expect(backLink(html)).toEqual(['Team', '/organisering/team'])
    expect(html).toContain('aria-label="Tilbake til Team"')
  })

  it('links back to the front page from a menu page', async () => {
    expect(backLink(await render([home, team], '/organisering/team'))).toEqual(['Hjem', '/'])
  })

  it('links back to the list page and marks no page as current when the record was not found', async () => {
    const html = await render([home, team], '/organisering/team/42')

    expect(backLink(html)).toEqual(['Team', '/organisering/team'])
    expect(html).not.toContain('aria-current')
  })
})
