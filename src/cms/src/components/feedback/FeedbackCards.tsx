import type { I18nClient } from '@payloadcms/translations'
import Link from 'next/link'
import React from 'react'

import { type CategoryCount, feedbackListURL } from './feedbackQuery'

// A card per category, with how much is open, each a link to that category's
// open feedback.
export function FeedbackCards({
  adminRoute,
  counts,
  i18n,
}: {
  adminRoute: string
  counts: CategoryCount[]
  i18n: Pick<I18nClient, 'language'>
}) {
  const en = i18n.language === 'en'

  const open = (n: number, inProgress: number) => {
    if (!n && !inProgress) return en ? 'nothing open' : 'ingen åpne'
    const parts = []
    if (n) parts.push(en ? `${n} new` : `${n} ${n === 1 ? 'ny' : 'nye'}`)
    if (inProgress) parts.push(en ? `${inProgress} in progress` : `${inProgress} under arbeid`)
    return parts.join(' · ')
  }

  return (
    <ul className="feedback-overview__cards">
      {counts.map((count) => (
        <li key={count.category}>
          <Link
            className="feedback-overview__card"
            href={feedbackListURL(adminRoute, { category: count.category })}
            prefetch={false}
          >
            <h2 className="feedback-overview__card-title">{count.label}</h2>
            <p className={count.new || count.inProgress ? undefined : 'feedback-overview__muted'}>
              {open(count.new, count.inProgress)}
            </p>
            <p className="feedback-overview__muted">{en ? `${count.total} in all` : `${count.total} totalt`}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
