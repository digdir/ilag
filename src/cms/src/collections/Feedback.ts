import type { Access, CollectionBeforeChangeHook, CollectionConfig, TextFieldSingleValidation, Where } from 'payload'
import { select, text } from 'payload/shared'

import { adminOnly } from '../access/fields'
import { canEditSharedContent, isEditor } from '../access/isEditor'
import { isAdmin } from '../access/isAdmin'
import { isSignedIn } from '../access/isSignedIn'
import { editableTeamIds } from '../access/teamEditor'
import { unitIdsLedBy } from '../access/unitLeader'
import { createFromRequestEndpoint } from '../feedback/createFromRequest'
import { validHttpUrl } from '../utils/links'
import { USER_GROUPS } from './Teams'
import { TOOL_TYPES } from './Tools'
import type { Feedback as FeedbackDoc } from '../payload-types'

export const FEEDBACK_CATEGORIES = [
  // Everything from the ordinary form (TB-01), with what it is about in `subject`.
  { value: 'annet', label: 'Generelt' },
  // Only from the icon by the visitor's own name on a team's page (TB-06).
  { value: 'medlemskap', label: 'Medlemskap' },
  // Only from the button on Teamoversikt (TB-07), with the team in `newTeam`.
  { value: 'nytt-team', label: 'Nytt team' },
  // Only from the button in Verktøykassen (TB-08), with the tool in `newTool`.
  { value: 'nytt-verktoy', label: 'Nytt verktøy' },
] as const

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]['value']

// TB-03. Ny and under arbeid are open; the admin overview counts those.
export const FEEDBACK_STATUSES = [
  { value: 'ny', label: 'Ny' },
  { value: 'under-arbeid', label: 'Under arbeid' },
  { value: 'rettet', label: 'Rettet' },
  { value: 'avvist', label: 'Avvist' },
] as const

const GENERAL = 'annet'
const NEW_TEAM = 'nytt-team'
const NEW_TOOL = 'nytt-verktoy'

// Reports of something to create in ilag, by category, with the group that
// describes it.
const NEW_CONTENT = { [NEW_TEAM]: 'newTeam', [NEW_TOOL]: 'newTool' } as const

// The owner of the content (TB-02): teameier and teamleder for a team,
// enhetsleder for a unit, administrators for everything else, and redaktører
// too for a new tool (TB-08), since they maintain the toolbox.
const ownedByUser: Access = async ({ req }) => {
  if (isAdmin(req.user)) return true
  if (!isSignedIn(req.user)) return false
  const [teams, units] = await Promise.all([editableTeamIds(req), unitIdsLedBy(req)])
  const or: Where[] = []
  if (isEditor(req.user)) or.push({ category: { equals: NEW_TOOL } })
  if (teams.length) or.push({ team: { in: teams } })
  if (units.length) or.push({ unit: { in: units } })
  return or.length ? { or } : false
}

// Owners, and the reporter of feedback that isn't anonymous.
const ownedOrReported: Access = async (args) => {
  const owned = await ownedByUser(args)
  if (owned === true || !isSignedIn(args.req.user)) return owned
  const mine: Where = { reporter: { equals: args.req.user!.id } }
  return owned ? { or: [owned as Where, mine] } : mine
}

// Whoever sends it can't choose the reporter or the status. The reporter is
// stored only when they may be contacted (TB-05), which whoever reports a new
// team or tool always may (TB-07, TB-08). Something new is never about a team
// or unit in ilag, so it goes to the administrators (TB-02), and keeps only the
// group for its own category.
const setReporterAndStatus: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (operation !== 'create') return data
  const group = NEW_CONTENT[data.category as keyof typeof NEW_CONTENT]
  const contactMe = Boolean(group) || Boolean(data.contactMe)
  return {
    ...data,
    newTeam: undefined,
    newTool: undefined,
    ...(group && { [group]: data[group], team: null, unit: null }),
    contactMe,
    reporter: contactMe ? req.user?.id : null,
    status: 'ny',
  }
}

// Errors and gaps reported from a page in the frontend (TB-01). Read by the
// owner of the content, administrators and a reporter who left their name
// (TB-02), never in an overview for everyone (TB-04 is removed).
export const Feedback: CollectionConfig = {
  slug: 'tilbakemeldinger',
  dbName: 'feedback',
  labels: {
    singular: 'Tilbakemelding',
    plural: 'Tilbakemeldinger',
  },
  typescript: {
    interface: 'Feedback',
  },
  admin: {
    // Has its own links in the navigation and cards on the dashboard, one per
    // category (components/feedback/FeedbackNav.tsx, FeedbackWidget.tsx).
    group: false,
    useAsTitle: 'text',
    defaultColumns: ['text', 'subject', 'category', 'status', 'team', 'unit', 'createdAt'],
    // Opens on a card per category, which leads to that category's list.
    components: {
      beforeListTable: ['/components/feedback/FeedbackCategoryBar#FeedbackCategoryBar'],
      views: { list: { Component: '/components/feedback/FeedbackList#FeedbackList' } },
    },
  },
  access: {
    read: ownedOrReported,
    create: ({ req }) => isSignedIn(req.user),
    update: ownedByUser,
    delete: ({ req }) => isAdmin(req.user),
  },
  hooks: {
    beforeChange: [setReporterAndStatus],
  },
  endpoints: [createFromRequestEndpoint],
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'category',
      label: 'Kategori',
      type: 'select',
      required: true,
      defaultValue: GENERAL,
      options: [...FEEDBACK_CATEGORIES],
      access: { update: adminOnly },
    },
    {
      // In the reporter's own words. Required when it is sent, not after:
      // feedback sent before the field existed can still be given a status.
      name: 'subject',
      label: 'Hva tilbakemeldingen gjelder',
      type: 'text',
      maxLength: 200,
      access: { update: adminOnly },
      admin: { condition: (data) => data?.category === GENERAL },
      validate: (value: string | null | undefined, options: Parameters<TextFieldSingleValidation>[1]) =>
        text(value, {
          ...options,
          required: options.operation === 'create' && (options.data as Partial<FeedbackDoc>)?.category === GENERAL,
        }),
    },
    {
      name: 'text',
      label: 'Beskrivelse',
      type: 'textarea',
      required: true,
      maxLength: 5000,
      access: { update: adminOnly },
    },
    {
      // The team to create, reported from Teamoversikt (TB-07). An
      // administrator corrects it and creates the team from it.
      name: 'newTeam',
      label: 'Nytt team',
      type: 'group',
      access: { update: adminOnly },
      admin: { condition: (data) => data?.category === NEW_TEAM },
      fields: [
        {
          name: 'name',
          label: 'Navn på teamet',
          type: 'text',
          required: true,
          maxLength: 200,
        },
        {
          name: 'owner',
          label: 'Teameier',
          type: 'relationship',
          relationTo: 'personer',
          required: true,
        },
        {
          name: 'lead',
          label: 'Teamleder',
          type: 'relationship',
          relationTo: 'personer',
        },
        {
          name: 'members',
          label: 'Teammedlemmer',
          type: 'relationship',
          relationTo: 'personer',
          hasMany: true,
        },
        {
          name: 'teamType',
          label: 'Teamtype',
          type: 'relationship',
          relationTo: 'teamtyper',
        },
        {
          // Required when it is sent (TO-14), not after: reports sent before
          // the field existed can still be given a status.
          name: 'userGroups',
          label: 'Brukergrupper',
          type: 'select',
          options: [...USER_GROUPS],
          hasMany: true,
          validate: (value, options) => select(value, { ...options, required: options.operation === 'create' }),
        },
        {
          name: 'description',
          label: 'Kort beskrivelse',
          type: 'textarea',
          maxLength: 5000,
        },
      ],
    },
    {
      // The tool to add to the toolbox, reported from Verktøykassen (TB-08).
      // An administrator or redaktør corrects it and creates the tool from it.
      name: 'newTool',
      label: 'Nytt verktøy',
      type: 'group',
      access: { update: ({ req }) => canEditSharedContent(req.user) },
      admin: { condition: (data) => data?.category === NEW_TOOL },
      fields: [
        {
          name: 'name',
          label: 'Navn på verktøyet',
          type: 'text',
          required: true,
          maxLength: 200,
        },
        {
          name: 'toolType',
          label: 'Verktøytype',
          type: 'select',
          options: [...TOOL_TYPES],
        },
        {
          name: 'description',
          label: 'Kort beskrivelse',
          type: 'textarea',
          maxLength: 5000,
        },
        {
          name: 'responsible',
          label: 'Foreslått ansvarlig',
          type: 'relationship',
          relationTo: 'personer',
        },
        {
          name: 'linkLabel',
          label: 'Tekst på lenken',
          type: 'text',
          maxLength: 200,
          admin: { description: 'Lenken får verktøyets navn hvis teksten er tom.' },
        },
        {
          name: 'url',
          label: 'Lenke',
          type: 'text',
          maxLength: 2000,
          validate: (value: string | null | undefined, options: Parameters<typeof validHttpUrl>[1]) =>
            !value && (options.siblingData as { linkLabel?: string | null }).linkLabel
              ? 'Legg inn lenken som teksten hører til.'
              : validHttpUrl(value, options),
        },
      ],
    },
    {
      // Creates the team or tool from the saved report (TB-07, TB-08).
      name: 'createFromRequest',
      type: 'ui',
      admin: {
        position: 'sidebar',
        condition: (data) => data?.category === NEW_TEAM || data?.category === NEW_TOOL,
        components: { Field: '/components/feedback/CreateFromRequest#CreateFromRequest' },
      },
    },
    {
      // TB-03: the owner of the content and administrators set it.
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'ny',
      options: [...FEEDBACK_STATUSES],
      admin: { position: 'sidebar' },
    },
    {
      // The path of the page in the frontend it was reported from.
      name: 'page',
      label: 'Side',
      type: 'text',
      required: true,
      maxLength: 500,
      access: { update: adminOnly },
      admin: { position: 'sidebar' },
    },
    {
      // The team or unit the page is about decides who gets it. Neither means
      // content for all of Digdir, which administrators own.
      name: 'team',
      type: 'relationship',
      relationTo: 'team',
      index: true,
      access: { update: adminOnly },
      admin: { position: 'sidebar' },
    },
    {
      name: 'unit',
      label: 'Enhet',
      type: 'relationship',
      relationTo: 'enheter',
      index: true,
      access: { update: adminOnly },
      admin: { position: 'sidebar' },
    },
    {
      name: 'contactMe',
      label: 'Kan kontaktes',
      type: 'checkbox',
      defaultValue: false,
      access: { update: adminOnly },
      admin: { position: 'sidebar' },
    },
    {
      // Set by setReporterAndStatus, never by whoever sends the feedback.
      name: 'reporter',
      label: 'Meldt inn av',
      type: 'relationship',
      relationTo: 'brukere',
      index: true,
      access: { update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
