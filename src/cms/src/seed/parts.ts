// The parts of the test data that can be added and removed on their own, in
// the order of the admin panel's navigation. Free of server code, so the
// Testdata page's checkboxes can use it too.

export interface TestDataPart {
  key: string
  // The collections the part fills in; the first ones name it in the admin
  // panel, `alsoCreates` don't.
  collections?: string[]
  alsoCreates?: string[]
  global?: string
  // What the part's records point at, which is added with it.
  needs: string[]
}

export const TEST_DATA_PARTS: TestDataPart[] = [
  { key: 'styringsfundament', global: 'styringsfundament', needs: [] },
  { key: 'portefoljestyring', global: 'portefoljestyring', needs: [] },
  { key: 'innsatsomrader', global: 'innsatsomrader', needs: [] },
  { key: 'prinsipper', collections: ['prinsipper'], needs: [] },
  { key: 'brukergrupper', collections: ['brukergrupper'], needs: [] },
  { key: 'mandater', collections: ['mandater'], needs: ['team', 'enheter'] },
  { key: 'team', collections: ['team'], needs: ['brukergrupper', 'teamtyper', 'verktoy'] },
  { key: 'teammedlemskap', collections: ['teammedlemskap'], needs: ['team', 'enheter', 'roller'] },
  { key: 'teamtyper', collections: ['teamtyper'], needs: [] },
  { key: 'verktoy', collections: ['verktoy'], needs: ['teamtyper'] },
  { key: 'begreper', collections: ['begreper'], needs: [] },
  { key: 'teamtype-veiviser', collections: ['teamtype-veiviser'], needs: ['teamtyper'] },
  // People come from the same import as units, and units name their leaders.
  { key: 'enheter', collections: ['enheter', 'personer'], alsoCreates: ['importkjoringer'], needs: ['lokasjoner'] },
  { key: 'lokasjoner', collections: ['lokasjoner'], needs: [] },
  { key: 'roller', collections: ['roller'], needs: ['teamtyper'] },
  { key: 'tilbakemeldinger', collections: ['tilbakemeldinger'], needs: ['team', 'enheter'] },
  { key: 'forside', global: 'forside', needs: [] },
  { key: 'sidetekster', global: 'sidetekster', needs: [] },
  { key: 'personvernerklaering', global: 'personvernerklaering', needs: [] },
  { key: 'tilgjengelighetserklaering', global: 'tilgjengelighetserklaering', needs: [] },
]

const partKeys = new Set(TEST_DATA_PARTS.map((p) => p.key))
export const isPartKey = (key: unknown): key is string => typeof key === 'string' && partKeys.has(key)

// The parts chosen and everything they need, to add them.
export const withNeeds = (keys: string[]): string[] => {
  const result = new Set<string>()
  const add = (key: string) => {
    if (result.has(key)) return
    result.add(key)
    for (const need of TEST_DATA_PARTS.find((p) => p.key === key)?.needs ?? []) add(need)
  }
  keys.forEach(add)
  return TEST_DATA_PARTS.map((p) => p.key).filter((k) => result.has(k))
}

// The parts chosen and everything that needs them, to remove them.
export const withDependents = (keys: string[]): string[] => {
  const result = new Set<string>()
  const add = (key: string) => {
    if (result.has(key)) return
    result.add(key)
    for (const part of TEST_DATA_PARTS) if (part.needs.includes(key)) add(part.key)
  }
  keys.forEach(add)
  return TEST_DATA_PARTS.map((p) => p.key).filter((k) => result.has(k))
}

export const partCollections = (keys: string[]) =>
  TEST_DATA_PARTS.filter((p) => keys.includes(p.key)).flatMap((p) => [...(p.collections ?? []), ...(p.alsoCreates ?? [])])
