import type { CollectionConfig, NumberFieldSingleValidation } from 'payload'
import { number } from 'payload/shared'

import { isAdmin } from '../access/isAdmin'
import { hiddenUnlessAdmin } from '../access/adminMenu'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from './groups'

// A coordinate needs the other one too: an office has both or neither.
const bothOrNeither =
  (other: 'latitude' | 'longitude', otherLabel: string): NumberFieldSingleValidation =>
  (value, args) => {
    const otherValue = (args.siblingData as Partial<Record<typeof other, number | null>>)[other]
    if ((value == null) !== (otherValue == null)) return `Fyll inn ${otherLabel} også, eller ingen av dem.`
    return number(value, args)
  }

// Offices. Administrators register them in the admin panel; the source has
// no list of locations. People come from the source with the location's
// code in locationCode, and the people import links them by it. An office
// may have coordinates, for what is shown per office.
export const Locations: CollectionConfig = {
  slug: 'lokasjoner',
  dbName: 'locations',
  trash: true, // With the rules in trash/plugin.ts (ADR-0018).
  labels: {
    singular: 'Lokasjon',
    plural: 'Lokasjoner',
  },
  typescript: {
    interface: 'Location',
  },
  admin: {
    group: collectionGroups.teamAndOrganisation,
    // Only administrators see it in the admin panel's menu.
    hidden: hiddenUnlessAdmin,
    useAsTitle: 'name',
    defaultColumns: ['name', 'code'],
  },
  access: {
    read: ({ req }) => isSignedIn(req.user),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  defaultSort: 'name',
  fields: [
    {
      // The abbreviation, such as «LEI».
      name: 'code',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      // Where the office is, for what is shown per office, such as the weather.
      type: 'row',
      fields: [
        {
          name: 'latitude',
          label: 'Breddegrad',
          type: 'number',
          min: -90,
          max: 90,
          admin: { description: 'For eksempel 59.9127 for Oslo.' },
          validate: bothOrNeither('longitude', 'lengdegrad'),
        },
        {
          name: 'longitude',
          label: 'Lengdegrad',
          type: 'number',
          min: -180,
          max: 180,
          admin: { description: 'For eksempel 10.7461 for Oslo.' },
          validate: bothOrNeither('latitude', 'breddegrad'),
        },
      ],
    },
    {
      name: 'people',
      type: 'join',
      collection: 'personer',
      on: 'location',
    },
  ],
}
