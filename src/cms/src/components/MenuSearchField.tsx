'use client'

import { getTranslation } from '@payloadcms/translations'
import { Link, ReactSelect, SearchIcon, useAuth, useConfig, useEntityVisibility, useTranslation } from '@payloadcms/ui'
import { type EntityToGroup, EntityType, groupNavItems } from '@payloadcms/ui/shared'
import { formatAdminURL } from 'payload/shared'
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { type ContentCollection, type ContentHit, findContent, type OwnContent } from './menuSearchContent'

interface MenuOption {
  [key: string]: unknown
  label: string
  /** Where it leads. */
  value: string
}

const INPUT_ID = 'menu-search'
// In the order of their groups in the results.
const CONTENT: ContentCollection[] = ['team', 'personer', 'enheter', 'verktoy', 'teamtyper', 'roller']

// In place of the select's arrow.
const SearchIndicator = () => (
  <span aria-hidden="true" className="menu-search__icon">
    <SearchIcon />
  </span>
)

const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean)

// How well a name matches, lowest best: exactly, from its start, from the start
// of a word, or anywhere. Then the shortest, so «person» finds Personer before
// Personvernerklæring.
const rank = (label: string, query: string) => {
  const name = label.toLowerCase()
  const match = name === query ? 0 : name.startsWith(query) ? 1 : name.includes(` ${query}`) ? 2 : 3
  return match * 1000 + name.length
}

// The best matches first, in each group and among the groups; the menu's order
// before anything is typed.
const sortByMatch = (groups: { label: string; options: MenuOption[] }[], query: string) => {
  if (!query) return groups
  return groups
    .map(({ label, options }) => ({
      label,
      options: [...options].sort((a, b) => rank(a.label, query) - rank(b.label, query)),
    }))
    .sort((a, b) => rank(a.options[0].label, query) - rank(b.options[0].label, query))
}

// Tab goes to the next result and Shift+Tab to the previous one, as the arrow
// keys do. From the last or first result they leave the field, so the keyboard
// is never trapped in it.
const tabThroughResults = (event: React.KeyboardEvent<HTMLDivElement>) => {
  if (event.key !== 'Tab') return
  const press = (key: string) =>
    event.target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
  const results = [...event.currentTarget.querySelectorAll('.rs__option')]
  if (!results.length) return
  const current = results.findIndex((result) => result.classList.contains('rs__option--is-focused'))
  if (!results[current + (event.shiftKey ? -1 : 1)]) {
    // Closes the list first: it scrolls, so the browser would stop at it.
    press('Escape')
    return
  }
  event.preventDefault()
  event.stopPropagation()
  press(event.shiftKey ? 'ArrowUp' : 'ArrowDown')
}

// Without it, Tab opens the result. A setting of react-select that Payload passes on, but has no type for.
const tabOpensNothing = { tabSelectsValue: false } as object

const shortcut = () => (/mac|iphone|ipad/i.test(globalThis.navigator?.platform ?? '') ? '⌘K' : 'Ctrl+K')

// Norwegian in both languages, like the names it finds. Grouped as in the menu, with only what the user sees there.
export function MenuSearchField({ feedback, own }: { feedback: MenuOption[]; own: OwnContent }) {
  const { config } = useConfig()
  const { permissions } = useAuth()
  const { i18n } = useTranslation()
  const { visibleEntities } = useEntityVisibility()
  const [href, setHref] = useState(config.routes.admin)
  const [text, setText] = useState('')
  const [found, setFound] = useState<{ query: string; hits: ContentHit[] }>({ query: '', hits: [] })
  const link = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const focusOnShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      document.getElementById(INPUT_ID)?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', focusOnShortcut)
    return () => document.removeEventListener('keydown', focusOnShortcut)
  }, [])

  const { admin: adminRoute, api: apiRoute } = config.routes
  // Only what is in the user's menu. A string, so the effect runs when it changes.
  const searched = CONTENT.filter((slug) => visibleEntities.collections.includes(slug)).join()
  const query = words(text).join(' ')
  const searches = query.length > 1 && searched !== ''
  const hits = searches && found.query === query ? found.hits : []
  useEffect(() => {
    if (!searches) return
    const controller = new AbortController()
    const { signal } = controller
    // Waits for a pause in the typing.
    const timer = setTimeout(async () => {
      const hits = await findContent(query, searched.split(',') as ContentCollection[], own, {
        adminRoute,
        apiRoute,
        signal,
      }).catch(() => [])
      if (!signal.aborted) setFound({ query, hits })
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [adminRoute, apiRoute, own, query, searched, searches])

  if (!permissions) return null

  const entities = [
    ...config.collections
      .filter(({ slug }) => visibleEntities.collections.includes(slug))
      .map((entity) => ({ entity, type: EntityType.collection })),
    ...config.globals
      .filter(({ slug }) => visibleEntities.globals.includes(slug))
      .map((entity) => ({ entity, type: EntityType.global })),
  ] as unknown as EntityToGroup[]
  const groups = groupNavItems(entities, permissions, i18n).map(({ entities, label }) => ({
    label,
    options: entities.map(({ slug, type, label }) => ({
      label: getTranslation(label, i18n),
      value: formatAdminURL({ adminRoute: config.routes.admin, path: `/${type}/${slug}` }),
    })),
  }))
  const content = CONTENT.map((slug) => {
    const collection = config.collections.find((c) => c.slug === slug)
    return {
      label: collection ? getTranslation(collection.labels.plural, i18n) : slug,
      options: hits.filter((hit) => hit.collection === slug).map(({ href, label }) => ({ label, value: href })),
    }
  })
  const options = sortByMatch(
    [...groups, { label: 'Tilbakemeldinger', options: feedback }, ...content].filter((group) => group.options.length),
    query,
  )

  return (
    <div className="menu-search" onKeyDownCapture={tabThroughResults}>
      <label className="menu-search__hidden" htmlFor={INPUT_ID}>
        Søk
      </label>
      <ReactSelect
        {...tabOpensNothing}
        blurInputOnSelect
        components={{ DropdownIndicator: SearchIndicator }}
        // By the name only; the default also matches the URL.
        filterOption={({ label }, search) => words(search).every((word) => label.toLowerCase().includes(word))}
        inputId={INPUT_ID}
        isClearable={false}
        isLoading={searches && found.query !== query}
        noOptionsMessage={() => 'Ingen treff'}
        onChange={(option) => {
          flushSync(() => setHref((option as MenuOption).value))
          link.current?.click()
        }}
        onInputChange={setText}
        options={options}
        placeholder={`Søk (${shortcut()})`}
        value={null as never}
      />
      {/* Clicked when something is chosen: Payload asks about unsaved changes when a link is clicked. */}
      <Link aria-hidden="true" className="menu-search__hidden" href={href} prefetch={false} ref={link} tabIndex={-1} />
    </div>
  )
}
