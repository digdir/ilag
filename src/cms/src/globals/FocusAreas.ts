import type { GlobalConfig, PayloadRequest, Where } from 'payload'

import { canEditPage } from '../access/pageOwner'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'
import { MARKDOWN_HELP } from '../utils/helptexts'
import { idOf } from '../utils/ids'

// The people saved as områdeansvarlig, so the page can still be saved after one
// of them has left. As `storedResponsible` in Tools.
const storedResponsible = async (req: PayloadRequest) => {
  const { areas } = await req.payload.findGlobal({ slug: 'innsatsomrader', draft: true, depth: 0, req })
  return (areas ?? []).flatMap((area) => idOf(area.responsible) ?? [])
}

// The page about innsatsområder: an intro, a text before and one
// after the figure (IO-07), and the areas, with their purpose, goals and
// områdeansvarlig (IO-01). Administrators and redaktører maintain it all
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
      admin: { description: 'Vises under overskriften.' },
    },
    {
      name: 'textBeforeFigure',
      label: 'Tekst før figuren',
      type: 'textarea',
      admin: { description: `Vises over figuren av et innsatsområde. ${MARKDOWN_HELP} Start en linje med ## for en overskrift.`, rows: 8 },
    },
    {
      name: 'text',
      label: 'Tekst etter figuren',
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
        {
          name: 'responsible',
          label: 'Områdeansvarlig',
          type: 'relationship',
          relationTo: 'personer',
          filterOptions: async ({ req }) => {
            const active: Where = { active: { equals: true } }
            const current = await storedResponsible(req)
            return current.length ? { or: [active, { id: { in: current } }] } : active
          },
          admin: { description: 'Personen som leder innsatsområdet. Vises i tabellen, med lenke til personens side.' },
        },
      ],
    },
  ],
}
