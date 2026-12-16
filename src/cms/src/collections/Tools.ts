import type { CollectionConfig, PayloadRequest, Where } from 'payload'

import { canEditSharedContent, sharedContentAccess } from '../access/isEditor'
import { ownTools } from '../access/toolEditor'
import type { SearchSubtitle } from '../search/subtitle'
import { idOf } from '../utils/ids'
import { validHttpUrl } from '../utils/links'
import { collectionGroups } from './groups'

// The tool types in the toolbox (VK-02). Only the tools use them, so they are
// a fixed list rather than a collection. The value is stored and stays the
// same if the label changes.
export const TOOL_TYPES = [
  { value: 'mal', label: 'Mal' },
  { value: 'metode', label: 'Metode' },
  { value: 'veileder', label: 'Veileder' },
  { value: 'verktoy', label: 'Verktøy' },
] as const

// The person saved as responsible for a tool, to let it keep someone who has
// left: the choice is validated on every save, so the tool couldn't be changed
// otherwise. Not the value in the form, which would let anyone be chosen.
const storedResponsible = async (id: number | string | undefined, req: PayloadRequest) => {
  if (!id) return null
  const { docs } = await req.payload.find({
    collection: 'verktoy',
    where: { id: { equals: id } },
    select: { responsible: true },
    depth: 0,
    req,
  })
  return idOf(docs[0]?.responsible)
}

// The toolbox (VK-01): recommended methods, templates, guides and tools for
// working in teams and projects. Administrators and redaktører maintain it, and
// the person responsible for a tool may change that tool (VK-10). A team's
// teameier and teamleder choose the tools the team uses on the team (VK-06).
export const Tools: CollectionConfig = {
  slug: 'verktoy',
  dbName: 'tools',
  labels: {
    singular: 'Verktøy',
    plural: 'Verktøy',
  },
  typescript: {
    interface: 'Tool',
  },
  admin: {
    group: collectionGroups.tools,
    useAsTitle: 'name',
    defaultColumns: ['name', 'toolType', 'teamTypes', 'responsible'],
    // Only the list in the admin panel, which shows those responsible for a
    // tool their own. In the menu for everyone who uses the panel: Payload
    // refuses the edit page of a hidden collection, and `hidden` can't look up
    // who is responsible for a tool.
    baseFilter: ({ req }) => {
      const own = ownTools(req)
      return own === true ? null : own || { id: { in: [] } }
    },
  },
  custom: {
    searchSubtitle: ((doc) => TOOL_TYPES.find((t) => t.value === doc.toolType)?.label) satisfies SearchSubtitle,
  },
  access: { ...sharedContentAccess, update: ({ req }) => ownTools(req) },
  defaultSort: 'name',
  fields: [
    {
      name: 'name',
      label: 'Navn',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      // VK-02.
      name: 'toolType',
      label: 'Verktøytype',
      type: 'select',
      required: true,
      options: [...TOOL_TYPES],
    },
    {
      // VK-03: one field for the short description and the purpose.
      name: 'description',
      label: 'Beskrivelse',
      type: 'textarea',
      required: true,
      admin: {
        description: 'Hva verktøyet er og hva det brukes til, i noen få setninger.',
      },
    },
    {
      // VK-05. A tool every type of team can use is linked to each of them,
      // as roles are (RO-03); one linked to none suits none.
      name: 'teamTypes',
      label: 'Teamtyper',
      type: 'relationship',
      relationTo: 'teamtyper',
      hasMany: true,
      admin: {
        description: 'Teamtypene verktøyet passer for. Velg alle hvis det passer for alle team.',
      },
    },
    {
      // VK-09. Gives the person the right to change the tool (VK-10) and
      // access to the admin panel, so they can't pass it on themselves.
      name: 'responsible',
      label: 'Ansvarlig',
      type: 'relationship',
      relationTo: 'personer',
      index: true,
      access: {
        create: ({ req }) => canEditSharedContent(req.user),
        update: ({ req }) => canEditSharedContent(req.user),
      },
      filterOptions: async ({ id, req }) => {
        const active: Where = { active: { equals: true } }
        const current = await storedResponsible(id, req)
        return current ? { or: [active, { id: { equals: current } }] } : active
      },
      admin: {
        description: 'Personen vises på verktøyets side og kan endre verktøyet. Velges av administratorer og redaktører.',
      },
    },
    {
      // VK-08.
      name: 'toolUrl',
      label: 'Lenke til verktøyet',
      type: 'text',
      validate: validHttpUrl,
      admin: {
        description: 'Bare for verktøy Digdir har lisens på, som Figma.',
      },
    },
    {
      // VK-07.
      name: 'resources',
      label: 'Ressurser',
      labels: { singular: 'Ressurs', plural: 'Ressurser' },
      type: 'array',
      admin: {
        description: 'Lenker til veiledning, maler og anbefalinger om bruk.',
      },
      fields: [
        {
          name: 'label',
          label: 'Tekst',
          type: 'text',
          required: true,
        },
        {
          name: 'url',
          label: 'Lenke',
          type: 'text',
          required: true,
          validate: validHttpUrl,
        },
      ],
    },
    {
      // The teams that use the tool, for the admin panel.
      name: 'teams',
      label: 'Team som bruker verktøyet',
      type: 'join',
      collection: 'team',
      on: 'tools',
      defaultLimit: 0,
      admin: {
        defaultColumns: ['name', 'teamType'],
      },
    },
  ],
}
