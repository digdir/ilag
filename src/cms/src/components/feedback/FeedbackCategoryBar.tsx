import Link from 'next/link'
import type { ServerProps } from 'payload'
import React from 'react'

import { FEEDBACK_CATEGORIES } from '@/collections/Feedback'

import { categoryOf, feedbackListURL, feedbackOverviewURL, type StatusFilter, statusFilterOf } from './feedbackQuery'

// Above the list of one category: back to the overview, and which statuses to
// show.
export function FeedbackCategoryBar({ i18n, payload, searchParams }: ServerProps) {
  const category = categoryOf(searchParams)
  if (!category) return null
  const en = i18n.language === 'en'
  const admin = payload.config.routes.admin
  const current = statusFilterOf(searchParams)
  const label = FEEDBACK_CATEGORIES.find((c) => c.value === category)!.label

  const filters: { status: StatusFilter; label: string }[] = [
    { status: 'open', label: en ? 'Open' : 'Åpne' },
    { status: 'rettet', label: en ? 'Fixed' : 'Rettet' },
    { status: 'avvist', label: en ? 'Rejected' : 'Avvist' },
    { status: 'all', label: en ? 'All' : 'Alle' },
  ]

  return (
    <div className="feedback-category-bar">
      <Link href={feedbackOverviewURL(admin)} prefetch={false}>
        ← {en ? 'All categories' : 'Alle kategorier'}
      </Link>
      <h2 className="feedback-category-bar__title">{label}</h2>
      <nav aria-label={en ? 'Status' : 'Status'} className="feedback-category-bar__filters">
        {filters.map((filter) => (
          <Link
            aria-current={filter.status === current ? 'page' : undefined}
            className="feedback-category-bar__filter"
            href={feedbackListURL(admin, { category, status: filter.status })}
            key={filter.status}
            prefetch={false}
          >
            {filter.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
