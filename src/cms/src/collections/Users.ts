import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionBeforeLoginHook,
  type CollectionConfig,
  type FieldHook,
} from 'payload'

import { mayUseAdminPanel } from '../access/adminPanel'
import { EDITED_CONTENT, editsContentOfUser } from '../access/editsContent'
import { isAdmin } from '../access/isAdmin'
import { hiddenUnlessAdmin } from '../access/adminMenu'
import { isIntegration } from '../access/isIntegration'
import { isSignedIn } from '../access/isSignedIn'
import { pageKeysOfUser } from '../access/pageOwner'
import { oidcEndpoints, providersEndpoint } from '../auth/oidc'
import { providers } from '../auth/providers'
import { collectionGroups } from './groups'
import { PAGES } from './Pages'

// The first user, created on /admin of an empty database, has to be able to
// use the admin panel and make others administrators. Not someone who just
// happens to be the first to log in with a provider, and never the
// integration user.
const makeFirstUserAdmin: CollectionBeforeChangeHook = async ({ context, data, operation, req }) => {
  if (operation === 'create' && !context.createdByLogin && !data.roles?.includes('integration')) {
    const { totalDocs } = await req.payload.count({ collection: 'brukere', req })
    if (totalDocs === 0) data.roles = ['admin']
  }
  return data
}

// The integration user only sends files, with an API key (ADR-0003). It never
// logs in, with a password or otherwise.
const refuseIntegrationLogin: CollectionBeforeLoginHook = ({ user }) => {
  if (isIntegration(user)) throw new APIError('Integrasjonsbrukeren kan ikke logge inn.', 403)
  return user
}

// Whether the user may use the admin panel, on their own user only, so the
// frontend can show the way there with the user it already reads on every
// page (/brukere/me). Worked out on every read, never stored, so it follows
// when someone becomes or stops being teamleder. Not access control: the
// admin panel still asks mayUseAdminPanel.
const canAccessAdminOfSelf: FieldHook = async ({ data, req }) => {
  if (!req.user || req.user.collection !== 'brukere' || data?.id !== req.user.id) return undefined
  return mayUseAdminPanel({ req })
}

// Everyone who can log in. People log in with Entra ID (NF-02), which creates
// their user the first time, or with an email and password set in Payload
// (NF-12), the fallback for when Entra ID doesn't work.
export const Users: CollectionConfig = {
  slug: 'brukere',
  dbName: 'users',
  labels: {
    singular: 'Bruker',
    plural: 'Brukere',
  },
  typescript: {
    interface: 'User',
  },
  admin: {
    group: collectionGroups.system,
    // Only administrators see it in the admin panel's menu.
    hidden: hiddenUnlessAdmin,
    useAsTitle: 'email',
    defaultColumns: ['email', 'firstName', 'lastName', 'roles'],
  },
  auth: {
    // A working day, so people aren't sent through the login again before
    // they leave. Payload's default is two hours.
    tokenExpiration: 8 * 60 * 60,
    // For the integration user that sends files from the authoritative
    // source (ADR-0003). Changing PAYLOAD_SECRET makes the keys unreadable.
    useAPIKey: true,
  },
  access: {
    admin: mayUseAdminPanel,
    read: ({ req }) => isAdmin(req.user) || (isSignedIn(req.user) ? { id: { equals: req.user!.id } } : false),
    create: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
    delete: ({ req }) => isAdmin(req.user),
  },
  hooks: {
    beforeChange: [makeFirstUserAdmin],
    beforeLogin: [refuseIntegrationLogin],
  },
  endpoints: [providersEndpoint(providers), ...providers.flatMap(oidcEndpoints)],
  fields: [
    // Email added by default
    // The names come from the provider on every login.
    {
      name: 'firstName',
      type: 'text',
    },
    {
      name: 'lastName',
      type: 'text',
    },
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      options: [
        { label: 'Administrator', value: 'admin' },
        // Maintains shared content, such as tools, principles and concepts.
        { label: 'Redaktør', value: 'editor' },
        // Maintains what ilag registers about units and people beside the
        // import, such as a unit's leader and a person's photo.
        { label: 'HR', value: 'hr' },
        // May call the import endpoints and nothing else (ADR-0003).
        { label: 'Integrasjon', value: 'integration' },
      ],
      validate: (value: unknown) =>
        Array.isArray(value) && value.includes('integration') && value.length > 1
          ? 'Integrasjonsbrukeren kan ikke ha andre roller.'
          : true,
    },
    {
      // The person the user is, so ilag can find their team memberships and
      // what they may edit (TO-08, RO-06). Set on every Entra ID login from
      // the active person with the same email; administrators can set it by
      // hand, for accounts whose email doesn't match.
      name: 'person',
      type: 'relationship',
      relationTo: 'personer',
      access: {
        create: ({ req }) => isAdmin(req.user),
        update: ({ req }) => isAdmin(req.user),
      },
      admin: {
        position: 'sidebar',
        description: 'Settes ved innlogging fra personen med samme e-post.',
      },
    },
    {
      // Set by canAccessAdminOfSelf; see there.
      name: 'canAccessAdmin',
      type: 'checkbox',
      virtual: true,
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        hidden: true,
      },
      hooks: {
        afterRead: [canAccessAdminOfSelf],
      },
    },
    {
      // Set by pageKeysOfUser; see there (NF-15).
      name: 'pageKeys',
      type: 'select',
      hasMany: true,
      options: PAGES.map(({ key, label }) => ({ value: key, label })),
      virtual: true,
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        hidden: true,
      },
      hooks: {
        afterRead: [pageKeysOfUser],
      },
    },
    {
      // Set by editsContentOfUser; see there (TO-08, VK-10, LO-03).
      name: 'editsContent',
      type: 'select',
      hasMany: true,
      options: [...EDITED_CONTENT],
      virtual: true,
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        hidden: true,
      },
      hooks: {
        afterRead: [editsContentOfUser],
      },
    },
    {
      // How the user logs in besides a password: one entry per provider, with
      // the provider's own ID for the user. Set by the login only.
      name: 'identities',
      type: 'array',
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        readOnly: true,
      },
      fields: [
        {
          name: 'provider',
          type: 'select',
          required: true,
          options: providers.map(({ id, label }) => ({ label, value: id })),
        },
        {
          name: 'subject',
          type: 'text',
          required: true,
          index: true,
        },
      ],
    },
  ],
}
