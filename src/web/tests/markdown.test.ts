import { describe, expect, it } from 'vitest'

import { renderMarkdown, splitAtFirstHeading } from '../src/lib/markdown'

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

  it('leaves headings and images as text, under the page\'s own headings and loading nothing', () => {
    const html = renderMarkdown('# Overskrift\n\n![bilde](https://example.com/sporing.png)')

    expect(html).not.toMatch(/<h\d/)
    expect(html).not.toContain('<img')
    expect(html).toContain('# Overskrift')
  })

  it('PS-01: makes headings from h2 when the page asks for them, still without raw HTML and images', () => {
    const html = renderMarkdown('# En\n\n## To\n\n### Tre <b>fet</b>\n\n![bilde](https://example.com/sporing.png)', {
      headings: true,
    })

    expect(html).not.toContain('<h1')
    expect(html).toMatch(/<h2[^>]*>En<\/h2>/)
    expect(html).toMatch(/<h2[^>]*>To<\/h2>/)
    expect(html).toMatch(/<h3[^>]*>Tre &lt;b&gt;fet&lt;\/b&gt;<\/h3>/)
    expect(html).not.toContain('<img')
  })
})

describe('splitAtFirstHeading', () => {
  it('splits a text into its introduction and the rest from the first heading', () => {
    expect(splitAtFirstHeading('Innledning.\n\nMer.\n\n## Første\n\nTekst.\n\n## Andre')).toEqual([
      'Innledning.\n\nMer.\n',
      '## Første\n\nTekst.\n\n## Andre',
    ])
  })

  it('takes a text without headings as all introduction', () => {
    expect(splitAtFirstHeading('Bare tekst.\n\n- en liste')).toEqual(['Bare tekst.\n\n- en liste', ''])
  })

  it('has no introduction when the text starts with a heading', () => {
    expect(splitAtFirstHeading('# Start\n\nTekst.')).toEqual(['', '# Start\n\nTekst.'])
  })
})
