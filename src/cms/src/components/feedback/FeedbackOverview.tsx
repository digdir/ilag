import { getTranslation, type I18nClient } from '@payloadcms/translations'
import Link from 'next/link'
import type { CollectionConfig, Payload, TypedUser } from 'payload'
import React from 'react'

import { FeedbackCards } from './FeedbackCards'
import { countFeedback, feedbackListURL } from './feedbackQuery'

interface Props {
  i18n: I18nClient
  payload: Payload
  title: NonNullable<CollectionConfig['labels']>['plural']
  user: TypedUser
}

// A card per category the user has feedback in.
export async function FeedbackOverview({ i18n, payload, title, user }: Props) {
  const en = i18n.language === 'en'
  const admin = payload.config.routes.admin
  const counts = await countFeedback(payload, user)

  return (
    <div className="feedback-overview">
      <h1 className="feedback-overview__title">{getTranslation(title ?? '', i18n)}</h1>
      <p className="feedback-overview__intro">
        {en
          ? 'Choose a category to see its open feedback.'
          : 'Velg en kategori for å se de åpne tilbakemeldingene i den.'}
      </p>
      {counts.length ? (
        <FeedbackCards adminRoute={admin} counts={counts} i18n={i18n} />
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
