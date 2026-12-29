import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Reserve from '../src/pages/logg-inn/reserve.astro'
import { parse } from './dom'

const render = async (path: string, init?: RequestInit) => {
  const container = await AstroContainer.create()
  return container.renderToResponse(Reserve, {
    request: new Request(new URL(path, 'http://localhost:4321'), init),
  })
}

const postLogin = (path: string) =>
  render(path, {
    method: 'POST',
    body: new URLSearchParams({ email: 'nodbruker@digdir.no', password: 'hemmelig' }),
  })

const loginAnswers = (status = 200) =>
  vi.fn<typeof fetch>(async () =>
    Response.json({}, { status, headers: { 'Set-Cookie': 'payload-token=abc; Path=/; HttpOnly' } }),
  )

describe('break-glass login page (NF-12, ADR-0017)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('offers email and password to administrators, without trying Entra ID', async () => {
    const fetchMock = loginAnswers()
    vi.stubGlobal('fetch', fetchMock)

    const res = await render('/logg-inn/reserve')

    expect(res.status).toBe(200)
    const { getByRole, getByLabelText } = parse(await res.text())
    expect(getByRole('heading', { level: 1, name: 'Reserveinnlogging for administratorer' })).toBeTruthy()
    expect(getByLabelText('E-post')).toBeTruthy()
    expect(getByLabelText('Passord').getAttribute('type')).toBe('password')
    expect(getByRole('button', { name: 'Logg inn' })).toBeTruthy()
    // Nothing to ask the CMS for, so it works whatever state Entra ID is in.
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('has no breadcrumbs', async () => {
    vi.stubGlobal('fetch', loginAnswers())

    const { queryByRole } = parse(await (await render('/logg-inn/reserve')).text())

    expect(queryByRole('navigation', { name: 'Du er her:' })).toBeNull()
  })

  it('links back to the ordinary login, keeping where the user was going', async () => {
    vi.stubGlobal('fetch', loginAnswers())

    const { getByRole } = parse(await (await render('/logg-inn/reserve?redirect=%2Fteam')).text())

    expect(getByRole('link', { name: 'Tilbake til innlogging med Digdir-bruker' }).getAttribute('href')).toBe(
      '/logg-inn?redirect=%2Fteam',
    )
  })

  it('has a message ready under each field for when it is left empty or wrong', async () => {
    vi.stubGlobal('fetch', loginAnswers())

    const { getByLabelText } = parse(await (await render('/logg-inn/reserve')).text())
    const message = (label: string) =>
      getByLabelText(label).parentElement!.querySelector<HTMLElement>('[data-field="validation"]')!.dataset

    expect(message('E-post')).toMatchObject({ missing: 'Skriv inn e-postadressen din.', invalid: expect.stringContaining('gyldig') })
    expect(message('Passord').missing).toBe('Skriv inn passordet ditt.')
  })

  it('passes the session cookie on after a password login', async () => {
    const fetchMock = loginAnswers()
    vi.stubGlobal('fetch', fetchMock)

    const res = await postLogin('/logg-inn/reserve?redirect=%2Fteam')

    expect(fetchMock.mock.calls[0]![0]).toBe('http://localhost:3000/api/brukere/login')
    expect(res.status).toBe(303)
    expect(res.headers.get('Location')).toBe('/team')
    expect(res.headers.getSetCookie()).toEqual(['payload-token=abc; Path=/; HttpOnly'])
  })

  it('says so when the password is wrong', async () => {
    vi.stubGlobal('fetch', loginAnswers(401))

    const res = await postLogin('/logg-inn/reserve')

    expect(res.status).toBe(401)
    const alert = parse(await res.text()).getByRole('alert')
    expect(alert.textContent).toContain('Feil e-post eller passord')
    expect(alert.closest('.ds-alert')?.getAttribute('data-color')).toBe('danger')
  })

  it('only redirects within the site', async () => {
    vi.stubGlobal('fetch', loginAnswers())

    for (const target of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '\\/evil.example',
      // Browsers drop tabs and newlines, which turns these into //evil.example.
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r\n/evil.example',
      ' //evil.example',
      'javascript:alert(1)',
      // On this site, but with a path that is an address elsewhere.
      '/.//evil.example',
      '/a/..//evil.example',
      '/%2e//evil.example',
      '/.\\/evil.example',
      '/.\t//evil.example',
      'http://localhost:4321//evil.example',
    ]) {
      const res = await postLogin(`/logg-inn/reserve?redirect=${encodeURIComponent(target)}`)
      expect(res.headers.get('Location'), JSON.stringify(target)).toBe('/')
    }
  })

  it('keeps the path, query and fragment of a target on the site', async () => {
    vi.stubGlobal('fetch', loginAnswers())

    for (const [target, location] of [
      ['/team?vis=alle#ledere', '/team?vis=alle#ledere'],
      ['http://localhost:4321/folk', '/folk'],
      ['/a/../b', '/b'],
    ]) {
      const res = await postLogin(`/logg-inn/reserve?redirect=${encodeURIComponent(target!)}`)
      expect(res.headers.get('Location')).toBe(location)
    }
  })
})
