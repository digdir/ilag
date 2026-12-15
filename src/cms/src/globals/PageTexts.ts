import type { Field, GlobalConfig } from 'payload'

import { canEditSharedContent } from '../access/isEditor'
import { isSignedIn } from '../access/isSignedIn'
import { collectionGroups } from '../collections/groups'

// A group per page, so a page can get more texts later.
const page = (name: string, label: string, intro: string): Field => ({
  name,
  label,
  type: 'group',
  fields: [{ name: 'intro', label: 'Innledning', type: 'textarea', defaultValue: intro }],
})

// The intros under the headings of the pages that list a collection (NF-06).
// Redaktører maintain them, like the collections. Saving publishes, and every
// save is kept as a version. Without drafts, readers get the default values
// until the global is first saved.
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
    page(
      'principles',
      'Prinsipper',
      'Grunnleggende prinsipper vi etterstreber å leve etter i hverdagen – når vi leder og når vi jobber sammen for å levere.',
    ),
    page(
      'teams',
      'Teamoversikt',
      'Alle team og grupperinger i Digdir, hva de leverer og hvorfor de finnes. Team registrerer og vedlikeholder informasjonen selv.',
    ),
    page(
      'units',
      'Linjeorganisasjon',
      'Bestemme hvilke fagmiljøer og ressurser Digdir trenger, og hvordan vi skal utvikle og forvalte dem.',
    ),
    page(
      'roles',
      'Roller',
      'Rollene er beskrevet etter RAMO: rolle, ansvar, myndighet og oppgaver. Når rammene er klare, blir det lettere å samarbeide og enklere å ta gode beslutninger.',
    ),
    page('people', 'Folk', 'Alle ansatte i Digdir, med enhet i linjen og teamene de er med i.'),
    page(
      'tools',
      'Verktøykasse',
      'Anbefalte metoder, maler og verktøy. Noe må du forholde deg til, men i det store handler det om å velge verktøyet som passer formålet.',
    ),
    page(
      'concepts',
      'Begreper',
      'Målet er ikke at alle skal bruke identisk språk, men at vi har et felles referansepunkt for hva vi legger i de viktigste begrepene.',
    ),
    page(
      'wizard',
      'Veiviser for teamtype',
      'Spørsmål som hjelper deg å finne riktig arbeidsform, og riktig teamtype hvis det er et team du trenger. Valget avgjør hvilke prinsipper, roller og verktøy som anbefales videre.',
    ),
  ],
}
