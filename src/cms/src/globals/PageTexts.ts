import type { Field, GlobalConfig } from 'payload'

import { canEditSharedContent } from '../access/isEditor'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'

// A group per page, so a page can get more texts later.
const page = (name: string, label: string): Field => ({
  name,
  label,
  type: 'group',
  fields: [{ name: 'intro', label: 'Innledning', type: 'textarea' }],
})

// The intros under the headings of the pages that list a collection (NF-06).
// Redaktører maintain them, like the collections. Saving publishes, and every
// save is kept as a version. A page without an intro shows only its heading.
export const PageTexts: GlobalConfig = {
  slug: 'sidetekster',
  dbName: 'page_texts',
  label: 'Sidetekster',
  typescript: {
    interface: 'PageTexts',
  },
  admin: {
    group: collectionGroups.governance,
    description: 'Innledningen under overskriften på hver side. Endringer vises på nettsiden når du lagrer.',
    hidden: ({ user }) => !canEditSharedContent(user),
  },
  access: {
    read: ({ req }) => isSignedIn(req.user),
    readVersions: ({ req }) => canEditSharedContent(req.user),
    update: ({ req }) => canEditSharedContent(req.user),
  },
  versions: {
    max: 0,
  },
  // In the order of the website's menu.
  fields: [
    page('principles', 'Prinsipper'),
    page('teams', 'Teamoversikt'),
    page('teamTypes', 'Teamtyper'),
    page('units', 'Linjeorganisasjon'),
    page('roles', 'Roller'),
    page('people', 'Folk'),
    page('tools', 'Verktøykasse'),
    page('concepts', 'Begreper'),
    page('wizard', 'Veiviser for arbeidsform'),
  ],
}
