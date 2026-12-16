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

/** The level a text's headings start at: one below the heading the text sits under. */
export type HeadingLevel = 2 | 3 | 4 | 5

// Text written in markdown in the admin panel, such as a mandate's fields
// (TO-09), rendered on the server. Raw HTML is off, so nobody can put HTML or
// scripts on a page, and links are limited to the schemes markdown-it allows
// (ADR-0007). Images are off, so a page loads nothing from elsewhere, and so
// are headings made by underlining, which are easy to make by accident.
const md = new MarkdownIt({ html: false, linkify: false, typographer: false }).disable(['lheading', 'image'])

md.core.ruler.push('designsystemet', (state) => {
  const start = state.env.headingLevel as HeadingLevel
  const visit = (tokens: typeof state.tokens) => {
    for (const token of tokens) {
      if (token.type === 'heading_open' || token.type === 'heading_close') {
        // # and ## both give the first level, as the page has the only h1.
        const level = Math.min(start + Math.max(Number(token.tag.slice(1)) - 2, 0), 6)
        token.tag = `h${level}`
        // Under another heading, always the smallest, so it isn't bigger than that one.
        const size = start > 2 || level > 3 ? '2xs' : level === 2 ? 'sm' : 'xs'
        if (token.nesting === 1) token.attrSet('data-size', size)
      }
      const cls = CLASSES[token.type]
      if (cls) token.attrJoin('class', cls)
      if (token.children) visit(token.children)
    }
  }
  visit(state.tokens)
})

/** HTML for markdown text, safe to put on a page with `set:html`. */
export const renderMarkdown = (text: string, { headingLevel = 2 }: { headingLevel?: HeadingLevel } = {}): string =>
  md.render(text, { headingLevel })
