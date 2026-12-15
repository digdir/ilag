import { getTranslation } from '@payloadcms/translations'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Card, Gutter } from '@payloadcms/ui'
import { notFound } from 'next/navigation'
import type { AdminViewServerProps, Payload, ServerProps, WidgetServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'
import React from 'react'

import { isAdmin } from '@/access/isAdmin'
import { testDataEnabled } from '@/seed/endpoints'
import { TEST_DATA_PARTS } from '@/seed/parts'
import { countTestData, testDataGlobals } from '@/seed/seed'

import { type PartRow, TestDataForm } from './TestDataForm'
import { TestDataNavLink } from './TestDataNavLink'

// The Testdata page, its card on the dashboard and its link in the
// navigation: only in a test environment (TEST_DATA=on), and only for
// administrators.

const shown = (user: Parameters<typeof isAdmin>[0] | undefined) => testDataEnabled() && isAdmin(user)
const href = (payload: Payload) => formatAdminURL({ adminRoute: payload.config.routes.admin, path: '/testdata' })
const title = (en: boolean) => (en ? 'Test data' : 'Testdata')
const group = (en: boolean) => (en ? 'Test environment' : 'Testmiljø')

// A card like the ones for collections, under its own heading.
export function TestData({ req, user }: WidgetServerProps) {
  if (!shown(user)) return null
  const en = req.i18n.language === 'en'
  return (
    <div className="collections">
      <div className="collections__wrap">
        <div className="collections__group">
          <h2 className="collections__label">{group(en)}</h2>
          <ul className="collections__card-list">
            <li>
              <Card href={href(req.payload)} id="card-testdata" title={title(en)} titleAs="h3" />
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export function TestDataNav({ i18n, payload, user }: ServerProps) {
  if (!payload || !shown(user)) return null
  const en = i18n?.language === 'en'
  return <TestDataNavLink group={group(en)} href={href(payload)} label={title(en)} />
}

export async function TestDataView({ initPageResult, params, searchParams, viewActions }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  if (!shown(req.user)) notFound()
  const { i18n, payload } = req
  const en = i18n.language === 'en'
  const counts = await countTestData(payload)
  const globals = await testDataGlobals(payload)

  const label = (slug: string) => {
    const collection = payload.config.collections.find((c) => c.slug === slug)
    if (collection) return getTranslation(collection.labels.plural, i18n)
    const global = payload.config.globals.find((g) => g.slug === slug)
    return global ? getTranslation(global.label, i18n) : slug
  }
  const rows: PartRow[] = TEST_DATA_PARTS.map((part) => {
    if (part.global) {
      const status = {
        empty: en ? 'empty' : 'tom',
        seed: en ? 'filled in from the test data' : 'fylt inn fra testdataene',
        edited: en ? 'edited, is left as it is' : 'endret, blir stående',
      }[globals[part.global] ?? 'empty']
      return { key: part.key, label: label(part.global), status, needs: part.needs }
    }
    const collections = part.collections ?? []
    const records = collections.reduce((sum, c) => sum + (counts[c] ?? 0), 0)
    return {
      key: part.key,
      label: collections.map((c, i) => (i ? label(c).toLocaleLowerCase() : label(c))).join(en ? ' and ' : ' og '),
      status: en ? `${records} from the test data` : `${records} fra testdataene`,
      needs: part.needs,
    }
  })

  return (
    <DefaultTemplate
      i18n={i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      viewActions={viewActions}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <h1 style={{ margin: 'calc(var(--base) * 1.5) 0 var(--base)' }}>{title(en)}</h1>
        <p style={{ marginBottom: 'calc(var(--base) * 1.5)', maxWidth: '45rem' }}>
          {en
            ? 'Adds the same test data as on a developer machine, without users. Removing deletes only what was added here and nobody has changed since, and keeps what other records still use.'
            : 'Legger inn de samme testdataene som på en utviklermaskin, uten brukere. Å fjerne sletter bare det som ble lagt inn her og som ingen har endret siden, og lar stå det andre poster fortsatt bruker.'}
        </p>
        <TestDataForm apiRoute={payload.config.routes.api} en={en} rows={rows} title={title(en)} />
      </Gutter>
    </DefaultTemplate>
  )
}
