import type { WidgetServerProps } from 'payload'
import React from 'react'

import { FeedbackCards } from './FeedbackCards'
import { countFeedback } from './feedbackQuery'

// The dashboard widget for feedback: the same cards as the overview of
// Tilbakemeldinger. Shows nothing to those who have none (TB-02).
export async function FeedbackWidget({ req, user }: WidgetServerProps) {
  const { i18n, payload } = req
  if (!user) return null
  const counts = await countFeedback(payload, user)
  if (!counts.length) return null
  return (
    <section>
      <h2 className="feedback-overview__heading">Tilbakemeldinger</h2>
      <FeedbackCards adminRoute={payload.config.routes.admin} counts={counts} i18n={i18n} />
    </section>
  )
}
