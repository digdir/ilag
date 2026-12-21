import type { GlobalConfig } from 'payload'

import { canEditPage } from '../access/pageOwner'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'
import { MARKDOWN_HELP } from '../utils/helptexts'

// A statement about ilag (NF-14): one markdown text. Administrators and
// redaktører maintain it, every change is kept as a version, and readers see
// only the published one.
const statement = (config: Pick<GlobalConfig, 'slug' | 'dbName' | 'label' | 'typescript'>): GlobalConfig => ({
  ...config,
  admin: {
    group: collectionGroups.governance,
    hidden: ({ user }) => !canEditPage(user, config.slug),
  },
  access: {
    // Those who edit it may read drafts; everyone else only what is published, also with `?draft=true`.
    read: ({ req }) =>
      canEditPage(req.user, config.slug) ? true : isSignedIn(req.user) && { _status: { equals: 'published' } },
    readVersions: ({ req }) => canEditPage(req.user, config.slug),
    update: ({ req }) => canEditPage(req.user, config.slug),
  },
  versions: {
    drafts: true,
    max: 0,
  },
  fields: [
    {
      name: 'text',
      label: 'Tekst',
      type: 'textarea',
      admin: { description: `${MARKDOWN_HELP} Start en linje med ## for en overskrift.`, rows: 24 },
    },
  ],
})

export const PrivacyStatement = statement({
  slug: 'personvernerklaering',
  dbName: 'privacy_statement',
  label: 'Personvernerklæring',
  typescript: { interface: 'PrivacyStatement' },
})

export const AccessibilityStatement = statement({
  slug: 'tilgjengelighetserklaering',
  dbName: 'accessibility_statement',
  label: 'Tilgjengelighetserklæring',
  typescript: { interface: 'AccessibilityStatement' },
})
