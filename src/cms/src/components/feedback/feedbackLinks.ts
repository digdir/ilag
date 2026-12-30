import type { Payload, TypedUser } from 'payload'
import { cache } from 'react'

import { isAdmin } from '@/access/isAdmin'
import { FEEDBACK_CATEGORIES, type FeedbackCategory } from '@/collections/Feedback'

import { countFeedback, feedbackListURL } from './feedbackQuery'

export interface FeedbackLink {
  /** None for the link to all feedback. */
  category?: FeedbackCategory
  href: string
  label: string
  open: number
}

// The links to Tilbakemeldinger in the menu and its search: one per category,
// with how much is open, and one to all. Administrators, who get all feedback,
// always see every category; everyone else only those they have feedback in,
// and no links when they have none (TB-02). Looked up once per page.
export const feedbackLinks = cache(async (payload: Payload, user: TypedUser): Promise<FeedbackLink[]> => {
  const counts = await countFeedback(payload, user)
  const categories = FEEDBACK_CATEGORIES.filter(
    ({ value }) => isAdmin(user) || counts.some((c) => c.category === value),
  )
  if (!categories.length) return []
  const admin = payload.config.routes.admin
  return [
    ...categories.map(({ value, label }) => {
      const count = counts.find((c) => c.category === value)
      return {
        category: value,
        href: feedbackListURL(admin, { category: value }),
        label,
        open: count ? count.new + count.inProgress : 0,
      }
    }),
    { href: feedbackListURL(admin, { status: 'all' }), label: 'Alle tilbakemeldinger', open: 0 },
  ]
})
