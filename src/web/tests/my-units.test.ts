import { describe, expect, it } from 'vitest'

import { toMyUnits } from '../src/lib/cms/units'

type Level = 'directorate' | 'division' | 'department' | 'section'
const unit = (id: number, name: string, level: Level, active = true) => ({ id, name, level, active })

const division = unit(2, 'Fellesløsninger', 'division')
const department = unit(3, 'Skjema', 'department')
const section = unit(4, 'Skjemautvikling', 'section')

const names = (units: { name: string }[]) => units.map((u) => u.name)

describe('toMyUnits (FS-08)', () => {
  it('shows the units the visitor belongs to and leads, from the top level down', () => {
    const units = toMyUnits([section], [division])

    expect(names(units)).toEqual(['Fellesløsninger', 'Skjemautvikling'])
    expect(units.map((u) => u.leads)).toEqual([true, false])
  })

  it('shows a unit the visitor both belongs to and leads once, marked as led', () => {
    expect(toMyUnits([department], [department])).toEqual([{ id: 3, name: 'Skjema', level: 'department', leads: true }])
  })

  it('puts units on the same level in name order', () => {
    expect(names(toMyUnits([department, unit(5, 'Analyse', 'department')], []))).toEqual(['Analyse', 'Skjema'])
  })

  it('leaves out inactive units and units given only as an ID', () => {
    expect(names(toMyUnits([unit(6, 'Nedlagt', 'section', false), 7, department], []))).toEqual(['Skjema'])
  })
})
