import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { within } from '@testing-library/dom'
import { describe, expect, it } from 'vitest'

import CommandPalette from '../src/components/CommandPalette.astro'
import Layout from '../src/layouts/Layout.astro'
import { NAV, STATEMENTS, type NavGroup } from '../src/lib/navigation'
import { isShortcut, matches, paletteGroups, shortcutLabel } from '../src/lib/palette'
import { parse } from './dom'

const kari = {
  email: 'kari@digdir.no',
  firstName: 'Kari',
  lastName: 'Nordmann',
} as App.Locals['user']

const render = async () => {
  const container = await AstroContainer.create()
  return parse(await container.renderToString(CommandPalette))
}

// The dialog is closed until the shortcut opens it, so the queries need
// `hidden`, and a hidden element has no accessible name: it is found by the
// heading that names it.
const hidden = { hidden: true }

/** The element named by the element with the text `label`, through `aria-labelledby`. */
const labelledBy = (page: ReturnType<typeof parse>, label: string) => {
  const id = page.getByText(label, { ignore: 'script, style, option, a' }).id
  return page.container.querySelector<HTMLElement>(`[aria-labelledby="${id}"]:not(input)`)
}

describe('palette (FS-09)', () => {
  describe('pages', () => {
    it('lists the built pages in the menu, in its groups and order', () => {
      const nav: NavGroup[] = [
        {
          label: 'Styring',
          pages: [
            { label: 'Styringsfundament', href: '/styring/styringsfundament', built: true },
            { label: 'Prinsipper', href: '/styring/prinsipper', built: false },
          ],
        },
        { label: 'Snart', pages: [{ label: 'Kommer', href: '/snart', built: false }] },
      ]

      expect(paletteGroups(nav)).toEqual([
        {
          label: 'Styring',
          pages: [{ label: 'Styringsfundament', href: '/styring/styringsfundament' }],
        },
      ])
    })

    it('matches names that contain every word typed, in any case', () => {
      expect(matches('Porteføljestyring', 'styr')).toBe(true)
      expect(matches('Porteføljestyring', 'PORTEFØLJE')).toBe(true)
      expect(matches('Gi tilbakemelding', 'tilbake gi')).toBe(true)
      expect(matches('Gi tilbakemelding', 'meld team')).toBe(false)
      expect(matches('Team', '  ')).toBe(true)
    })
  })

  describe('shortcut', () => {
    const key = (init: Partial<KeyboardEvent>) => ({
      key: 'k',
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      ...init,
    })

    it('opens with Ctrl+K, or Command+K on a Mac', () => {
      expect(isShortcut(key({ ctrlKey: true }))).toBe(true)
      expect(isShortcut(key({ metaKey: true }))).toBe(true)
      expect(isShortcut(key({ key: 'K', ctrlKey: true }))).toBe(true)
    })

    it('leaves K alone, and Ctrl+K with other modifiers', () => {
      expect(isShortcut(key({}))).toBe(false)
      expect(isShortcut(key({ ctrlKey: true, shiftKey: true }))).toBe(false)
      expect(isShortcut(key({ ctrlKey: true, altKey: true }))).toBe(false)
      expect(isShortcut(key({ key: 'j', ctrlKey: true }))).toBe(false)
    })

    it('is shown with ⌘ on a Mac and Ctrl elsewhere', () => {
      expect(shortcutLabel('macOS')).toBe('⌘ K')
      expect(shortcutLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('⌘ K')
      expect(shortcutLabel('Windows')).toBe('Ctrl K')
      expect(shortcutLabel('Mozilla/5.0 (X11; Linux x86_64)')).toBe('Ctrl K')
    })
  })

  describe('dialog', () => {
    it('is a modal dialog with a field that controls the list', async () => {
      const page = await render()

      const dialog = page.getByRole('dialog', hidden)
      expect(labelledBy(page, 'Gå til')).toBe(dialog)
      expect(dialog.getAttribute('data-modal')).toBe('true')
      const field = within(dialog).getByRole('combobox', { name: 'Gå til', ...hidden })
      const list = within(dialog).getByRole('listbox', { name: 'Sider og treff', ...hidden })
      expect(field.getAttribute('aria-controls')).toBe(list.id)
      expect(
        within(dialog).getByRole('button', { name: 'Lukk dialogvindu', ...hidden }),
      ).toBeTruthy()
    })

    it('lists every page in the menu, by group, with links', async () => {
      const page = await render()

      const groups = page
        .getAllByRole('group', hidden)
        .map((group) => group.getAttribute('aria-labelledby'))
      const labels = groups.map((id) => page.container.querySelector(`#${id}`)!.textContent!.trim())
      expect(labels).toEqual([
        'Styring',
        'Organisering',
        'Verktøy',
        'Om tjenesten',
        'Team, enheter, folk og mer',
      ])
      for (const navPage of [...NAV.flatMap((group) => group.pages), ...STATEMENTS]) {
        const option = page.getByRole('option', { name: navPage.label, ...hidden })
        expect(option.getAttribute('href')).toBe(navPage.href)
      }
    })

    it('can report an error, through the footer’s dialog or its page', async () => {
      const page = await render()

      const option = page.getByRole('option', { name: 'Gi tilbakemelding', ...hidden })
      expect(option.getAttribute('href')).toBe('/meld-fra')
      expect(option.getAttribute('data-opens')).toBe('meld-fra')
    })

    it('has no hits from the search until something is typed', async () => {
      const page = await render()

      const hits = labelledBy(page, 'Team, enheter, folk og mer')!
      expect(hits.getAttribute('role')).toBe('group')
      expect(hits.hidden).toBe(true)
      expect(within(hits).queryAllByRole('option', hidden)).toHaveLength(0)
    })
  })

  describe('layout', () => {
    const renderLayout = async (locals: App.Locals) => {
      const container = await AstroContainer.create()
      return parse(
        await container.renderToString(Layout, {
          props: { title: 'Forside' },
          locals,
          request: new Request('http://localhost:4321/'),
        }),
      )
    }

    it('is on every page for those logged in', async () => {
      const page = await renderLayout({ user: kari })

      expect(labelledBy(page, 'Gå til')?.tagName).toBe('DIALOG')
    })

    it('is left out for those not logged in, as the search is', async () => {
      const page = await renderLayout({})

      expect(page.queryByText('Gå til')).toBeNull()
    })
  })
})
