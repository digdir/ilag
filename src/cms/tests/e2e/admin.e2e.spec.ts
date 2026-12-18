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
      await page.getByRole('link', { name: /Nytt verktøy/ }).click()
      await expect(page.getByRole('heading', { name: 'Nytt verktøy' })).toBeVisible()
      await expect(page.getByRole('link', { name: /^(Åpne|Open)$/ })).toHaveAttribute('aria-current', 'page')
      await expect(page.getByRole('link', { name })).toBeVisible()
      await expect(page.locator('th', { hasText: 'Navn på verktøyet' })).toBeVisible()

      await page.getByRole('link', { name: /(Alle kategorier|All categories)$/ }).click()
      await expect(page.getByRole('link', { name: /^(Se alle tilbakemeldinger|See all feedback)$/ })).toBeVisible()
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
