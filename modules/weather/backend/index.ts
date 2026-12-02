import type { ModuleBackendOptions } from '@ilag/contract'
import type { Config, Payload, PayloadRequest, TypedUser } from 'payload'

import { manifest } from '../manifest'
import { slug, weatherLocations } from './collection'

// The weather module's backend, an integrated module (ADR-0012, point 7): a
// Payload plugin the core adds to its CMS. It only adds its own collection.

const plugin =
  ({ enabled, contract }: ModuleBackendOptions<PayloadRequest>) =>
  (config: Config): Config => ({
    ...config,
    collections: [...(config.collections ?? []), weatherLocations(enabled, contract)],
  })

// The offices in the core's test data, where they are.
const seedLocations = [
  { locationCode: 'LEIK', latitude: 61.1833, longitude: 6.85 },
  { locationCode: 'OSLO', latitude: 59.9127, longitude: 10.7461 },
  { locationCode: 'BRØN', latitude: 65.474, longitude: 12.211 },
]

/**
 * Test data, created as the user the core hands over, so the contract checks
 * each office's code as that user. Leaves what is there.
 */
const seed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {
  for (const data of seedLocations) {
    const { totalDocs } = await payload.count({
      collection: slug,
      where: { locationCode: { equals: data.locationCode } },
      user,
      overrideAccess: false,
    })
    if (totalDocs) continue
    await payload.create({ collection: slug, data, user, overrideAccess: false })
    console.log(`Created ${slug} ${data.locationCode}`)
  }
}

const unseed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {
  const { docs } = await payload.delete({
    collection: slug,
    where: { locationCode: { in: seedLocations.map((l) => l.locationCode) } },
    user,
    overrideAccess: false,
  })
  if (docs.length) console.log(`Deleted ${docs.length} from ${slug}`)
}

export default { manifest, plugin, seed, unseed }
