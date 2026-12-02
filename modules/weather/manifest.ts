import type { ModuleManifest } from '@ilag/contract'

// The weather module: the weather at each office, on the front page and on
// /vaer. EXPERIMENT to try ADR-0012 out; not a feature in the specification.
export const manifest: ModuleManifest = {
  id: 'weather',
  name: 'Vær',
  contract: 1,
  routes: ['/vaer'],
  panels: {
    front: { heading: 'Været på kontorene', more: { label: 'De neste dagene', href: '/vaer' } },
  },
}
