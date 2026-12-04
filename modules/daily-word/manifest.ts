import type { ModuleManifest } from '@ilag/contract'

// «Dagens ord»: guess a word from ilag each day, in a card on the front page.
// The words are parts of the names of concepts, tools, teams, units, roles and
// team types. EXPERIMENT to try ADR-0012 out; not a feature in the
// specification, though it could take the place of «Dagens begrep» (FS-04).
export const manifest: ModuleManifest = {
  id: 'daily-word',
  name: 'Dagens ord',
  contract: 1,
  // Only the endpoint the card posts guesses to; the game has no page.
  routes: ['/dagens-ord'],
  panels: {
    front: { heading: 'Dagens ord' },
  },
}
