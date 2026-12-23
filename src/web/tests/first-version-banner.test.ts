import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'

import Layout from '../src/layouts/Layout.astro'
import { parse } from './dom'

const kari = { email: 'kari@digdir.no', firstName: 'Kari', lastName: 'Nordmann' } as App.Locals['user']

const render = async (path: string, locals: App.Locals = { user: kari }) => {
  const container = await AstroContainer.create()
  return parse(
    await container.renderToString(Layout, {
      props: { title: 'Team Skjemabygger — ilag' },
      request: new Request(new URL(path, 'http://localhost:4321')),
      locals,
    }),
  )
}

const banner = (page: Awaited<ReturnType<typeof render>>) =>
  page.queryByRole('complementary', { name: 'Om denne versjonen av ilag' })

describe('first version banner (TB-09)', () => {
  it('says this is the first version, and opens a form about ilag that goes to the administrators', async () => {
    // A team's page, where feedback on the page itself goes to the team.
    const page = await render('/organisering/team/7')

    expect(banner(page)!.textContent).toContain('Dette er første versjon av ilag!')
    const opener = within(banner(page)!).getByRole('button', { name: 'Gi tilbakemelding på ilag' })
    expect(opener.getAttribute('command')).toBe('show-modal')
    const dialog = page.container.querySelector<HTMLElement>(`dialog#${opener.getAttribute('commandfor')}`)!
    expect(dialog.querySelector('form')!.getAttribute('action')).toBe('/meld-fra?side=%2F&tittel=ilag')
    expect(dialog.textContent).toContain('Går til: administratorene i ilag')
  })

  it('is left out before login and on the feedback page', async () => {
    expect(banner(await render('/logg-inn', {}))).toBeNull()
    expect(banner(await render('/meld-fra'))).toBeNull()
  })
})
