import type { CatalogKind, ModuleBackendOptions } from '@ilag/contract'
import type { Config, Payload, PayloadRequest, TypedUser } from 'payload'
import { createLocalReq } from 'payload'

import { manifest } from '../manifest'
import { dailyWords, slug } from './collection'
import { gameEndpoints } from './endpoints'

// The backend of «Dagens ord», an integrated module (ADR-0012, point 7): a
// Payload plugin that adds the module's collection, with the game's endpoints.

let contractOf: ModuleBackendOptions<PayloadRequest>['contract'] | undefined

const plugin =
  ({ enabled, contract }: ModuleBackendOptions<PayloadRequest>) =>
  (config: Config): Config => {
    contractOf = contract
    return {
      ...config,
      collections: [...(config.collections ?? []), { ...dailyWords(enabled, contract), endpoints: gameEndpoints(enabled, contract) }],
    }
  }

// Words from the core's test data: the word, and the name of what it comes
// from, looked up through the contract when seeding.
const seedWords: { word: string; kind: CatalogKind; title: string }[] = [
  { word: 'FIGMA', kind: 'tool', title: 'Figma' },
  { word: 'DEVOPS', kind: 'tool', title: 'DevOps' },
  { word: 'ARKIV', kind: 'unit', title: 'VIS- Arkiv og dokumentforvaltning' },
  { word: 'DRIFT', kind: 'unit', title: 'VIS- Innkjøp og drift' },
  { word: 'INNKJØP', kind: 'unit', title: 'VIS- Innkjøp og drift' },
  { word: 'TILSYN', kind: 'unit', title: 'TUU- seksjon for tilsyn' },
  { word: 'MARKED', kind: 'unit', title: 'FEL – Marked' },
  { word: 'STYRING', kind: 'unit', title: 'VIS- Strategi og styring' },
  { word: 'STRATEGI', kind: 'unit', title: 'VIS- Strategi og styring' },
  { word: 'BACKEND', kind: 'unit', title: 'FEL – Backend' },
  { word: 'FRONTEND', kind: 'unit', title: 'FEL – Frontend' },
  { word: 'ENHET', kind: 'concept', title: 'Enhet' },
  { word: 'MANDAT', kind: 'concept', title: 'Teammandat' },
  { word: 'KONTRAKT', kind: 'concept', title: 'Teamkontrakt' },
  { word: 'PRODUKT', kind: 'team-type', title: 'Produktteam' },
  { word: 'PROSJEKT', kind: 'team-type', title: 'Prosjektteam' },
  { word: 'STØTTE', kind: 'team-type', title: 'Støtteteam' },
  { word: 'RESTART', kind: 'tool', title: 'Team Restart' },
  { word: 'SKJEMA', kind: 'team', title: 'Team Skjemabygger' },
  { word: 'LEDER', kind: 'role', title: 'Teamleder' },
]

/** Test data, created as the administrator the core hands over. Leaves what is there. */
const seed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {
  if (!contractOf) return
  const req = await createLocalReq({ user }, payload)
  const contract = contractOf(req)
  const catalogs = new Map<CatalogKind, Awaited<ReturnType<typeof contract.catalog>>>()
  for (const { word, kind, title } of seedWords) {
    if (!catalogs.has(kind)) catalogs.set(kind, await contract.catalog(kind))
    const source = catalogs.get(kind)!.find((item) => item.title === title)
    if (!source) {
      console.log(`Skipped ${slug} ${word}: no ${kind} named «${title}»`)
      continue
    }
    const { totalDocs } = await payload.count({ collection: slug, where: { word: { equals: word } }, user, overrideAccess: false })
    if (totalDocs) continue
    await payload.create({
      collection: slug,
      data: { word, sourceKind: kind, sourceId: source.id, approved: true },
      user,
      overrideAccess: false,
    })
    console.log(`Created ${slug} ${word}`)
  }
}

const unseed = async ({ payload, user }: { payload: Payload; user: TypedUser }) => {
  const { docs } = await payload.delete({
    collection: slug,
    where: { word: { in: seedWords.map((w) => w.word) } },
    user,
    overrideAccess: false,
  })
  if (docs.length) console.log(`Deleted ${docs.length} from ${slug}`)
}

export default { manifest, plugin, seed, unseed }
