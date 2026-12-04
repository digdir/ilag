import { manifest } from '../manifest'
import CompactPanel from './CompactPanel.astro'

// What the frontend needs from the weather module at run time: its manifest
// and the components for its panels. The pages come in through the Astro
// integration in ./integration.mjs.
export default { manifest, panels: { frontCompact: CompactPanel } }
