import { getTranslation, type I18nClient } from '@payloadcms/translations'
import Link from 'next/link'
import type { CollectionConfig, Payload, TypedUser } from 'payload'
import React from 'react'

import { countFeedback, feedbackListURL } from './feedbackQuery'

interface Props {
  i18n: I18nClient
  payload: Payload
  title: NonNullable<CollectionConfig['labels']>['plural']
  user: TypedUser
}

// A card per category the user has feedback in, with how much is open, each a
// link to that category's open feedback.
export async function FeedbackOverview({ i18n, payload, title, user }: Props) {
  const en = i18n.language === 'en'
  const admin = payload.config.routes.admin
  const counts = await countFeedback(payload, user)

  const open = (n: number, inProgress: number) => {
    if (!n && !inProgress) return en ? 'nothing open' : 'ingen åpne'
    const parts = []
    if (n) parts.push(en ? `${n} new` : `${n} ${n === 1 ? 'ny' : 'nye'}`)
    if (inProgress) parts.push(en ? `${inProgress} in progress` : `${inProgress} under arbeid`)
    return parts.join(' · ')
  }

  return (
    <div className="feedback-overview">
      <h1 className="feedback-overview__title">{getTranslation(title ?? '', i18n)}</h1>
      <p className="feedback-overview__intro">
        {en
          ? 'Choose a category to see its open feedback.'
          : 'Velg en kategori for å se de åpne tilbakemeldingene i den.'}
      </p>
      {counts.length ? (
        <ul className="feedback-overview__cards">
          {counts.map((count) => (
            <li key={count.category}>
              <Link
                className="feedback-overview__card"
                href={feedbackListURL(admin, { category: count.category })}
                prefetch={false}
              >
                <h2 className="feedback-overview__card-title">{count.label}</h2>
                <p className={count.new || count.inProgress ? undefined : 'feedback-overview__muted'}>
                  {open(count.new, count.inProgress)}
                </p>
                <p className="feedback-overview__muted">
                  {en ? `${count.total} in all` : `${count.total} totalt`}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>{en ? 'You have no feedback to follow up.' : 'Du har ingen tilbakemeldinger å følge opp.'}</p>
      )}
      <p>
        <Link href={feedbackListURL(admin, { status: 'all' })} prefetch={false}>
          {en ? 'See all feedback' : 'Se alle tilbakemeldinger'}
        </Link>
      </p>
    </div>
  )
}
