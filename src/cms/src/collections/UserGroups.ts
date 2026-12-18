import type { CollectionConfig } from 'payload'

import { hiddenUnlessAdmin } from '../access/adminMenu'
import { isAdmin } from '../access/isAdmin'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from './groups'

// The user groups in Digdir's styringsfundament (SF-01), such as innbyggarar
// or næringslivet, in the order the styringsfundament lists them. Teams say
// which they deliver to (TO-14). Administrators maintain them, like the rest
// of the styringsfundament (SF-02).
export const UserGroups: CollectionConfig = {
  slug: 'brukergrupper',
  dbName: 'user_groups',
  labels: {
    singular: 'Brukergruppe',
    plural: 'Brukergrupper',
  },
  typescript: {
    interface: 'UserGroup',
  },
  admin: {
    group: collectionGroups.governance,
    hidden: hiddenUnlessAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name'],
    description: 'Vises i styringsfundamentet under «Våre brukarar», og teamene velger dem. Dra for å endre rekkefølgen.',
  },
  access: {
    read: ({ req }) => isSignedIn(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  orderable: true,
  fields: [
    {
      name: 'name',
      label: 'Navn',
      type: 'text',
      required: true,
      unique: true,
    },
  ],
}
