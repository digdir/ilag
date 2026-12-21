import type { GlobalConfig } from 'payload'

import { canEditPage } from '../access/pageOwner'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'
import { MARKDOWN_HELP } from '../utils/helptexts'

// The page about innsatsområder: an intro, a text (IO-07) and the areas, with their
// purpose and goals (IO-01). Administrators and redaktører maintain both
// (IO-06), every change is kept as a version, and readers see only the
// published one. The areas are rows here for now; linking teams to them
// (IO-03) needs a collection.
export const FocusAreas: GlobalConfig = {
  slug: 'innsatsomrader',
  dbName: 'focus_areas',
  label: 'Innsatsområder',
  typescript: {
    interface: 'FocusAreas',
  },
  admin: {
    group: collectionGroups.governance,
    hidden: ({ user }) => !canEditPage(user, 'innsatsomrader'),
  },
  access: {
    // Those who edit it may read drafts; everyone else only what is published, also with `?draft=true`.
    read: ({ req }) =>
      canEditPage(req.user, 'innsatsomrader') ? true : isSignedIn(req.user) && { _status: { equals: 'published' } },
    readVersions: ({ req }) => canEditPage(req.user, 'innsatsomrader'),
    update: ({ req }) => canEditPage(req.user, 'innsatsomrader'),
  },
  versions: {
    drafts: true,
    max: 0,
  },
  fields: [
    {
      name: 'intro',
      label: 'Innledning',
      type: 'textarea',
      admin: { description: 'Vises under overskriften, over figuren «Slik jobber vi i et innsatsområde».' },
    },
    {
      name: 'text',
      label: 'Tekst',
      type: 'textarea',
      admin: { description: `Vises under figuren, over tabellen med innsatsområdene. ${MARKDOWN_HELP} Start en linje med ## for en overskrift.`, rows: 16 },
    },
    {
      name: 'areas',
      label: 'Innsatsområder',
      type: 'array',
      labels: { singular: 'Innsatsområde', plural: 'Innsatsområder' },
      admin: { description: 'Vises i en tabell under teksten, i samme rekkefølge som her.' },
      fields: [
        { name: 'name', label: 'Navn', type: 'text', required: true },
        {
          name: 'purpose',
          label: 'Formål',
          type: 'textarea',
          admin: { description: 'Kort om hvorfor innsatsområdet finnes.' },
        },
        {
          name: 'goals',
          label: 'Mål',
          type: 'textarea',
          admin: { description: `Hva innsatsområdet skal oppnå, for eksempel ett mål per punkt. ${MARKDOWN_HELP}` },
        },
      ],
    },
  ],
}
