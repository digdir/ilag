import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

import type { Client } from 'pg'

// Copies all content, with its IDs, versions and drafts, from one ilag
// database to another through a file. See README.md beside this file.

export const PRODUCTION = 'https://ilag.prod.dis.altinn.cloud'

// What each environment keeps for itself. Everything else is content.
const OWN = /^(payload_.+|users(_.+)?|import_runs|feedback(_.+)?)$/

export interface ContentFile {
  /** The CMS the content is from, its NEXT_PUBLIC_SERVER_URL. */
  source: string
  createdAt: string
  migrations: string[]
  /** Each table's rows as the JSON text PostgreSQL made, so no value passes through JavaScript. */
  tables: Record<string, { count: number; rows: string }>
  /** The uploaded files in base64, by filename. */
  media: Record<string, string>
  /** Files the media collection lists that were not on disk. */
  missingMedia: string[]
}

export type Log = (line: string) => void

interface Options {
  db: Client
  schema: string
  mediaDir: string
  /** The CMS's own address. */
  server: string
  log?: Log
}

interface ForeignKey {
  name: string
  from: string
  to: string
  definition: string
}

const id = (name: string) => `"${name.replaceAll('"', '""')}"`

const contentTables = async (db: Client, schema: string): Promise<string[]> => {
  const { rows } = await db.query<{ name: string }>(
    'select tablename as name from pg_tables where schemaname = $1 order by tablename',
    [schema],
  )
  return rows.map((r) => r.name).filter((name) => !OWN.test(name))
}

const migrationsOf = async (db: Client): Promise<string[]> =>
  (await db.query<{ name: string }>('select name from payload_migrations order by name')).rows.map((r) => r.name)

export const pack = (file: ContentFile): Buffer => gzipSync(JSON.stringify(file))
export const unpack = (data: Buffer): ContentFile => JSON.parse(gunzipSync(data).toString('utf8')) as ContentFile

export async function exportContent({ db, schema, mediaDir, server, log = () => {} }: Options): Promise<ContentFile> {
  await db.query('begin isolation level repeatable read read only')
  try {
    await db.query(`set local search_path = ${id(schema)}`)
    const tables: ContentFile['tables'] = {}
    for (const table of await contentTables(db, schema)) {
      const { rows } = await db.query<{ count: number; rows: string }>(
        `select count(*)::int as count, coalesce(json_agg(t), '[]')::text as rows from ${id(table)} t`,
      )
      tables[table] = rows[0]
    }

    const media: ContentFile['media'] = {}
    const missingMedia: string[] = []
    const { rows: files } = await db.query<{ filename: string }>('select filename from media where filename is not null')
    for (const { filename } of files) {
      try {
        media[filename] = (await readFile(path.join(mediaDir, path.basename(filename)))).toString('base64')
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
        missingMedia.push(filename)
      }
    }

    const file = { source: server, createdAt: new Date().toISOString(), migrations: await migrationsOf(db), tables, media, missingMedia }
    summarize(file, log)
    return file
  } finally {
    await db.query('rollback')
  }
}

const summarize = (file: ContentFile, log: Log) => {
  const filled = Object.entries(file.tables).filter(([, { count }]) => count > 0)
  log(`Content from ${file.source}, ${file.createdAt}:`)
  for (const [table, { count }] of filled) log(`  ${table}: ${count}`)
  log(`  uploaded files: ${Object.keys(file.media).length}`)
  if (file.missingMedia.length) log(`WARNING: missing on disk, upload them again: ${file.missingMedia.join(', ')}`)

  // The seed's people have addresses at example.com.
  const testPeople = file.tables.people?.rows.match(/@example\.com"/g)?.length
  if (testPeople) log(`WARNING: ${testPeople} people look like test data (@example.com).`)

  const host = new URL(file.source).host
  // media.url is made again on every read.
  const linking = filled.filter(([table, { rows }]) => table !== 'media' && rows.includes(host)).map(([table]) => table)
  if (linking.length) log(`WARNING: text with links to ${host} in: ${linking.join(', ')}`)
}

/**
 * Replaces all content with the file's, in one transaction. Without `apply`
 * it does the same and rolls back.
 */
export async function importContent(
  { db, schema, mediaDir, server, log = () => {} }: Options,
  file: ContentFile,
  { apply = false } = {},
): Promise<void> {
  // Not decided yet: production's personal data may not go to other environments.
  if (file.source === PRODUCTION && server !== PRODUCTION) {
    throw new Error('Content from production may only be put back into production.')
  }
  summarize(file, log)

  await db.query('begin')
  try {
    await db.query(`set local search_path = ${id(schema)}`)
    await db.query("set local lock_timeout = '30s'")
    // The lock the unit and people imports hold (src/imports/run.ts).
    await db.query("select pg_advisory_xact_lock(hashtext('ilag-imports'))")

    const migrations = await migrationsOf(db)
    const tables = await contentTables(db, schema)
    if (migrations.join() !== file.migrations.join() || tables.join() !== Object.keys(file.tables).sort().join()) {
      throw new Error('The two environments run different versions. Deploy the same commit to both, and export again.')
    }

    const { rows: keys } = await db.query<ForeignKey>(
      `select c.conname as name, f.relname as from, t.relname as to, pg_get_constraintdef(c.oid) as definition
       from pg_constraint c join pg_class f on f.oid = c.conrelid join pg_class t on t.oid = c.confrelid
       where c.contype = 'f' and c.connamespace = $1::regnamespace`,
      [id(schema)],
    )
    // Everything on the environment's own side that points at content is
    // handled below; anything new has to be handled too.
    const unhandled = keys.filter(
      (k) =>
        OWN.test(k.from) !== OWN.test(k.to) &&
        !(k.from === 'users' && k.to === 'people') &&
        !/^(feedback|payload_locked_documents)/.test(k.from),
    )
    if (unhandled.length) {
      throw new Error(`Don't know how to copy ${unhandled.map((k) => `${k.from} → ${k.to}`).join(', ')}.`)
    }

    // The foreign keys go in circles, so they are dropped and made again,
    // which also checks every row.
    for (const k of keys) await db.query(`alter table ${id(k.from)} drop constraint ${id(k.name)}`)

    const { rows: feedback } = await db.query<{ count: number }>('select count(*)::int as count from feedback')
    if (feedback[0].count > 0) {
      throw new Error(`There are ${feedback[0].count} tilbakemeldinger here, which point at the content that is replaced. Handle and delete them first.`)
    }

    // Users keep their person, matched on the employee number.
    const { rows: links } = await db.query<{ user: number; email: string; employeeNumber: string }>(
      `select u.id as user, u.email, p.employee_number as "employeeNumber" from users u join people p on p.id = u.person_id`,
    )
    await db.query('update users set person_id = null where person_id is not null')

    await db.query('delete from payload_locked_documents_rels')
    await db.query('delete from payload_locked_documents')
    for (const table of tables) {
      const { rowCount } = await db.query(`delete from ${id(table)}`)
      if (rowCount) log(`Replaces ${rowCount} in ${table}`)
    }

    for (const table of tables) {
      const { count, rows } = file.tables[table]
      const inserted = await db.query(
        `insert into ${id(table)} select * from json_populate_recordset(null::${id(table)}, $1::json)`,
        [rows],
      )
      if (inserted.rowCount !== count) throw new Error(`${table}: ${inserted.rowCount} of ${count} rows were inserted.`)
      await raiseSequence(db, schema, table)
    }

    for (const link of links) {
      const { rowCount } = await db.query(
        'update users set person_id = p.id from people p where users.id = $1 and p.employee_number = $2',
        [link.user, link.employeeNumber],
      )
      if (!rowCount) log(`WARNING: ${link.email} is no longer linked to a person; the content has nobody with their employee number.`)
    }

    for (const k of keys) await db.query(`alter table ${id(k.from)} add constraint ${id(k.name)} ${k.definition}`)

    if (!apply) {
      await db.query('rollback')
      log('Tried it all and rolled back: nothing is changed. Add --apply to do it.')
      return
    }
    await db.query('commit')
  } catch (error) {
    await db.query('rollback')
    throw new Error(`Nothing is changed. ${error instanceof Error ? error.message : String(error)}`, { cause: error })
  }
  log(`The content is now the one from ${file.source}. Writing the uploaded files.`)

  await mkdir(mediaDir, { recursive: true })
  for (const [name, data] of Object.entries(file.media)) {
    await writeFile(path.join(mediaDir, path.basename(name)), Buffer.from(data, 'base64'))
  }
  log('Done.')
}

// Only ever upwards: sequences don't roll back, and a trial run must not make
// new documents reuse IDs that are taken.
const raiseSequence = async (db: Client, schema: string, table: string) => {
  const { rows } = await db.query<{ sequence: string | null }>(
    `select pg_get_serial_sequence($1, column_name) as sequence from information_schema.columns
     where table_schema = $2 and table_name = $3 and column_name = 'id'`,
    [`${id(schema)}.${id(table)}`, schema, table],
  )
  const sequence = rows[0]?.sequence
  if (!sequence) return
  await db.query(
    `select setval($1, greatest((select last_value from ${sequence}), (select max(id) from ${id(table)})))`,
    [sequence],
  )
}
