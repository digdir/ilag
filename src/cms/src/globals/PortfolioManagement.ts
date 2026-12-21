import type { Field, GlobalConfig } from 'payload'

import { canEditPage } from '../access/pageOwner'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'
import { MARKDOWN_HELP } from '../utils/helptexts'
import { validSiteLink } from '../utils/links'

const pointsField: Field = {
  name: 'points',
  label: 'Punkter',
  type: 'textarea',
  admin: { description: 'Ett punkt per linje.', rows: 5 },
}

// The page about porteføljestyring (PS-01): a text, a model of the levels
// (PS-02) and links, until it is decided what the area will contain (open
// question 5). Administrators and redaktører maintain it, every change is kept
// as a version, and readers see only the published one.
export const PortfolioManagement: GlobalConfig = {
  slug: 'portefoljestyring',
  dbName: 'portfolio_management',
  label: 'Porteføljestyring',
  typescript: {
    interface: 'PortfolioManagement',
  },
  admin: {
    group: collectionGroups.governance,
    hidden: ({ user }) => !canEditPage(user, 'portefolje'),
  },
  access: {
    // Those who edit it may read drafts; everyone else only what is published, also with `?draft=true`.
    read: ({ req }) =>
      canEditPage(req.user, 'portefolje') ? true : isSignedIn(req.user) && { _status: { equals: 'published' } },
    readVersions: ({ req }) => canEditPage(req.user, 'portefolje'),
    update: ({ req }) => canEditPage(req.user, 'portefolje'),
  },
  versions: {
    drafts: true,
    max: 0,
  },
  fields: [
    {
      name: 'text',
      label: 'Tekst',
      type: 'textarea',
      admin: { description: `${MARKDOWN_HELP} Start en linje med ## for en overskrift.`, rows: 16 },
    },
    {
      name: 'model',
      label: 'Modell',
      type: 'group',
      admin: {
        description:
          'Figuren under teksten: nivåene i porteføljestyringen, hvert inne i nivået over, og støtten på tvers av dem. Uten nivåer vises ingen figur.',
      },
      fields: [
        {
          name: 'levels',
          label: 'Nivåer',
          type: 'array',
          labels: { singular: 'Nivå', plural: 'Nivåer' },
          admin: { description: 'Øverste nivå først.', initCollapsed: true },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'level', label: 'Nivå', type: 'text', admin: { placeholder: 'Strategisk nivå' } },
                {
                  name: 'prioritizes',
                  label: 'Prioriterer',
                  type: 'text',
                  admin: { placeholder: 'retning', description: 'Vises som «prioriterer retning».' },
                },
              ],
            },
            { name: 'title', label: 'Hvem', type: 'text', required: true, admin: { placeholder: 'Porteføljestyret' } },
            pointsField,
          ],
        },
        {
          name: 'support',
          label: 'Støtte på tvers',
          type: 'group',
          admin: { description: 'Vises under nivåene. Uten navn vises den ikke.' },
          fields: [
            {
              name: 'label',
              label: 'Ingress',
              type: 'text',
              admin: { placeholder: 'Støtte på tvers av alle nivåer' },
            },
            { name: 'title', label: 'Hvem', type: 'text', admin: { placeholder: 'Porteføljekontoret' } },
            pointsField,
          ],
        },
      ],
    },
    {
      name: 'links',
      label: 'Lenker',
      type: 'array',
      labels: { singular: 'Lenke', plural: 'Lenker' },
      admin: { description: 'Vises i en liste under teksten.' },
      fields: [
        { name: 'label', label: 'Tekst', type: 'text', required: true },
        {
          name: 'href',
          label: 'Lenke',
          type: 'text',
          required: true,
          validate: validSiteLink,
          admin: { description: 'En side i ilag, som «/verktoy/veiviser», eller en lenke som starter med https://.' },
        },
        {
          name: 'description',
          label: 'Beskrivelse',
          type: 'textarea',
          admin: { description: 'Kort om hva leseren finner der. Vises under lenken.' },
        },
      ],
    },
  ],
}
