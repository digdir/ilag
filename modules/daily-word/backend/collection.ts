import { CATALOG_KINDS, type CatalogKind, type CoreContract } from '@ilag/contract'
import type { Access, CollectionConfig, PayloadRequest } from 'payload'

import { isWordShape, normalize } from '../lib/score'

// The words of «Dagens ord», the module's only table (ADR-0012, point 5).
// Each word comes from a named thing in the core, which it refers to by kind
// and ID with no relationship field (point 2). Redaktører and administrators
// maintain the words. Nobody else reads them through the API, since that
// would give the answer away; the game's endpoints read them as the player
// under the context below, which a request from outside can't set.

export const slug = 'dagens-ord'

/** Set on `req.context` by the game's own endpoints, never by a request from outside. */
export const PLAY_CONTEXT = 'dailyWordPlay'

type Contract = (req: PayloadRequest) => CoreContract

const kindLabels: Record<CatalogKind, string> = {
  concept: 'Begrep',
  tool: 'Verktøy',
  team: 'Team',
  unit: 'Enhet',
  role: 'Rolle',
  'team-type': 'Teamtype',
}

const closed: Access = () => false

export const dailyWords = (enabled: boolean, contract: Contract): CollectionConfig => {
  const editor: Access = async ({ req }) => (await contract(req).visitor()).editor
  const editorOrPlay: Access = async ({ req }) => {
    const visitor = await contract(req).visitor()
    return visitor.editor || (visitor.signedIn && req.context?.[PLAY_CONTEXT] === true)
  }
  return {
    slug,
    dbName: 'daily_words',
    labels: { singular: 'Ord', plural: 'Dagens ord' },
    typescript: { interface: 'DailyWord' },
    admin: {
      group: 'Moduler',
      useAsTitle: 'word',
      defaultColumns: ['word', 'sourceKind', 'approved', 'playedOn'],
      description:
        'Ordene i «Dagens ord» på forsiden. Hvert ord er en del av navnet på noe i ilag, som vises når spillet er over.',
      // As for the weather module, the admin panel's client-side user can't
      // ask the contract, so this reads the core's roles directly.
      hidden: enabled
        ? ({ user }) => {
            const roles = (user?.roles as string[] | undefined) ?? []
            return !roles.includes('admin') && !roles.includes('editor')
          }
        : true,
    },
    access: enabled
      ? { read: editorOrPlay, create: editor, update: editorOrPlay, delete: editor }
      : { read: closed, create: closed, update: closed, delete: closed },
    hooks: {
      beforeValidate: [
        ({ data }) => {
          if (typeof data?.word === 'string') data.word = normalize(data.word)
          return data
        },
      ],
    },
    fields: [
      {
        name: 'word',
        label: 'Ord',
        type: 'text',
        required: true,
        unique: true,
        admin: { description: 'Fem til åtte bokstaver, uten mellomrom eller bindestrek. For eksempel ARKIV.' },
        validate: (value: string | null | undefined) =>
          value && isWordShape(normalize(value)) ? true : 'Ordet må ha fem til åtte bokstaver fra A til Å.',
      },
      {
        name: 'sourceKind',
        label: 'Hentet fra',
        type: 'select',
        required: true,
        options: CATALOG_KINDS.map((kind) => ({ value: kind, label: kindLabels[kind] })),
      },
      {
        name: 'sourceId',
        label: 'ID i ilag',
        type: 'text',
        required: true,
        admin: { description: 'ID-en til begrepet, verktøyet, teamet eller enheten, som i adressen til siden.' },
        // The thing must exist in the core, asked through the contract as the user who saves.
        validate: async (value: string | null | undefined, { req, siblingData }: { req: PayloadRequest; siblingData: Record<string, unknown> }) => {
          if (!value) return 'Fyll inn ID-en.'
          const kind = siblingData?.sourceKind as CatalogKind | undefined
          if (!kind) return true
          return (await contract(req).catalogItem(kind, value)) ? true : `Fant ikke noe med ID ${value} under ${kindLabels[kind].toLowerCase()}.`
        },
      },
      {
        name: 'approved',
        label: 'Godkjent',
        type: 'checkbox',
        defaultValue: false,
        admin: { description: 'Bare godkjente ord blir dagens ord.' },
      },
      {
        name: 'playedOn',
        label: 'Sist brukt',
        type: 'text',
        admin: { readOnly: true, description: 'Dagen ordet sist var dagens ord, satt av spillet.' },
      },
    ],
  }
}
