import MarkdownIt from 'markdown-it'

// Designsystemet's classes on what markdown makes, so it looks like the rest
// of the page without styles of its own.
const CLASSES: Record<string, string> = {
  paragraph_open: 'ds-paragraph',
  bullet_list_open: 'ds-list',
  ordered_list_open: 'ds-list',
  link_open: 'ds-link',
  heading_open: 'ds-heading',
}

const HEADING_SIZES: Record<string, string> = { h2: 'sm', h3: 'xs' }

// Text written in markdown in the admin panel, such as a mandate's fields
// (TO-09), rendered on the server. Raw HTML is off, so nobody can put HTML or
// scripts on a page, and links are limited to the schemes markdown-it allows
// (ADR-0007). Headings are off unless the page asks for them, since most
// texts sit under the page's own headings, and images are off, so a page
// loads nothing from elsewhere.
const create = () => {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false }).disable([
    'heading',
    'lheading',
    'image',
  ])
  md.core.ruler.push('designsystemet_classes', (state) => {
    const visit = (tokens: typeof state.tokens) => {
      for (const token of tokens) {
        // The page has the only h1, so # gives the same heading as ##.
        if (token.tag === 'h1') token.tag = 'h2'
        if (token.type === 'heading_open') token.attrSet('data-size', HEADING_SIZES[token.tag] ?? '2xs')
        const cls = CLASSES[token.type]
        if (cls) token.attrJoin('class', cls)
        if (token.children) visit(token.children)
      }
    }
    visit(state.tokens)
  })
  return md
}

const plain = create()
const withHeadings = create().enable('heading')

/**
 * HTML for markdown text, safe to put on a page with `set:html`. `headings`
 * is for a text that is the page's main content, and starts at h2.
 */
export const renderMarkdown = (text: string, { headings = false } = {}): string =>
  (headings ? withHeadings : plain).render(text)

/**
 * The text before its first heading and the rest from that heading, so a page
 * can put something between an introduction and the sections. A text without
 * headings is all introduction.
 */
export const splitAtFirstHeading = (text: string): [intro: string, rest: string] => {
  const heading = withHeadings.parse(text, {}).find((token) => token.type === 'heading_open')
  if (!heading?.map) return [text, '']
  const lines = text.split('\n')
  return [lines.slice(0, heading.map[0]).join('\n'), lines.slice(heading.map[0]).join('\n')]
}
