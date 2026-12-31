import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { nb } from '@payloadcms/translations/languages/nb'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { People } from './collections/People'
import { Locations } from './collections/Locations'
import { Units } from './collections/Units'
import { Roles } from './collections/Roles'
import { Principles } from './collections/Principles'
import { Teams } from './collections/Teams'
import { TeamTypes } from './collections/TeamTypes'
import { TeamTypeWizard } from './collections/TeamTypeWizard'
import { TeamMemberships } from './collections/TeamMemberships'
import { Mandates } from './collections/Mandates'
import { Tools } from './collections/Tools'
import { Concepts } from './collections/Concepts'
import { ImportRuns } from './collections/ImportRuns'
import { Feedback } from './collections/Feedback'
import { Pages } from './collections/Pages'
import { GovernanceFoundation } from './globals/GovernanceFoundation'
import { FocusAreas } from './globals/FocusAreas'
import { FrontPage } from './globals/FrontPage'
import { PortfolioManagement } from './globals/PortfolioManagement'
import { AccessibilityStatement, PrivacyStatement } from './globals/Statements'
import { isAdmin } from './access/isAdmin'
import { isEditor } from './access/isEditor'
import { isHr } from './access/isHr'
import { importTasks } from './imports/tasks'
import { trashRules } from './trash/plugin'
import { purgeTrash } from './trash/purge'
import { health } from './endpoints/health'
import { testDataEnabled, testDataEndpoints } from './seed/endpoints'
import { search } from './search'
import { serverURL, webURL } from './urls'
import { poolConfig } from './utils/database'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  serverURL,
  cors: [webURL],
  csrf: [webURL],
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      afterLogin: ['/components/ProviderLoginButtons#ProviderLoginButtons'],
      // The search is the first on screen, but Payload shows the last one here first.
      actions: ['/components/GoToWebsite#GoToWebsite', '/components/MenuSearch#MenuSearch'],
      beforeNavLinks: ['/components/feedback/FeedbackNav#FeedbackNav'],
      // The Testdata page, only in a test environment and for administrators.
      afterNavLinks: ['/components/TestData#TestDataNav'],
      views: {
        testData: { Component: '/components/TestData#TestDataView', path: '/testdata' },
      },
    },
    // Teameiere and teamledere see only their own teams on the dashboard
    // (TO-08, RO-06), those responsible for tools their own tools (VK-10), and
    // unit leaders their units' mandates (LO-03); administrators, redaktører and
    // HR see Payload's cards for the collections they may use. Feedback comes
    // first, for those who have any.
    // Each user can change their own layout, which Payload then keeps.
    dashboard: {
      widgets: [
        {
          slug: 'feedback',
          Component: '/components/feedback/FeedbackWidget#FeedbackWidget',
          label: 'Tilbakemeldinger',
          minWidth: 'full',
        },
        {
          slug: 'my-teams',
          Component: '/components/MyTeams#MyTeams',
          label: { nb: 'Dine team', en: 'Your teams' },
          minWidth: 'full',
        },
        {
          slug: 'my-tools',
          Component: '/components/MyTools#MyTools',
          label: { nb: 'Dine verktøy', en: 'Your tools' },
          minWidth: 'full',
        },
        {
          slug: 'my-units',
          Component: '/components/MyUnits#MyUnits',
          label: { nb: 'Dine enheter', en: 'Your units' },
          minWidth: 'full',
        },
        // A card for the Testdata page, only in a test environment and for
        // administrators.
        {
          slug: 'test-data',
          Component: '/components/TestData#TestData',
          label: { nb: 'Testdata', en: 'Test data' },
          minWidth: 'full',
        },
      ],
      // Redaktører and HR get the cards for the collections they maintain, and
      // their teams and units if they also edit some; the widgets show nothing when they
      // don't.
      defaultLayout: ({ req }) => {
        if (isAdmin(req.user))
          return [
            { widgetSlug: 'feedback', width: 'full' },
            { widgetSlug: 'collections', width: 'full' },
            ...(testDataEnabled() ? [{ widgetSlug: 'test-data', width: 'full' } as const] : []),
          ]
        if (isEditor(req.user) || isHr(req.user))
          return [
            { widgetSlug: 'feedback', width: 'full' },
            { widgetSlug: 'my-teams', width: 'full' },
            { widgetSlug: 'my-units', width: 'full' },
            { widgetSlug: 'collections', width: 'full' },
          ]
        return [
          { widgetSlug: 'feedback', width: 'full' },
          { widgetSlug: 'my-teams', width: 'full' },
          { widgetSlug: 'my-units', width: 'full' },
          { widgetSlug: 'my-tools', width: 'full' },
        ]
      },
    },
    meta: {
      titleSuffix: ' – ilag',
    },
  },
  // The admin panel uses the language a user picked under Account. Otherwise
  // it takes the first language in the browser's Accept-Language that Payload
  // has translations for, and falls back to Norwegian if that isn't nb or en.
  i18n: {
    supportedLanguages: { nb, en },
    fallbackLanguage: 'nb',
  },
  // In the order of their groups in the admin panel's navigation (collections/groups.ts).
  collections: [
    Pages,
    Principles,
    TeamTypes,
    Roles,
    Tools,
    Concepts,
    TeamTypeWizard,
    Teams,
    TeamMemberships,
    Mandates,
    Units,
    People,
    Locations,
    Users,
    Media,
    ImportRuns,
    Feedback,
  ],
  globals: [
    FrontPage,
    GovernanceFoundation,
    PortfolioManagement,
    FocusAreas,
    PrivacyStatement,
    AccessibilityStatement,
  ],
  // The imports from the authoritative source (ADR-0003) and the purge of the
  // trash (ADR-0018). Only administrators
  // may queue, run or cancel jobs through the API; the import endpoints queue
  // them through the Local API.
  jobs: {
    tasks: [...importTasks, purgeTrash],
    enableConcurrencyControl: true,
    access: {
      queue: ({ req }) => isAdmin(req.user),
      run: ({ req }) => isAdmin(req.user),
      cancel: ({ req }) => isAdmin(req.user),
    },
    autoRun: [{ cron: '*/10 * * * * *', queue: 'imports' }],
    // The tests run jobs themselves, when they need them.
    shouldAutoRun: () => process.env.NODE_ENV !== 'test',
  },
  endpoints: [health, ...testDataEndpoints],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: poolConfig(),
    schemaName: process.env.DB_NAME,
    prodMigrations: migrations,
  }),
  sharp,
  plugins: [search, trashRules],
})
