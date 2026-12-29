import { isPage } from './preload'

/** Firefox doesn't tell when the visitor stops a page, so nothing is shown longer than this. */
const LONGEST = 10_000

/** The parts used here; TypeScript has no types for the Navigation API yet. */
type NavigateEvent = Event & {
  destination: { url: string; sameDocument: boolean }
  downloadRequest: string | null
  signal: AbortSignal
  /** The link or button behind it, which not every browser tells. */
  sourceElement?: Element | null
}

// Shows at once that a page is on its way, since the browser keeps the old page
// as it is until the new one arrives: the card or row that was clicked stays
// shaded (interaction.css), and a line grows at the top if it takes a moment
// (global.css). The `navigate` event covers links, search hits and forms;
// browsers without it change page as before.
export function showOpening(
  root: HTMLElement = document.documentElement,
  nav = (window as { navigation?: EventTarget }).navigation,
  here: Pick<Location, 'origin'> = location,
) {
  let link: Element | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const clear = () => {
    clearTimeout(timer)
    delete root.dataset.opening
    link?.removeAttribute('data-opening')
    link = null
  }

  nav?.addEventListener('navigate', (event) => {
    clear()
    const { destination, downloadRequest, signal, sourceElement } = event as NavigateEvent
    if (destination.sameDocument || downloadRequest !== null || !isPage(new URL(destination.url), here)) return
    root.dataset.opening = ''
    link = sourceElement?.closest('a') ?? null
    link?.setAttribute('data-opening', '')
    timer = setTimeout(clear, LONGEST)
    // Stopped by the visitor.
    signal.addEventListener('abort', clear)
  })
  // Back to a page the browser kept as it was left.
  window.addEventListener('pageshow', (event) => event.persisted && clear())
}
