import { getPayload } from 'payload'
import config from '@payload-config'

import { ADMIN, removeSeed, seed } from '../src/seed/seed'
import * as data from './seed-data'

// Fills the local database with test data: `pnpm db:seed`.
// `pnpm db:seed:reset` first deletes what the seed creates, then creates it
// again, and `pnpm db:seed:clear` only deletes it. They pass `reset` and
// `clear` without dashes, since `payload run` only hands the script arguments
// that aren't flags. A test environment seeds from its admin panel instead
// (src/seed/).

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is production.')
  process.exit(1)
}

const payload = await getPayload({ config })
const command = process.argv[2]

if (command === 'reset' || command === 'clear') await removeSeed(payload)

if (command !== 'clear') {
  const created = await seed(payload)
  const summary = Object.entries(created).map(([collection, n]) => `${n} ${collection}`)
  console.log(
    summary.length ? `Created ${summary.join(', ')}.` : 'Nothing else to create; the test data is already there.',
  )
  console.log(`Log in to the admin panel as ${ADMIN.email} with the password «${ADMIN.password}».`)
  for (const { email, description } of data.users) console.log(`  ${email}: ${description}, same password.`)
}

await payload.destroy()
process.exit(0)
