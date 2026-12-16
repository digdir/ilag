import type { WidgetServerProps } from 'payload'
import React from 'react'

import { canEditSharedContent } from '@/access/isEditor'
import { toolsResponsibleFor } from '@/access/toolEditor'
import { CardList } from './CardList'

// The dashboard widget for those responsible for a tool (VK-10): their tools,
// each a link to the tool. Shows nothing to administrators and redaktører, who
// have all the tools among Payload's collection cards.
export async function MyTools({ req, user }: WidgetServerProps) {
  const { i18n, payload } = req
  if (!user || canEditSharedContent(user)) return null
  const tools = await toolsResponsibleFor(payload, user)
  if (!tools.length) return null

  const en = i18n.language === 'en'
  return (
    <CardList
      heading={en ? 'Your tools' : 'Dine verktøy'}
      text={en ? 'You are responsible for these tools and can change them.' : 'Du er ansvarlig for disse verktøyene og kan endre dem.'}
      cards={tools.map(({ id, name }) => ({
        id,
        href: `${payload.config.routes.admin}/collections/verktoy/${id}`,
        title: name,
      }))}
    />
  )
}
