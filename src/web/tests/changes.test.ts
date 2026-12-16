import { describe, expect, it } from 'vitest'

import { newestChanges } from '../src/lib/frontPage'
import { isSiteLink } from '../src/lib/links'
import type { Change } from '../src/types/frontPage'

const change = (id: string): Change => ({ id, date: `${id.slice(0, 10)}T00:00:00.000Z`, title: id })

describe('the changes in ilag (FS-06)', () => {
  it('takes the five newest, newest first', () => {
    const changes = [
      '2026-11-01-a',
      '2026-11-20-b',
      '2026-11-05-c',
      '2026-11-30-d',
      '2026-11-10-e',
      '2026-11-15-f',
    ].map(change)

    expect(newestChanges(changes).map(({ id }) => id)).toEqual([
      '2026-11-30-d',
      '2026-11-20-b',
      '2026-11-15-f',
      '2026-11-10-e',
      '2026-11-05-c',
    ])
  })

  it('orders changes on the same day by file name, whatever order they come in', () => {
    const changes = ['2026-11-30-a', '2026-11-30-c', '2026-11-30-b'].map(change)

    expect(newestChanges(changes).map(({ id }) => id)).toEqual(['2026-11-30-c', '2026-11-30-b', '2026-11-30-a'])
    expect(newestChanges([...changes].reverse())).toEqual(newestChanges(changes))
  })

  it.each(['/verktoy/veiviser', 'https://www.digdir.no/'])('accepts the link %s', (href) => {
    expect(isSiteLink(href)).toBe(true)
  })

  it.each(['javascript:alert(1)', '//evil.example.com', 'www.digdir.no', 'verktoy/veiviser'])(
    'refuses the link %s',
    (href) => {
      expect(isSiteLink(href)).toBe(false)
    },
  )
})
