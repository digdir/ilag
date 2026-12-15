import type { WidgetServerProps } from 'payload'
import React from 'react'

import { isAdmin } from '@/access/isAdmin'
import { testDataEnabled } from '@/seed/endpoints'
import { countTestData } from '@/seed/seed'

import { TestDataButtons } from './TestDataButtons'

// The dashboard widget that adds and removes the test data in a test
// environment, for administrators. Shows nothing where TEST_DATA isn't on.
export async function TestData({ req, user }: WidgetServerProps) {
  if (!testDataEnabled() || !isAdmin(user)) return null
  const en = req.i18n.language === 'en'
  const records = await countTestData(req.payload)

  return (
    <section style={{ marginBottom: 'calc(var(--base) * 2)' }}>
      <h2 style={{ marginBottom: 'var(--base)' }}>{en ? 'Test data' : 'Testdata'}</h2>
      <p style={{ marginBottom: 'var(--base)' }}>
        {en
          ? 'Adds the same test data as on a developer machine, without users. Removing it deletes only what was added here and nobody has changed since.'
          : 'Legger inn de samme testdataene som på en utviklermaskin, uten brukere. Å fjerne dem sletter bare det som ble lagt inn her og som ingen har endret siden.'}
      </p>
      <p style={{ marginBottom: 'var(--base)' }}>
        {en ? `Records from the test data now: ${records}.` : `Poster fra testdataene nå: ${records}.`}
      </p>
      <TestDataButtons apiRoute={req.payload.config.routes.api} en={en} />
    </section>
  )
}
