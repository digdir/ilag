import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { getPayload, type Payload } from 'payload'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import config from '@/payload.config'
import { USER_GROUPS } from '@/collections/Teams'
import { exportContent, importContent, pack, PRODUCTION, unpack, type ContentFile } from '../../scripts/copy-content/copyContent'

// The one-time copy of tt02's content to production (scripts/copy-content.ts).
// Copies the test database's content out and back in, with changes in between.

const TT02 = 'https://ilag.tt02.dis.altinn.cloud'
const prefix = `int-copy-${Date.now()}`

let payload: Payload
let db: pg.Client
let mediaDir: string
let file: ContentFile
let original: ContentFile
let teamType: number
let ids: { team: number; person: number; roles: unknown; other: number; mandate: number; user: number }
const lines: string[] = []

const options = (server = PRODUCTION) => ({ db, schema: 'public', mediaDir, server, log: (l: string) => void lines.push(l) })
const teamName = async () => (await payload.findByID({ collection: 'team', id: ids.team })).name

const createTeam = (name: string) =>
  payload.create({ collection: 'team', data: { name, teamType, userGroups: [USER_GROUPS[0].value] } as never })

const person = (name: string) =>
  payload.db.create({
    collection: 'personer',
    data: {
      firstName: prefix,
      lastName: name,
      fullName: `${prefix} ${name}`,
      email: `${prefix}-${name}@digdir.example`,
      employeeNumber: `${prefix}-${name}`,
      locationCode: 'X',
      isEmployee: true,
      active: true,
    },
  }) as Promise<{ id: number }>

describe('Copying content between environments', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    db = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await db.connect()
    mediaDir = await mkdtemp(path.join(tmpdir(), 'copy-content-'))
    await payload.delete({ collection: 'tilbakemeldinger', where: { id: { exists: true } } })
    original = await exportContent(options(TT02))

    const [a, b] = [await person('a'), await person('b')]
    teamType = (await payload.create({ collection: 'teamtyper', data: { name: prefix } as never })).id
    const team = await createTeam(prefix)
    const mandate = await payload.create({
      collection: 'mandater',
      data: { team: team.id, problem: 'Utkast', _status: 'draft' } as never,
      draft: true,
    })
    const user = await payload.create({
      collection: 'brukere',
      data: { email: `${prefix}@digdir.example`, password: 'test-password', roles: ['editor'], person: a.id },
    })
    ids = { team: team.id, person: a.id, roles: user.roles, other: b.id, mandate: mandate.id, user: user.id }
    file = unpack(pack(await exportContent(options(TT02))))
    file.media = { 'x.txt': Buffer.from('hei').toString('base64') }
  })

  beforeEach(() => {
    lines.length = 0
  })

  afterAll(async () => {
    await payload.delete({ collection: 'tilbakemeldinger', where: { text: { equals: prefix } } })
    await importContent(options(), original, { apply: true })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await db.end()
    await rm(mediaDir, { recursive: true })
  })

  it('takes no users, feedback, import runs or system tables', () => {
    expect(Object.keys(file.tables)).toEqual(expect.arrayContaining(['teams', '_mandates_v', 'front_page', 'people', 'search']))
    expect(Object.keys(file.tables).filter((t) => /^(users|feedback|import_runs|payload_)/.test(t))).toEqual([])
  })

  it('refuses to put content from production anywhere else', async () => {
    const fromProduction = { ...file, source: PRODUCTION }
    await expect(importContent(options(TT02), fromProduction, { apply: true })).rejects.toThrow(/only be put back/)
    await expect(importContent(options('http://localhost:3000'), fromProduction, { apply: true })).rejects.toThrow(/only be put back/)
  })

  it('changes nothing in a trial run, and leaves new IDs free', async () => {
    await payload.update({ collection: 'team', id: ids.team, data: { name: `${prefix} endret` } })
    const extra = await createTeam(`${prefix} ekstra`)
    await importContent(options(), file)
    expect(await teamName()).toBe(`${prefix} endret`)
    const next = await createTeam(`${prefix} neste`)
    expect(next.id).toBeGreaterThan(extra.id)
  })

  it('refuses when the versions differ', async () => {
    const newer = { ...file, migrations: [...file.migrations, 'z_new'] }
    await expect(importContent(options(), newer, { apply: true })).rejects.toThrow(/different versions/)
  })

  it('refuses when there is feedback about the content', async () => {
    const feedback = await payload.create({
      collection: 'tilbakemeldinger',
      data: { category: 'annet', text: prefix, page: '/' } as never,
    })
    await expect(importContent(options(), file, { apply: true })).rejects.toThrow(/Nothing is changed.*1 tilbakemeldinger/)
    await payload.delete({ collection: 'tilbakemeldinger', id: feedback.id })
  })

  it('replaces the content, with drafts, and keeps users linked by employee number', async () => {
    // Here the user's employee number belongs to another ID than in the file.
    await db.query('update people set employee_number = $1 where id = $2', ['tmp', ids.person])
    await db.query('update people set employee_number = $1 where id = $2', [`${prefix}-a`, ids.other])
    await db.query('update users set person_id = $1 where id = $2', [ids.other, ids.user])
    await payload.delete({ collection: 'mandater', id: ids.mandate })

    await importContent(options(), file, { apply: true })

    expect(await teamName()).toBe(prefix)
    expect((await payload.count({ collection: 'team', where: { name: { in: [`${prefix} ekstra`, `${prefix} neste`] } } })).totalDocs).toBe(0)
    const draft = await payload.findByID({ collection: 'mandater', id: ids.mandate, draft: true, depth: 0 })
    expect(draft).toMatchObject({ team: ids.team, problem: 'Utkast', _status: 'draft' })
    const user = await payload.findByID({ collection: 'brukere', id: ids.user, depth: 0 })
    expect(user).toMatchObject({ person: ids.person, roles: ids.roles })
    expect(await readFile(path.join(mediaDir, 'x.txt'), 'utf8')).toBe('hei')

    const after = await exportContent(options(TT02))
    for (const [table, { rows }] of Object.entries(file.tables)) {
      expect(new Set(JSON.parse(after.tables[table].rows).map((r: unknown) => JSON.stringify(r))), table).toEqual(
        new Set(JSON.parse(rows).map((r: unknown) => JSON.stringify(r))),
      )
    }
  })
})
