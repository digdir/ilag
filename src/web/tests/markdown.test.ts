import { describe, expect, it } from 'vitest'

import { renderMarkdown } from '../src/lib/markdown'

// Mandates are written in markdown in the admin panel (TO-09) and rendered on
// the server without raw HTML (ADR-0007).
describe('renderMarkdown', () => {
  it('TO-09: renders emphasis, links and lists with Designsystemet classes', () => {
    const html = renderMarkdown('Det er **viktig**. Se [innsikten](https://example.com).\n\n- en\n- to\n\n1. første')

    expect(html).toContain('<p class="ds-paragraph">Det er <strong>viktig</strong>.')
    expect(html).toContain('<a href="https://example.com" class="ds-link">innsikten</a>')
    expect(html).toContain('<ul class="ds-list">\n<li>en</li>')
    expect(html).toContain('<ol class="ds-list">')
  })

  it('escapes raw HTML, so nobody can put markup or scripts on a page', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\nTekst med <b onclick="x()">fet</b>')

    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<b ')
    expect(html).toContain('&lt;script&gt;')
  })

  it('makes no links of unsafe schemes', () => {
    const html = renderMarkdown('[klikk](javascript:alert(1)) og [data](data:text/html;base64,PHNjcmlwdD4=)')

    expect(html).not.toContain('href="javascript:')
    expect(html).not.toContain('href="data:')
  })

  it('makes headings from h2, as the page has the only h1', () => {
    const html = renderMarkdown('# En\n\n## To\n\n### Tre <b>fet</b>')

    expect(html).toContain('<h2 data-size="sm" class="ds-heading">En</h2>')
    expect(html).toContain('<h2 data-size="sm" class="ds-heading">To</h2>')
    expect(html).toContain('<h3 data-size="xs" class="ds-heading">Tre &lt;b&gt;fet&lt;/b&gt;</h3>')
  })

  it('starts the headings at the level the text sits at, in the smallest size', () => {
    const html = renderMarkdown('## En\n\n### To\n\n###### Seks', { headingLevel: 4 })

    expect(html).toContain('<h4 data-size="2xs" class="ds-heading">En</h4>')
    expect(html).toContain('<h5 data-size="2xs" class="ds-heading">To</h5>')
    expect(html).toContain('<h6 data-size="2xs" class="ds-heading">Seks</h6>')
  })

  it('makes no headings of underlined text, and no images, so a page loads nothing', () => {
    const html = renderMarkdown('Tekst\n---\n\n![bilde](https://example.com/sporing.png)')

    expect(html).not.toMatch(/<h\d/)
    expect(html).not.toContain('<img')
  })
})
