import { getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'
import { readUnitFile } from '@/imports/units'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import file from '../../scripts/mandates/mandater-0.5.json'
import {
  importMandates,
  matchMandates,
  type ImportUnit,
  type MandateClient,
  type MandateFile,
} from '../../scripts/mandates/importMandates'
import type { Mandate, Unit, User } from '@/payload-types'

// The import of the unit mandates (scripts/import-mandates.ts, ADR-0013):
// matched to the units by name, and saved as drafts shown in ilag.

const mandates = file as MandateFile

// Units as in SAP's file for Digdir 2.0, through the unit import's reading
// of names: a few that match, the shared mandates for utvikling og drift, and
// one whose name differs from the heading, which the file names by its real
// SAP ID.
const ORG = `SapKode;Divisjon;Avdeling;Seksjon;Navn;
1;KOM;;;Divisjon Kommunikasjon;
2;KOM;KAOP;;Seksjon KAOP - Arrangement og produksjon;
3;TDI;;;Divisjon Tilsyn for digital inkludering;
4;TDI;TUD;;Avdeling TUD - Data;
5;SSR;;;Divisjon Samordning, sikkerhet og regelverk;
6;SSR;SEUR;;Avdeling SEUR - EU og regelverk;
10009528;SSR;SAIS;;Avdeling SAIS - Arkitektur, informasjonsforvalt. og standard.;
8;PRT;;;Divisjon Produkt og tjenester;
9;PRT;PBKU;;Avdeling PBKU - Brukeropplevelse, kundeoppfølging og utbredelse;
10;PRT;PBKU;PBRU;Seksjon PBRU - Brukerstøtte;
11;TDU;;;Divisjon Teknologi, data og utforsking;
12;TDU;TUDB;;Avdeling TUDB - Utvikling og drift 1 (BNN);
13;TDU;TUDB;TUDB1;Seksjon TUDB1 - Seksjon1 (BNN);
14;TDU;TUDL;;Avdeling TUDL - Utvikling og drift 2 (LEIK);
15;TDU;TUDL;TUDL3;Seksjon TUDL2 - Seksjon3 (LEIK);
16;TDU;TPOS;;Avdeling TPOS - Plattform og sikkerhet;
17;TDU;TPOS;TPSS;Seksjon TPSS - Sikkerhet;
`

const LEVELS: Record<string, ImportUnit['level']> = { '1': 'department', '2': 'section', '3': 'authority' }

const orgUnits = (): ImportUnit[] => {
  const read = readUnitFile(ORG)
  if ('errors' in read) throw new Error(JSON.stringify(read.errors))
  const byId = new Map(read.units.map((u) => [u.externalUnitId, u]))
  return read.units
    .filter((u) => u.level !== 'directorate')
    .map((u, i) => ({
      id: i + 1,
      externalUnitId: u.externalUnitId,
      name: u.name,
      // The settings make KOM a department and TDI a supervisory authority
      // for their real IDs; here the IDs are made up.
      level: LEVELS[u.externalUnitId] ?? u.level,
      parentName: (u.parentId && byId.get(u.parentId)?.name) || null,
    }))
}

const title = (t: string) => mandates.mandates.find((m) => m.title === t)!

describe('the import of unit mandates', () => {
  describe('matching by name', () => {
    const report = matchMandates(mandates, orgUnits())
    const unitsOf = (t: string) => report.matched.find((m) => m.mandate.title === t)?.units.map((u) => u.name) ?? []

    it('has all 41 mandates from version 0.5, each with the four fields', () => {
      expect(mandates.mandates).toHaveLength(41)
      for (const m of mandates.mandates)
        for (const f of ['problem', 'outcomes', 'expectations', 'collaboration'] as const) expect(m[f].trim()).not.toBe('')
    })

    it('matches a heading to the unit with the same level and name, whatever the case', () => {
      expect(unitsOf('Divisjon samordning, sikkerhet og regelverk')).toEqual(['Samordning, sikkerhet og regelverk'])
      expect(unitsOf('Avdeling EU og regelverk')).toEqual(['EU og regelverk'])
      expect(unitsOf('Seksjon brukerstøtte')).toEqual(['Brukerstøtte'])
      // Kommunikasjon is a department directly under the director, and the tilsyn a level of its own.
      expect(unitsOf('Avdeling kommunikasjon')).toEqual(['Kommunikasjon'])
      expect(unitsOf('Tilsyn for digital inkludering')).toEqual(['Tilsyn for digital inkludering'])
      // A section isn't a department of the same name.
      expect(unitsOf('Seksjon sikkerhet')).toEqual(['Sikkerhet'])
      expect(unitsOf('Avdeling sikkerhet og tillit')).toEqual([])
    })

    it('gives every department for utvikling og drift, and every section under them, its own copy of the shared mandate', () => {
      expect(unitsOf('Avdelinger for utvikling og drift')).toEqual(['Utvikling og drift 1 (BNN)', 'Utvikling og drift 2 (LEIK)'])
      expect(unitsOf('Seksjoner for utvikling og drift')).toEqual(['Seksjon1 (BNN)', 'Seksjon3 (LEIK)'])
    })

    it('reports the mandates without a unit, and the units without a mandate', () => {
      expect(report.unmatched.map((m) => m.title)).toContain('Seksjon økonomi')
      expect(report.withoutMandate.map((u) => u.name)).toEqual(['Arrangement og produksjon'])
      expect(report.conflicts).toEqual([])
    })

    it('takes the units the file names by their SAP ID, where the names differ', () => {
      expect(unitsOf('Avdeling arkitektur, informasjonsforvaltning og standardisering')).toEqual([
        'Arkitektur, informasjonsforvalt. og standard.',
      ])
    })

    it('names by SAP ID exactly the six mandates whose units have other names, and none without one', () => {
      expect(mandates.mandates.filter((m) => m.units).map((m) => [m.title, m.units])).toEqual([
        ['Avdeling arkitektur, informasjonsforvaltning og standardisering', ['10009528']],
        ['Seksjon produkt- og tjenesteoppfølging', ['10003277']],
        ['Seksjon gevinstrealisering og styringsunderlag', ['10014300']],
        ['Avdeling teknologiutforsking og dataforvaltning', ['10015038']],
        ['Avdeling økonomi, innkjøp og arkiv', ['10010526']],
        ['Seksjon innkjøp, drift og arkiv', ['10003803']],
      ])
    })

    it('imports neither of two mandates that match the same unit', () => {
      const twice = { ...mandates, mandates: [...mandates.mandates, { ...title('Avdeling EU og regelverk'), title: 'Avdeling eu og regelverk' }] }
      const result = matchMandates(twice, orgUnits())
      expect(result.conflicts.map((c) => c.unit.name)).toEqual(['EU og regelverk'])
      expect(result.matched.flatMap((m) => m.units).map((u) => u.name)).not.toContain('EU og regelverk')
    })
  })

  describe('saving', () => {
    let payload: Payload
    let admin: User
    let reader: User
    let units: Unit[]
    const prefix = `int-mandate-import-${Date.now()}`
    const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

    // The client the script makes with the REST API, here with the Local API as an administrator.
    const client = (): MandateClient => ({
      async findMandate(unitId) {
        const { docs } = await payload.find({ collection: 'mandater', where: { unit: { equals: unitId } }, depth: 0, ...as(admin) })
        if (!docs[0]) return null
        const { docs: versions } = await payload.findVersions({
          collection: 'mandater',
          where: { parent: { equals: docs[0].id }, latest: { equals: true } },
          depth: 0,
          ...as(admin),
        })
        return { id: docs[0].id, latest: versions[0]?.version ?? {} }
      },
      async createDraft(unitId, data) {
        await payload.create({ collection: 'mandater', data: { unit: unitId, ...data } as Mandate, draft: true, ...as(admin) })
      },
      async saveDraft(mandateId, data) {
        await payload.update({ collection: 'mandater', id: mandateId, data, draft: true, ...as(admin) })
      },
    })

    const latestFor = async (unit: Unit, who: User) => {
      const { docs } = await payload.findVersions({
        collection: 'mandater',
        where: { 'version.unit': { equals: unit.id }, latest: { equals: true }, 'version._status': { equals: 'draft' } },
        depth: 0,
        ...as(who),
      })
      return docs[0]?.version ?? null
    }

    const matches = () =>
      matchMandates(
        mandates,
        units.map((u) => ({ id: u.id, externalUnitId: u.externalUnitId, name: u.name, level: u.level, parentName: null })),
      ).matched

    beforeAll(async () => {
      payload = await getPayload({ config: await config })
      const user = (name: string, roles: 'admin'[] = []) =>
        payload.create({ collection: 'brukere', data: { email: `${prefix}-${name}@example.com`, password: 'test-password', roles } })
      admin = await user('admin', ['admin'])
      reader = await user('reader')
      units = await Promise.all(
        [
          ['EU og regelverk', 'department'],
          ['Brukerstøtte', 'section'],
        ].map(([name, level], i) =>
          payload.create({
            collection: 'enheter',
            data: { externalUnitId: `${prefix}-${i}`, name, level, active: true } as RequiredDataFromCollectionSlug<'enheter'>,
          }),
        ),
      )
    })

    afterAll(async () => {
      await payload.delete({ collection: 'mandater', where: { 'unit.externalUnitId': { like: prefix } } })
      await payload.delete({ collection: 'enheter', where: { externalUnitId: { like: prefix } } })
      await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    })

    it('saves nothing in a dry run', async () => {
      const outcomes = await importMandates(matches(), client(), { dryRun: true })
      expect(outcomes.map((o) => o.action)).toEqual(['created', 'created'])
      expect(await client().findMandate(units[0]!.id)).toBeNull()
    })

    it('saves each mandate as a draft, with the text exactly as in the file, shown to readers but not approved', async () => {
      const outcomes = await importMandates(matches(), client())
      expect(outcomes.map((o) => [o.unit.name, o.action])).toEqual([
        ['EU og regelverk', 'created'],
        ['Brukerstøtte', 'created'],
      ])
      const shown = await latestFor(units[0]!, reader)
      const source = title('Avdeling EU og regelverk')
      expect(shown).toMatchObject({
        problem: source.problem,
        outcomes: source.outcomes,
        expectations: source.expectations,
        collaboration: source.collaboration,
        _status: 'draft',
        publishDraft: true,
      })
      // Nothing approved.
      const { docs } = await payload.find({ collection: 'mandater', where: { unit: { equals: units[0]!.id } }, ...as(reader) })
      expect(docs).toEqual([])
    })

    it('changes nothing when run again', async () => {
      const outcomes = await importMandates(matches(), client())
      expect(outcomes.map((o) => o.action)).toEqual(['unchanged', 'unchanged'])
    })

    it('puts a new draft on top of an approved mandate, which stays as it is', async () => {
      const existing = (await client().findMandate(units[1]!.id))!
      await payload.update({ collection: 'mandater', id: existing.id, data: { _status: 'published', problem: 'Godkjent tekst.' }, ...as(admin) })

      const outcomes = await importMandates(matches(), client())
      expect(outcomes.map((o) => o.action)).toEqual(['unchanged', 'new draft'])
      const approved = await payload.findByID({ collection: 'mandater', id: existing.id, ...as(reader) })
      expect(approved.problem).toBe('Godkjent tekst.')
      expect((await latestFor(units[1]!, reader))?.problem).toBe(title('Seksjon brukerstøtte').problem)
    })

    it('can save the drafts hidden from readers', async () => {
      await importMandates(matches(), client(), { publishDraft: false })
      expect(await latestFor(units[0]!, reader)).toBeNull()
      expect((await latestFor(units[0]!, admin))?.publishDraft).toBe(false)
    })
  })
})
