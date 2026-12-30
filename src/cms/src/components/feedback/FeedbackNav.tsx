import type { ServerProps } from 'payload'
import React from 'react'

import { feedbackLinks } from './feedbackLinks'
import { FeedbackNavLinks } from './FeedbackNavLinks'
import { feedbackOverviewURL } from './feedbackQuery'

// Tilbakemeldinger at the top of the navigation, for those who have any. Named
// in Norwegian in both languages, like the other groups and collections.
export async function FeedbackNav({ i18n, payload, user }: ServerProps) {
  if (!payload || !user) return null
  const links = await feedbackLinks(payload, user)
  if (!links.length) return null

  const en = i18n?.language === 'en'
  return (
    <FeedbackNavLinks
      group="Tilbakemeldinger"
      links={links.map((link) => ({
        ...link,
        openLabel: en ? `${link.open} open` : `${link.open} ${link.open === 1 ? 'åpen' : 'åpne'}`,
      }))}
      listURL={feedbackOverviewURL(payload.config.routes.admin)}
    />
  )
}
