import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Layout from '../src/layouts/Layout.astro'
import { analyticsChoice, analyticsConfig, POSTHOG_EU, posthogOptions, sanitizeEvent } from '../src/lib/analytics'
import { parse } from './dom'

const origin = 'https://ilag.tt02.dis.altinn.cloud'

describe('NF-08: which PostHog project ilag measures use in', () => {
  it('measures nothing without a key, as locally and in the tests', () => {
    expect(analyticsConfig({})).toBeUndefined()
    expect(analyticsConfig({ POSTHOG_KEY: ' ' })).toBeUndefined()
  })

  it("uses PostHog's EU region unless another host is set", () => {
    expect(analyticsConfig({ POSTHOG_KEY: 'phc_test' })).toEqual({ key: 'phc_test', host: POSTHOG_EU })
    expect(analyticsConfig({ POSTHOG_KEY: 'phc_test', POSTHOG_HOST: 'https://ph.example' })).toEqual({
      key: 'phc_test',
      host: 'https://ph.example',
    })
  })
})

describe('NF-09: events name no one', () => {
  it("leaves out the page title, which on a person's page is their name", () => {
    const event = sanitizeEvent(
      { properties: { title: 'Kari Nordmann — ilag', $current_url: `${origin}/folk/2` } },
      origin,
    )

    expect(event.properties).toEqual({ $current_url: `${origin}/folk/2` })
  })

  it('leaves out the query and fragment of addresses in ilag, but keeps their path', () => {
    const event = sanitizeEvent(
      {
        properties: { $current_url: `${origin}/meld-fra?side=%2Ffolk%2F2&tittel=Kari+Nordmann#skjema`, $pathname: '/meld-fra' },
        $set_once: { $initial_current_url: `${origin}/sok?q=Kari` },
        $set: { $referrer: `${origin}/folk?q=Nordmann` },
      },
      origin,
    )

    expect(event.properties).toEqual({ $current_url: `${origin}/meld-fra`, $pathname: '/meld-fra' })
    expect(event.$set_once).toEqual({ $initial_current_url: `${origin}/sok` })
    expect(event.$set).toEqual({ $referrer: `${origin}/folk` })
  })

  it('leaves addresses elsewhere as they are', () => {
    const event = sanitizeEvent({ properties: { $referrer: 'https://www.digdir.no/sok?q=ilag' } }, origin)

    expect(event.properties).toEqual({ $referrer: 'https://www.digdir.no/sok?q=ilag' })
  })

  it("records clicks without the text or attributes of what was clicked, and records no sessions", () => {
    const options = posthogOptions(POSTHOG_EU, origin)

    expect(options).toMatchObject({
      mask_all_text: true,
      mask_all_element_attributes: true,
      disable_session_recording: true,
      capture_exceptions: false,
      person_profiles: 'never',
    })
  })

  it('cleans every event before it is sent', () => {
    const beforeSend = posthogOptions(POSTHOG_EU, origin).before_send as (event: unknown) => unknown

    expect(beforeSend({ properties: { title: 'Kari Nordmann — ilag' } })).toEqual({ properties: {} })
    expect(beforeSend(null)).toBeNull()
  })
})

describe('NF-10: anonymous without identifiers until the visitor accepts cookies', () => {
  it('counts without cookies or identifiers until accepted, and after declining', () => {
    expect(posthogOptions(POSTHOG_EU, origin)).toMatchObject({
      api_host: POSTHOG_EU,
      cookieless_mode: 'on_reject',
      opt_out_capturing_by_default: true,
    })
  })

  it("reads the visitor's choice, and takes storage that can't be read as no choice", () => {
    const storage = (value: string | null) => ({ getItem: () => value })

    expect(analyticsChoice(storage('ja'))).toBe('ja')
    expect(analyticsChoice(storage('nei'))).toBe('nei')
    expect(analyticsChoice(storage(null))).toBeUndefined()
    expect(analyticsChoice(storage('kanskje'))).toBeUndefined()
    expect(
      analyticsChoice({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBeUndefined()
  })
})

describe('NF-08, NF-10: the layout', () => {
  const render = async () => {
    const container = await AstroContainer.create()
    const html = await container.renderToString(Layout, {
      props: { title: 'Forside — ilag' },
      request: new Request(`${origin}/`),
    })
    const page = parse(html)
    const meta = page.container.querySelector<HTMLMetaElement>('meta[name="posthog"]')
    // PostHog's loader is the one inline script that sets up window.posthog.
    const loader = [...page.container.querySelectorAll('script')].some((script) =>
      script.textContent?.includes('window.posthog=e'),
    )
    return { ...page, meta, loader }
  }

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('loads PostHog, asks about cookies and offers «Måling av bruk» where a key is set', async () => {
    vi.stubEnv('POSTHOG_KEY', 'phc_test')

    const page = await render()

    expect(page.loader).toBe(true)
    expect(page.meta?.content).toBe('phc_test')
    expect(page.meta?.dataset.host).toBe(POSTHOG_EU)
    expect(page.getByRole('heading', { name: 'Kan vi bruke informasjonskapsler?', hidden: true })).toBeTruthy()
    expect(page.getByRole('button', { name: 'Godta', hidden: true })).toBeTruthy()
    expect(page.getByRole('button', { name: 'Avslå', hidden: true })).toBeTruthy()
    expect(page.getByRole('button', { name: 'Måling av bruk' })).toBeTruthy()
  })

  it('closes the panel for real: the popover is not itself a card, whose display would keep it on screen', async () => {
    vi.stubEnv('POSTHOG_KEY', 'phc_test')

    const page = await render()
    const panel = page.getByRole('region', { name: 'Kan vi bruke informasjonskapsler?', hidden: true })

    expect(panel.hasAttribute('popover')).toBe(true)
    expect(panel.className).not.toMatch(/\bds-/)
  })

  it('has none of it without a key', async () => {
    vi.stubEnv('POSTHOG_KEY', '')

    const page = await render()

    expect(page.loader).toBe(false)
    expect(page.meta).toBeNull()
    expect(page.queryByRole('heading', { name: 'Kan vi bruke informasjonskapsler?', hidden: true })).toBeNull()
    expect(page.queryByRole('button', { name: 'Måling av bruk' })).toBeNull()
  })
})
