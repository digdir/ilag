// The core's contract with modules (ADR-0012, points 3 and 6): what a module
// may read from the core, and nothing else. A module imports this package,
// never the core's code. The core implements it twice, through the Local API
// for integrated modules (src/cms/src/contract/local.ts) and over REST
// (./rest.ts), and both give the same answers, as the visitor.
//
// EXPERIMENT: a first, tiny version to try ADR-0012 out. A module that needs
// more from the core adds it to the contract in its own branch.

/**
 * The contract's major version. A module states the version it was written
 * for in its manifest, and the core refuses to start with a module that needs
 * another one.
 */
export const CONTRACT_VERSION = 1

/** Who the visitor is, as far as a module needs to know. */
export interface Visitor {
  /** Logged in to read ilag. */
  signedIn: boolean
  /** An administrator, who maintains content across the organisation. */
  admin: boolean
  /** A redaktør or an administrator, who maintains shared content such as tools and concepts. */
  editor: boolean
  /** The code of the office the visitor's own person belongs to, or null. Only the visitor's own. */
  locationCode: string | null
}

/**
 * An office. `code` is what modules refer to it by (ADR-0012, point 2).
 * Nothing about the people at the office is in the contract.
 */
export interface Location {
  code: string
  name: string
  /** Where the office is. Both are null when it hasn't been registered. */
  latitude: number | null
  longitude: number | null
}

/** The kinds of named things in the core that a module may refer to. For «Dagens ord». */
export const CATALOG_KINDS = ['concept', 'tool', 'team', 'unit', 'role', 'team-type'] as const
export type CatalogKind = (typeof CATALOG_KINDS)[number]

/**
 * A named thing in the core: its kind, its ID within that kind, its name and
 * its page in the core's frontend. Nothing more, and nothing about people.
 */
export interface CatalogItem {
  kind: CatalogKind
  id: string
  title: string
  href: string
}

export interface CoreContract {
  version: number
  visitor(): Promise<Visitor>
  /** The offices the visitor may see, by name. None for a visitor who isn't signed in. */
  locations(): Promise<Location[]>
  /** One office by its code, or null if there is none the visitor may see. */
  location(code: string): Promise<Location | null>
  /** The things of a kind the visitor may see. None for a visitor who isn't signed in. */
  catalog(kind: CatalogKind): Promise<CatalogItem[]>
  /** One thing by kind and ID, or null if there is none the visitor may see. */
  catalogItem(kind: CatalogKind, id: string): Promise<CatalogItem | null>
}

/** Where a module shows up in the core's pages (ADR-0012, point 15). */
export interface ModuleManifest {
  /** The module's ID, as in ILAG_MODULES. */
  id: string
  /** The module's name, for people. */
  name: string
  /** The contract version the module is written for. */
  contract: number
  /** The paths of the pages the module adds, which answer 404 while it is off. */
  routes: string[]
  /** Panels the module puts on the core's pages, by placement. */
  panels?: ModulePanels
}

/**
 * The places on the core's pages a module can put a panel (ADR-0012, point
 * 15). The core decides where each placement is on the page and what frame it
 * gets; the module only picks one and fills it.
 */
export interface ModulePanels {
  /** A card among the cards on the front page. The core draws the card and its heading; the module gives the rows. */
  front?: { heading: string; more?: { label: string; href: string } }
  /**
   * A small panel beside «Dit område» at the top of the front page, with no
   * card around it. The module draws all of it; the label names it for
   * screen readers.
   */
  frontCompact?: { label: string }
}

export type PanelPlacement = keyof ModulePanels

/** What the core gives an integrated module's Payload plugin. */
export interface ModuleBackendOptions<Req> {
  /** Off: the module's collections are hidden and closed, and its tables stay (ADR-0012, point 20). */
  enabled: boolean
  /** The contract as the visitor of a request. */
  contract: (req: Req) => CoreContract
}

export const isCatalogKind = (value: string): value is CatalogKind => (CATALOG_KINDS as readonly string[]).includes(value)

/** Parses ILAG_MODULES, a comma-separated list of module IDs. */
export const parseModuleList = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
