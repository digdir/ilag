import type { CoreContract } from '@ilag/contract'
import type { Access, CollectionConfig, PayloadRequest } from 'payload'

// Where each office is, for the weather. The module's own table
// (ADR-0012, point 5): it refers to the office by its code, as text, and
// has no relationship field to the core's offices (point 2). Administrators
// maintain it; everyone signed in reads it.

export const slug = 'vaer-lokasjoner'

type Contract = (req: PayloadRequest) => CoreContract

const closed: Access = () => false

export const weatherLocations = (enabled: boolean, contract: Contract): CollectionConfig => {
  const signedIn: Access = async ({ req }) => (await contract(req).visitor()).signedIn
  const admin: Access = async ({ req }) => (await contract(req).visitor()).admin
  return {
    slug,
    dbName: 'weather_locations',
    labels: { singular: 'Værsted', plural: 'Værsteder' },
    typescript: { interface: 'WeatherLocation' },
    admin: {
      group: 'Moduler',
      useAsTitle: 'locationCode',
      defaultColumns: ['locationCode', 'latitude', 'longitude'],
      description: 'Hvor kontorene ligger, for været på forsiden. Kontoret angis med lokasjonskoden.',
      // While off, the collection isn't in the admin panel at all. While on,
      // only administrators see it in the menu. The admin panel hands
      // `hidden` its client-side user, where the contract can't be asked,
      // so this reads the core's roles directly (see the findings).
      hidden: enabled ? ({ user }) => !(user?.roles as string[] | undefined)?.includes('admin') : true,
    },
    // While off, nobody may do anything, and the table stays as it is.
    access: enabled
      ? { read: signedIn, create: admin, update: admin, delete: admin }
      : { read: closed, create: closed, update: closed, delete: closed },
    fields: [
      {
        name: 'locationCode',
        label: 'Lokasjonskode',
        type: 'text',
        required: true,
        unique: true,
        admin: { description: 'Koden til kontoret i ilag, for eksempel OSLO.' },
        // The office must exist in the core, asked through the contract as
        // the user who saves.
        validate: async (value: string | null | undefined, { req }: { req: PayloadRequest }) => {
          if (!value) return 'Fyll inn lokasjonskoden.'
          return (await contract(req).location(value)) ? true : `Det finnes ingen lokasjon med koden ${value}.`
        },
      },
      { name: 'latitude', label: 'Breddegrad', type: 'number', required: true, min: -90, max: 90 },
      { name: 'longitude', label: 'Lengdegrad', type: 'number', required: true, min: -180, max: 180 },
    ],
  }
}
