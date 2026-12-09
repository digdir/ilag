import { manifest } from '../manifest'
import FrontPanel from './FrontPanel.astro'

// What the frontend needs from «Dagens ord» at run time: its manifest and the
// component for its card. The guess endpoint comes in through the Astro
// integration in ./integration.mjs.
export default { manifest, panels: { front: FrontPanel } }
