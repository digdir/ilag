import type { CollectionBeforeDeleteHook, CollectionConfig } from 'payload'

import { hiddenUnlessTeamEditor } from '../access/adminMenu'
import { isAdmin } from '../access/isAdmin'
import { isSignedIn } from '../access/isSignedIn'
import { ownTeams } from '../access/teamEditor'
import { validHttpUrl } from '../utils/links'
import type { SearchSubtitle } from '../search/subtitle'
import { collectionGroups } from './groups'

// A team's memberships and mandate mean nothing without the team, and point
// at it, so they go first. They stay while the team is in the trash, so a
// restored team still has them. Deleting the mandate deletes its history too;
// teams are normally closed (`active`) rather than deleted.
const deleteMembershipsAndMandate: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({
    collection: 'teammedlemskap',
    where: { team: { equals: id } },
    req,
  })
  await req.payload.delete({
    collection: 'mandater',
    where: { team: { equals: id } },
    req,
  })
}

// The user groups in the styringsfundament's «Våre brukarar» (TO-14), in its
// order. The same values as USER_GROUP_LABELS in the frontend (lib/userGroups.ts).
export const USER_GROUPS = [
  { value: 'offentleg-sektor', label: 'Offentleg sektor' },
  { value: 'innbyggarar', label: 'Innbyggarar' },
  { value: 'naeringslivet', label: 'Næringslivet' },
  { value: 'frivillig-sektor', label: 'Frivillig sektor' },
  { value: 'interne', label: 'Interne' },
] as const

// The kinds of link a team can give its own resources (TO-18), in the order
// the dropdown shows them. The same values as LINK_TYPE_LABELS in the frontend
// (lib/teamLinks.ts).
export const LINK_TYPES = [
  { value: 'dokumentasjon', label: 'Dokumentasjon' },
  { value: 'kodelager', label: 'Kodelager' },
  { value: 'verktoy', label: 'Verktøy' },
  { value: 'kommunikasjon', label: 'Kommunikasjon' },
  { value: 'oppgavestyring', label: 'Oppgavestyring' },
] as const

// The team type's name, for the search. The team comes unpopulated.
const teamTypeName: SearchSubtitle = async ({ teamType }, req) => {
  if (teamType == null) return null
  if (typeof teamType === 'object') return teamType.name
  try {
    const type = await req.payload.findByID({ collection: 'teamtyper', id: teamType, depth: 0, req, select: { name: true } })
    return type.name
  } catch {
    // The team type is gone.
    return null
  }
}

// Teams in Digdir (TO-01). Administrators create and delete them. A team's
// teameier and teamleder may change it (TO-08), and see only their own teams
// in the admin panel; everyone signed in still reads all teams.
export const Teams: CollectionConfig = {
  slug: 'team',
  dbName: 'teams',
  trash: true, // With the rules in trash/plugin.ts (ADR-0018).
  labels: {
    singular: 'Team',
    plural: 'Team',
  },
  typescript: {
    interface: 'Team',
  },
  admin: {
    group: collectionGroups.teamAndOrganisation,
    hidden: hiddenUnlessTeamEditor,
    useAsTitle: 'name',
    defaultColumns: ['name', 'teamType', 'userGroups', 'active'],
    // Only the list in the admin panel. Not access control: read is open to
    // everyone signed in.
    baseFilter: async ({ req }) => {
      const own = await ownTeams(req, 'id')
      return own === true ? null : own || { id: { in: [] } }
    },
  },
  access: {
    read: ({ req }) => isSignedIn(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => ownTeams(req, 'id'),
    delete: ({ req }) => isAdmin(req.user),
  },
  hooks: {
    beforeDelete: [deleteMembershipsAndMandate],
  },
  custom: {
    searchSubtitle: teamTypeName,
  },
  defaultSort: 'name',
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      // TO-02.
      name: 'teamType',
      type: 'relationship',
      relationTo: 'teamtyper',
      required: true,
    },
    {
      // TO-14. Every team chooses at least one; a team that delivers
      // internally in Digdir chooses «Interne».
      name: 'userGroups',
      label: 'Brukergrupper',
      type: 'select',
      options: [...USER_GROUPS],
      hasMany: true,
      required: true,
      admin: {
        description: 'Hvem teamet leverer til. Velg «Interne» om teamet leverer internt i Digdir.',
      },
    },
    {
      // False once the team is closed. Kept rather than deleted, so its
      // history survives.
      name: 'active',
      type: 'checkbox',
      required: true,
      defaultValue: true,
    },
    {
      // VK-06, shown on the team's page (TO-07). The teameier and teamleder
      // may change it, like the rest of the team.
      name: 'tools',
      label: 'Verktøy teamet bruker',
      type: 'relationship',
      relationTo: 'verktoy',
      hasMany: true,
    },
    {
      // The members and their roles (TO-03).
      name: 'members',
      type: 'join',
      collection: 'teammedlemskap',
      on: 'team',
      defaultLimit: 0,
      // On the team's own page the team column would repeat its name.
      admin: {
        defaultColumns: ['person', 'roles'],
      },
      // Lets the join fill in each membership's person and roles, and the
      // person's location and units, when the request's depth asks for it; a
      // join stops at the membership by default.
      maxDepth: 3,
    },
    {
      // TO-18. The teameier and teamleder may change them, like the rest of
      // the team.
      name: 'links',
      label: 'Lenker',
      labels: { singular: 'Lenke', plural: 'Lenker' },
      type: 'array',
      admin: {
        description: 'Teamets egne ressurser, som kanal i Slack, kodelager på GitHub eller side i Confluence.',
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
        {
          name: 'type',
          label: 'Type',
          type: 'select',
          options: [...LINK_TYPES],
          admin: {
            description: 'Teamets side samler lenkene etter type. Lenker uten type står under «Andre lenker».',
          },
        },
      ],
    },
    {
      // The team's mandate (TO-04), at most one. Read access on mandates
      // applies: drafts only reach those who may edit them (ADR-0007).
      name: 'mandate',
      type: 'join',
      collection: 'mandater',
      on: 'team',
      defaultLimit: 1,
    },
  ],
}
