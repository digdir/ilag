import path from 'node:path'
import { buffer } from 'node:stream/consumers'

import pg from 'pg'

import { poolConfig } from '../src/utils/database'
import { exportContent, importContent, pack, unpack } from './copy-content/copyContent'

// Runs inside the CMS's pod, bundled by `pnpm build:copy-content`. The file
// goes through stdin and stdout, so it is never left in the pod. See
// copy-content/README.md.

const [command, ...flags] = process.argv.slice(2)
const log = (line: string) => console.error(line)

if (!['export', 'import'].includes(command) || flags.some((f) => f !== '--apply')) {
  log('Usage: copy-content export > file.json.gz\n       copy-content import [--apply] < file.json.gz')
  process.exit(1)
}

const server = process.env.NEXT_PUBLIC_SERVER_URL
if (!server) {
  log('NEXT_PUBLIC_SERVER_URL is not set.')
  process.exit(1)
}

const db = new pg.Client(poolConfig())
try {
  await db.connect()
  const options = {
    db,
    schema: process.env.DB_NAME || 'public',
    mediaDir: path.resolve('media'),
    server,
    log,
  }
  log(`This is ${server}.`)
  if (command === 'export') process.stdout.write(pack(await exportContent(options)))
  else await importContent(options, unpack(await buffer(process.stdin)), { apply: flags.includes('--apply') })
} catch (error) {
  log(`Failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  await db.end()
}
