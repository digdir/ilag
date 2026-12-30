import { test, expect, Page } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../../src/payload.config.js'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'

test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    await seedTestUser()

    const context = await browser.newContext()
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('can navigate to dashboard', async () => {
    await page.goto('http://localhost:3000/admin')
    await expect(page).toHaveURL('http://localhost:3000/admin')
    const dashboardArtifact = page.locator('span[title="Dashboard"]').first()
    await expect(dashboardArtifact).toBeVisible()
  })

  test('links back to the frontend from the top bar', async () => {
    await page.goto('http://localhost:3000/admin/collections/brukere')
    const link = page.getByRole('link', { name: /^(Gå til|Go to) ilag$/ })
    await expect(link).toHaveAttribute('href', 'http://localhost:4321')
  })

  test('finds collections, globals and feedback from the search in the header', async () => {
    await page.goto('http://localhost:3000/admin')
    const search = page.getByRole('combobox', { name: 'Søk' })
    await expect(search).toBeVisible()
    for (const [text, options, url] of [
      ['team', ['Team', 'Teammedlemskap', 'Teamtyper'], /\/admin\/collections\/team(\?|$)/],
      ['verktøy', ['Verktøy', 'Nytt verktøy'], /\/admin\/collections\/verktoy/],
      ['begr', ['Begreper'], /\/admin\/collections\/begreper/],
      ['forsi', ['Forside'], /\/admin\/globals\/forside/],
      ['nytt te', ['Nytt team'], /\/admin\/collections\/tilbakemeldinger\?.*nytt-team/],
    ] as const) {
      await page.keyboard.press('ControlOrMeta+k')
      await expect(search).toBeFocused()
      await search.fill(text)
      await expect(page.getByRole('option').first()).toHaveText(options[0])
      for (const option of options) await expect(page.getByRole('option', { name: option, exact: true })).toBeVisible()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(url)
    }

    // Tab goes through the results without opening one, and out of the field after the last.
    await page.keyboard.press('ControlOrMeta+k')
    await search.fill('nytt ')
    const highlighted = page.locator('.rs__option--is-focused')
    await expect(highlighted).toHaveText('Nytt team')
    const before = page.url()
    await page.keyboard.press('Tab')
    await expect(highlighted).toHaveText('Nytt verktøy')
    await page.keyboard.press('Shift+Tab')
    await expect(highlighted).toHaveText('Nytt team')
    await expect(search).toBeFocused()
    await search.fill('nytt verktøy')
    await expect(page.getByRole('option')).toHaveText(['Nytt verktøy'])
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: /^(Gå til|Go to) ilag$/ })).toBeFocused()
    expect(page.url()).toBe(before)

    // Content too, from the search index.
    const payload = await getPayload({ config })
    const name = `e2e-begrepsverktoy-${Date.now()}`
    const tool = await payload.create({
      collection: 'verktoy',
      data: { name, toolType: 'mal', description: 'Et verktøy.' },
    })
    try {
      await page.keyboard.press('ControlOrMeta+k')
      await search.fill(name)
      await page.getByRole('option', { name }).click()
      await expect(page).toHaveURL(new RegExp(`/admin/collections/verktoy/${tool.id}`))
    } finally {
      await payload.delete({ collection: 'verktoy', id: tool.id })
    }
  })

  test('can navigate to list view', async () => {
    await page.goto('http://localhost:3000/admin/collections/brukere')
    // The list view may add its default query (?depth=1&limit=10) once loaded.
    await expect(page).toHaveURL(/^http:\/\/localhost:3000\/admin\/collections\/brukere(\?.*)?$/)
    const listViewArtifact = page.locator('h1', { hasText: 'Brukere' }).first()
    await expect(listViewArtifact).toBeVisible()
  })

  test('can navigate to edit view', async () => {
    await page.goto('http://localhost:3000/admin/collections/brukere/create')
    await expect(page).toHaveURL(/\/admin\/collections\/brukere\/[a-zA-Z0-9-_]+/)
    const editViewArtifact = page.locator('input[name="email"]')
    await expect(editViewArtifact).toBeVisible()
  })

  test('opens Tilbakemeldinger on a card per category, which leads to its list', async () => {
    const payload = await getPayload({ config })
    const name = `e2e-verktoy-${Date.now()}`
    const feedback = await payload.create({
      collection: 'tilbakemeldinger',
      data: { category: 'nytt-verktoy', status: 'ny', text: name, page: '/verktoy', newTool: { name } },
    })
    try {
      await page.goto('http://localhost:3000/admin/collections/tilbakemeldinger')
      await page.getByRole('link', { name: /^Nytt verktøy.*(totalt|in all)$/ }).click()
      await expect(page.getByRole('heading', { name: 'Nytt verktøy' })).toBeVisible()
      await expect(page.getByRole('link', { name: /^(Åpne|Open)$/ })).toHaveAttribute('aria-current', 'page')
      await expect(page.getByRole('link', { name })).toBeVisible()
      await expect(page.locator('th', { hasText: 'Navn på verktøyet' })).toBeVisible()

      await page.getByRole('link', { name: /(Alle kategorier|All categories)$/ }).click()
      await expect(page.getByRole('link', { name: /^(Se alle tilbakemeldinger|See all feedback)$/ })).toBeVisible()

      // The menu has the same categories, with how much is open.
      await page.getByRole('button', { name: /^(Åpne meny|Open Menu)$/i }).first().click()
      const inMenu = page.getByRole('navigation').getByRole('link', { name: /^Nytt verktøy.*\d+ (åpen|åpne|open)$/ })
      await inMenu.click()
      await expect(page.getByRole('heading', { name: 'Nytt verktøy' })).toBeVisible()
      await expect(inMenu).toHaveAttribute('aria-current', 'page')
    } finally {
      await payload.delete({ collection: 'tilbakemeldinger', id: feedback.id })
    }
  })

  // Swedish has Payload translations but isn't enabled, so it falls back to Norwegian.
  for (const [locale, loginLabel] of [
    ['nb-NO', 'Logg inn'],
    ['en-US', 'Login'],
    ['sv-SE', 'Logg inn'],
  ]) {
    test(`shows the admin panel in the right language for ${locale}`, async ({ browser }) => {
      const context = await browser.newContext({ locale })
      const localePage = await context.newPage()
      await localePage.goto('http://localhost:3000/admin/login')
      await expect(localePage.locator('button[type="submit"]')).toHaveText(loginLabel)
      await context.close()
    })
  }
})
