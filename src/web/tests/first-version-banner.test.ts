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

/** The form the button in `message` opens. */
const dialogOf = (page: Awaited<ReturnType<typeof render>>, message: HTMLElement) => {
  // The tag's box is closed until it is clicked.
  const opener = within(message).getByRole('button', { name: 'Gi tilbakemelding på ilag', hidden: true })
  expect(opener.getAttribute('command')).toBe('show-modal')
  return page.container.querySelector<HTMLElement>(`dialog#${opener.getAttribute('commandfor')}`)!
}

const tag = (page: Awaited<ReturnType<typeof render>>) => page.queryByRole('button', { name: 'Første versjon' })

describe('first version of ilag (TB-09)', () => {
  it('has a banner on the front page, with a form that goes to the administrators', async () => {
    const page = await render('/')

    expect(banner(page)!.textContent).toContain('Dette er første versjon av ilag!')
    expect(dialogOf(page, banner(page)!).textContent).toContain('Går til: administratorene i ilag')
    // The tag too, so the header is the same as on other pages.
    expect(tag(page)).not.toBeNull()
  })

  it('has only a tag by the logo on other pages, which opens the same message and form', async () => {
    // A team's page, where feedback on the page itself goes to the team.
    const page = await render('/organisering/team/7')

    expect(banner(page)).toBeNull()
    const box = page.container.querySelector<HTMLElement>(`#${tag(page)!.getAttribute('popovertarget')}`)!
    expect(box.hasAttribute('popover')).toBe(true)
    expect(box.textContent).toContain('Dette er første versjon av ilag!')
    const dialog = dialogOf(page, box)
    expect(dialog.querySelector('form')!.getAttribute('action')).toBe('/meld-fra?side=%2F&tittel=ilag')
    expect(dialog.textContent).toContain('Går til: administratorene i ilag')
  })

  it('is left out before login and on the feedback page', async () => {
    for (const page of [await render('/logg-inn', {}), await render('/meld-fra')]) {
      expect(banner(page)).toBeNull()
      expect(tag(page)).toBeNull()
    }
  })
})
