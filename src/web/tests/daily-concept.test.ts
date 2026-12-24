import { describe, expect, it } from 'vitest'

import { dailyConcept } from '../src/lib/dailyConcept'
import { concepts } from './concepts'

const on = (iso: string) => dailyConcept(concepts, new Date(iso))

describe('FS-04: the concept of the day', () => {
  it('shows every concept once before starting over, also across new year', () => {
    const days = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map((day) => on(`${day}T12:00:00Z`))

    expect(new Set(days.slice(0, 4)).size).toBe(4)
    expect(days[4]).toBe(days[0])
  })

  it('changes at midnight in Norway, not in UTC', () => {
    expect(on('2026-12-24T22:59:00Z')).toBe(on('2026-12-24T12:00:00Z'))
    expect(on('2026-12-24T23:00:00Z')).toBe(on('2026-12-25T12:00:00Z'))
    expect(on('2026-12-24T23:00:00Z')).not.toBe(on('2026-12-24T22:59:00Z'))
  })

  it('is nothing when there are no concepts', () => {
    expect(dailyConcept([])).toBeUndefined()
  })
})
