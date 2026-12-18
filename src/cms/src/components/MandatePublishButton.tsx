'use client'

import { PublishButton, useTranslation } from '@payloadcms/ui'
import type { PublishButtonClientProps } from 'payload'
import React from 'react'

// Payload's publish button on a mandate, which approves it and makes it the
// current mandate (TO-16). Payload's own label, «Publiser endringer», doesn't
// say that, so this one does. Everything else is Payload's button.
export function MandatePublishButton(props: PublishButtonClientProps) {
  const { i18n } = useTranslation()
  return <PublishButton {...props} label={i18n.language === 'en' ? 'Publish as current' : 'Publiser som gjeldende'} />
}
