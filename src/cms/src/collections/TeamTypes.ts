import { APIError, type CollectionBeforeDeleteHook, type CollectionConfig } from 'payload'

import { sharedContentAccess } from '../access/isEditor'
import { hiddenUnlessSharedContentEditor } from '../access/adminMenu'
import { collectionGroups } from './groups'

// Every team has a team type, so one in use can't be deleted. Teams in the
// trash count too, since they can be restored. The database refuses it as
// well, but doesn't say why.
const keepWhenInUse: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const { totalDocs } = await req.payload.count({
    collection: 'team',
    where: { teamType: { equals: id } },
    trash: true,
    req,
  })
  if (totalDocs) {
    throw new APIError(`Teamtypen er i bruk av ${totalDocs} team, medregnet team i papirkurven, og kan ikke slettes.`, 409)
  }
}

// The team types in Digdir (TK-01), such as produktteam or fagnettverk, with
// what characterises each. Every team has one (TO-02). Administrators
// and redaktører maintain them.
export const TeamTypes: CollectionConfig = {
  slug: 'teamtyper',
  dbName: 'team_types',
  labels: {
    singular: 'Teamtype',
    plural: 'Teamtyper',
  },
  typescript: {
    interface: 'TeamType',
  },
  admin: {
    group: collectionGroups.team,
    // In the admin panel's menu for administrators and redaktører.
    hidden: hiddenUnlessSharedContentEditor,
    useAsTitle: 'name',
    defaultColumns: ['name'],
  },
  access: sharedContentAccess,
  hooks: {
    beforeDelete: [keepWhenInUse],
  },
  defaultSort: 'name',
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      // What must be in place for a team of this type (TK-04): mandate, team
      // contract and so on. Shown where the team type wizard ends.
      name: 'requirements',
      label: 'Dette må på plass',
      type: 'textarea',
      admin: { description: 'Vist som en punktliste. Ett punkt per linje.', rows: 5 },
    },
    {
      // The roles relevant for this type (RO-03), set on each role.
      name: 'roles',
      type: 'join',
      collection: 'roller',
      on: 'teamTypes',
      defaultLimit: 0,
    },
  ],
}
