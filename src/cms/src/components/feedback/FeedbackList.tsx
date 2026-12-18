import { DefaultListView, Gutter } from '@payloadcms/ui'
import type { ListViewClientProps, ListViewServerProps } from 'payload'
import { serverProps } from 'payload/shared'
import React from 'react'

import { FeedbackOverview } from './FeedbackOverview'
import { showsOverview } from './feedbackQuery'

// Props Payload gives a server list view on top of the client ones; they can't
// be passed on to the client.
const serverOnly = new Set<string>([...serverProps, 'collectionConfig', 'data', 'limit', 'listSearchableFields'])

// The list view of Tilbakemeldinger: an overview with a card per category, or,
// once a card, a filter or a search is chosen, Payload's own list.
export function FeedbackList(props: ListViewServerProps) {
  const { collectionConfig, i18n, payload, searchParams, user } = props
  if (!user || !showsOverview(searchParams)) {
    const clientProps = Object.fromEntries(Object.entries(props).filter(([key]) => !serverOnly.has(key)))
    return <DefaultListView {...(clientProps as ListViewClientProps)} />
  }
  return (
    <div className="collection-list collection-list--tilbakemeldinger">
      <Gutter className="collection-list__wrap">
        <FeedbackOverview i18n={i18n} payload={payload} title={collectionConfig.labels.plural} user={user} />
      </Gutter>
    </div>
  )
}
