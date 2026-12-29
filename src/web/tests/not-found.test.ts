import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { expect, it } from 'vitest'

import NotFound from '../src/pages/404.astro'
import { parse } from './dom'

it('NF-04: says the page was not found, with ways on', async () => {
  const container = await AstroContainer.create()
  const html = await container.renderToString(NotFound, {
    request: new Request('http://localhost/finnes-ikke'),
    locals: { user: { id: 1, name: 'Kari Nordmann', email: 'kari@example.com' } } as unknown as App.Locals,
  })
  const page = parse(html)

  page.getByRole('heading', { level: 1, name: 'Vi finner ikke siden' })
  expect(page.getByRole('link', { name: 'gå til forsiden' }).getAttribute('href')).toBe('/')
  // Opens the feedback dialog, which the footer has for those logged in.
  const dialog = page.getByRole('button', { name: 'Si fra' }).getAttribute('commandfor')
  expect(page.container.querySelector(`dialog#${dialog}`)).not.toBeNull()
})
