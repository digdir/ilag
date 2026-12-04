import { CONTRACT_VERSION, parseModuleList, type ModuleManifest } from '@ilag/contract'
import dailyWord from '@ilag-module/daily-word/web'
import weather from '@ilag-module/weather/web'
import type { AstroComponentFactory } from 'astro/runtime/server/index.js'

// The modules in the distribution, for the frontend (ADR-0012, points 14,
// 15 and 20). Besides astro.config.mjs, which adds their pages, this is the
// only place the frontend names a module. ILAG_MODULES says which are on in
// this installation; it is read when a page is asked for, so the same build
// serves installations with different modules. EXPERIMENT for ADR-0012.

interface WebModule {
  manifest: ModuleManifest
  /** The components that fill the module's panels; the core draws the card. */
  panels: { front?: AstroComponentFactory }
}

const distribution: WebModule[] = [weather, dailyWord]

for (const { manifest } of distribution) {
  if (manifest.contract !== CONTRACT_VERSION)
    throw new Error(`Module ${manifest.id} needs contract v${manifest.contract}; the core has v${CONTRACT_VERSION}.`)
}

const enabledIds = () => parseModuleList(process.env.ILAG_MODULES ?? import.meta.env.ILAG_MODULES)

export const enabledModules = () => {
  const ids = enabledIds()
  return distribution.filter((m) => ids.includes(m.manifest.id))
}

/** The front page panels of the modules that are on, in the order of the distribution. */
export const frontPanels = () =>
  enabledModules().flatMap(({ manifest, panels }) =>
    manifest.panels?.front && panels.front ? [{ id: manifest.id, ...manifest.panels.front, Component: panels.front }] : [],
  )

/** One panel, if its module is on; for the server island that renders it. */
export const frontPanel = (id: string) => frontPanels().find((p) => p.id === id) ?? null

/** Whether a path belongs to a module that is off, so it answers 404. */
export const isOffModulePath = (pathname: string) => {
  const ids = enabledIds()
  const path = pathname.replace(/\/+$/, '') || '/'
  return distribution.some(
    ({ manifest }) => !ids.includes(manifest.id) && manifest.routes.some((r) => path === r || path.startsWith(`${r}/`)),
  )
}
