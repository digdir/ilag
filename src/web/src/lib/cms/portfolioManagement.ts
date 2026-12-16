import { authHeaders, sdk, type PortfolioManagement } from '@ilag/shared'

// The page about porteføljestyring (PS-01), as the visitor may read it: the
// published version, also for those who see drafts in the admin panel.
export const getPortfolioManagement = (cookie: string | null): Promise<PortfolioManagement> =>
  sdk.findGlobal({ slug: 'portefoljestyring' }, { headers: authHeaders(cookie) })
