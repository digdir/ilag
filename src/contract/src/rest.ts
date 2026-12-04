import { CONTRACT_VERSION, type CoreContract, type Location, type Visitor } from './index'

// The contract over the core's REST API, as the visitor whose cookies these
// are. For a module's pages, and for standalone modules later. It depends on
// nothing from the core but its address, so a module elsewhere can use it too.

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
const CMS_URL = env?.PUBLIC_CMS_URL ?? process.env.PUBLIC_CMS_URL ?? 'http://localhost:3000'

/** The visitor's session token as an Authorization header, as the core's frontend sends it. */
const authHeaders = (cookie: string | null): Record<string, string> => {
  const token = cookie
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('payload-token='))
    ?.slice('payload-token='.length)
  return token ? { Authorization: `JWT ${token}` } : {}
}

export class ContractError extends Error {
  constructor(
    readonly status: number,
    path: string,
  ) {
    super(`CMS ${status} on ${path}`)
  }
}

/**
 * Reads a path under the CMS's /api as the visitor: for an integrated
 * module's own collections, whose REST API is the core's. The module gets
 * no service account and no API key.
 */
export function visitorFetch(cookie: string | null) {
  const headers = { Accept: 'application/json', ...authHeaders(cookie) }
  return async <T>(path: string): Promise<T> => {
    const res = await fetch(`${CMS_URL}/api${path}`, { headers })
    if (!res.ok) throw new ContractError(res.status, path)
    return (await res.json()) as T
  }
}

/** The contract as the visitor with these cookies. */
export function restContract(cookie: string | null): CoreContract {
  const get = visitorFetch(cookie)
  const base = `/contract/v${CONTRACT_VERSION}`
  return {
    version: CONTRACT_VERSION,
    visitor: () => get<Visitor>(`${base}/visitor`),
    locations: async () => (await get<{ docs: Location[] }>(`${base}/locations`)).docs,
    location: async (code) => {
      try {
        return await get<Location>(`${base}/locations/${encodeURIComponent(code)}`)
      } catch (err) {
        if (err instanceof ContractError && err.status === 404) return null
        throw err
      }
    },
  }
}
