import type { CollectionConfig, PayloadRequest, Where } from 'payload'

import { adminOnly } from '../access/fields'
import { isAdmin } from '../access/isAdmin'
import { canEditSharedContent } from '../access/isEditor'
import { isSignedIn } from '../access/isSignedIn'
import { ownPages } from '../access/pageOwner'
import { idOf } from '../utils/ids'
import { collectionGroups } from './groups'

// The pages of the website that aren't about one team, unit, role, team type,
// tool or person (NF-15), in the order of its menu. `text` says where the
// page's text is: the intro on its entry, a global of its own, or none.
export const PAGES = [
  { key: 'forside', label: 'Forside', text: { global: 'forside' } },
  { key: 'prinsipper', label: 'Prinsipper', text: 'intro' },
  { key: 'styringsfundament', label: 'Styringsfundament', text: { global: 'styringsfundament' } },
  { key: 'portefolje', label: 'Porteføljestyring', text: { global: 'portefoljestyring' } },
  { key: 'team', label: 'Teamoversikt', text: 'intro' },
  { key: 'teamtyper', label: 'Teamtyper', text: 'intro' },
  { key: 'linjeorganisasjon', label: 'Linjeorganisasjon', text: 'intro' },
  { key: 'innsatsomrader', label: 'Innsatsområder', text: { global: 'innsatsomrader' } },
  { key: 'roller', label: 'Roller', text: 'intro' },
  { key: 'folk', label: 'Folk', text: 'intro' },
  { key: 'verktoykasse', label: 'Verktøykasse', text: 'intro' },
  { key: 'begreper', label: 'Begreper', text: 'intro' },
  { key: 'veiviser', label: 'Veiviser for arbeidsform', text: 'intro' },
  { key: 'personvernerklaering', label: 'Personvernerklæring', text: { global: 'personvernerklaering' } },
  { key: 'tilgjengelighetserklaering', label: 'Tilgjengelighetserklæring', text: { global: 'tilgjengelighetserklaering' } },
] as const

export type PageKey = (typeof PAGES)[number]['key']

const pageOf = (key: unknown) => PAGES.find((p) => p.key === key)

// The owner saved on the page, so a page keeps an owner who has left: the
// choice is validated on every save. As `storedResponsible` in Tools.
const storedOwner = async (id: number | string | undefined, req: PayloadRequest) => {
  if (!id) return null
  const { docs } = await req.payload.find({
    collection: 'sider',
    where: { id: { equals: id } },
    select: { contentOwner: true },
    depth: 0,
    req,
  })
  return idOf(docs[0]?.contentOwner)
}

// A page's content owner and text (NF-15, ADR-0015). A page has at most one
// entry, found by its key; the migration made one for every page, and a page
// without one shows no owner and no intro. Administrators and
// redaktører choose the owner, who may change the page's text but not pass the
// page on.
export const Pages: CollectionConfig = {
  slug: 'sider',
  dbName: 'pages',
  labels: {
    singular: 'Side',
    plural: 'Sider',
  },
  typescript: {
    interface: 'Page',
  },
  admin: {
    group: collectionGroups.governance,
    useAsTitle: 'title',
    defaultColumns: ['title', 'contentOwner'],
    description: 'Hvem som er innholdsansvarlig for hver side, og innledningen under overskriften.',
    // As in Tools: owners see only their own pages.
    baseFilter: ({ req }) => {
      const own = ownPages(req.user)
      return own === true ? null : own || { id: { in: [] } }
    },
  },
  access: {
    read: ({ req }) => isSignedIn(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => ownPages(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  versions: {
    maxPerDoc: 0,
  },
  defaultSort: 'title',
  fields: [
    {
      name: 'key',
      label: 'Side',
      type: 'select',
      required: true,
      unique: true,
      options: PAGES.map(({ key, label }) => ({ value: key, label })),
      access: { create: adminOnly, update: adminOnly },
      admin: { description: 'Hvilken side på nettstedet oppføringen gjelder.' },
    },
    {
      name: 'title',
      label: 'Navn',
      type: 'text',
      required: true,
      access: { create: adminOnly, update: adminOnly },
    },
    {
      name: 'contentOwner',
      label: 'Innholdsansvarlig',
      type: 'relationship',
      relationTo: 'personer',
      index: true,
      access: {
        create: ({ req }) => canEditSharedContent(req.user),
        update: ({ req }) => canEditSharedContent(req.user),
      },
      filterOptions: async ({ id, req }) => {
        const active: Where = { active: { equals: true } }
        const current = await storedOwner(id, req)
        return current ? { or: [active, { id: { equals: current } }] } : active
      },
      admin: {
        description: 'Personen vises nederst på siden og kan endre sidens tekst. Velges av administratorer og redaktører.',
      },
    },
    {
      // Moved from the global «Sidetekster».
      name: 'intro',
      label: 'Innledning',
      type: 'textarea',
      admin: {
        description: 'Vises under overskriften. Uten innledning vises bare overskriften.',
        condition: (data) => pageOf(data?.key)?.text === 'intro',
      },
    },
  ],
}

/** The global that holds a page's text, if it has one. */
export const globalOfPage = (key: PageKey): string | null => {
  const text = pageOf(key)?.text
  return text && typeof text === 'object' ? text.global : null
}
