import type { GlobalConfig, PayloadRequest } from 'payload'

import { isAdmin } from '../access/isAdmin'
import { isSignedIn } from '../access/isSignedIn'
import { ownsPage } from '../access/pageOwner'
import { collectionGroups } from '../collections/groups'
import { validSiteLink } from '../utils/links'

const LINK_HELP = 'En side i ilag, som «/verktoy/veiviser», eller en lenke som starter med https://.'

// The icons an entrance may have; the values are icon names in the frontend's src/lib/icons.ts.
const ENTRY_ICONS = [
  { label: 'Organisasjon', value: 'Buildings3' },
  { label: 'Kompass', value: 'Compass' },
  { label: 'Team og folk', value: 'PersonGroup' },
  { label: 'Verktøy', value: 'Wrench' },
  { label: 'Begreper', value: 'OpenBook' },
  { label: 'Dokument', value: 'FileText' },
]

// Administrators, and the page's content owner (NF-15).
const isAdminOrOwner = (user: PayloadRequest['user']) => isAdmin(user) || ownsPage(user, 'forside')

// The front page (3.15): the texts at the top and the entrances for new
// employees (FS-02) and for those who are to set up a team (FS-03), each one
// link with an icon, in fixed fields; the page decides the layout and adds the newest tools from the
// toolbox (FS-05) itself. The changes in ilag (FS-06) are markdown files in
// the frontend, written with each feature (ADR-0011). Administrators
// maintain it, and every change is kept as a version, as for the
// styringsfundament. Readers see only the published one.
export const FrontPage: GlobalConfig = {
  slug: 'forside',
  dbName: 'front_page',
  label: 'Forside',
  typescript: {
    interface: 'FrontPage',
  },
  admin: {
    group: collectionGroups.pageTexts,
    hidden: ({ user }) => !isAdminOrOwner(user),
  },
  access: {
    // Administrators may read drafts; everyone else only what is published, also with `?draft=true`.
    read: ({ req }) => (isAdminOrOwner(req.user) ? true : isSignedIn(req.user) && { _status: { equals: 'published' } }),
    readVersions: ({ req }) => isAdminOrOwner(req.user),
    update: ({ req }) => isAdminOrOwner(req.user),
  },
  versions: {
    drafts: true,
    max: 0,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Toppen',
          fields: [
            {
              name: 'eyebrow',
              label: 'Overtittel',
              type: 'text',
              admin: { description: 'Vises med små bokstaver over overskriften.' },
            },
            { name: 'title', label: 'Overskrift', type: 'text' },
            { name: 'intro', label: 'Innledning', type: 'textarea' },
            {
              name: 'image',
              label: 'Illustrasjon',
              type: 'upload',
              relationTo: 'medier',
              admin: { description: 'Vises ved siden av overskriften. Uten et bilde vises ilags egen illustrasjon.' },
            },
          ],
        },
        {
          label: 'Innganger',
          fields: [
            {
              name: 'entries',
              label: 'Innganger',
              type: 'array',
              labels: { singular: 'Inngang', plural: 'Innganger' },
              admin: {
                description: 'Vises nederst på forsiden som gule kort side om side. Hele kortet er en lenke.',
              },
              fields: [
                {
                  name: 'title',
                  label: 'Overskrift',
                  type: 'text',
                  required: true,
                  admin: { description: 'Hva leseren gjør, som «Start veiviseren».' },
                },
                { name: 'text', label: 'Tekst', type: 'textarea' },
                {
                  name: 'href',
                  label: 'Lenke',
                  type: 'text',
                  required: true,
                  validate: validSiteLink,
                  admin: { description: LINK_HELP },
                },
                {
                  name: 'icon',
                  label: 'Ikon',
                  type: 'select',
                  required: true,
                  defaultValue: ENTRY_ICONS[0].value,
                  options: ENTRY_ICONS,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
