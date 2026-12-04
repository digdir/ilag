import { CONTRACT_VERSION, parseModuleList, type ModuleBackendOptions, type ModuleManifest } from '@ilag/contract'
import dailyWord from '@ilag-module/daily-word/backend'
import type { Config, Payload, PayloadRequest, TypedUser } from 'payload'

import { localContract } from './contract/local'

// The integrated modules in the distribution (ADR-0012, points 7 and 20).
// This list is the only place the CMS names a module. ILAG_MODULES says which
// are on in this installation; a module that is off keeps its tables, but its
// collections are hidden and closed. EXPERIMENT for ADR-0012.

interface ModuleBackend {
  manifest: ModuleManifest
  plugin: (options: ModuleBackendOptions<PayloadRequest>) => (config: Config) => Config
  /** Test data for `pnpm db:seed`, created as the seed's administrator. */
  seed?: (args: { payload: Payload; user: TypedUser }) => Promise<void>
  unseed?: (args: { payload: Payload; user: TypedUser }) => Promise<void>
}

// The weather module has no backend: it reads the offices through the contract.
const distribution: ModuleBackend[] = [dailyWord]

for (const { manifest } of distribution) {
  if (manifest.contract !== CONTRACT_VERSION)
    throw new Error(`Module ${manifest.id} needs contract v${manifest.contract}; the core has v${CONTRACT_VERSION}.`)
}

export const isModuleEnabled = (id: string) => parseModuleList(process.env.ILAG_MODULES).includes(id)

export const modulePlugins = distribution.map((m) =>
  m.plugin({ enabled: isModuleEnabled(m.manifest.id), contract: localContract }),
)

/** The modules that are on, for the seed. */
export const enabledModules = () => distribution.filter((m) => isModuleEnabled(m.manifest.id))
