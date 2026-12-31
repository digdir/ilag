import type { WidgetServerProps } from 'payload'
import React from 'react'

import { isAdmin } from '@/access/isAdmin'
import { unitsLedBy } from '@/access/unitLeader'
import { idOf } from '@/utils/ids'
import { CardList } from './CardList'

// The dashboard widget for unit leaders (LO-03): the units they lead, each a
// link to the unit's mandate, or to a new one when it has none. Shows nothing
// to administrators, who have all mandates among Payload's collection cards.
export async function MyUnits({ req, user }: WidgetServerProps) {
  const { i18n, payload } = req
  if (!user || isAdmin(user)) return null
  const units = await unitsLedBy(payload, user)
  if (!units.length) return null

  const { docs: mandates } = await payload.find({
    collection: 'mandater',
    where: { unit: { in: units.map(({ id }) => id) } },
    pagination: false,
    depth: 0,
  })
  const mandateOf = new Map(mandates.map((mandate) => [idOf(mandate.unit), mandate.id]))

  const en = i18n.language === 'en'
  return (
    <CardList
      heading={en ? 'Your units' : 'Dine enheter'}
      text={
        en
          ? 'You can change and approve the mandate of these units, as their leader.'
          : 'Du kan endre og godkjenne mandatet til disse enhetene, som enhetsleder.'
      }
      cards={units.map(({ id, name }) => ({
        id,
        href: `${payload.config.routes.admin}/collections/mandater/${mandateOf.get(id) ?? 'create'}`,
        title: mandateOf.has(id) ? name : `${name} (${en ? 'no mandate' : 'mangler mandat'})`,
      }))}
    />
  )
}
