import { authHeaders, sdk, type AccessibilityStatement, type PrivacyStatement } from '@ilag/shared'

// The statements about ilag (NF-14), as the visitor may read them: the
// published version, also for those who see drafts in the admin panel.
export const getPrivacyStatement = (cookie: string | null): Promise<PrivacyStatement> =>
  sdk.findGlobal({ slug: 'personvernerklaering' }, { headers: authHeaders(cookie) })

export const getAccessibilityStatement = (cookie: string | null): Promise<AccessibilityStatement> =>
  sdk.findGlobal({ slug: 'tilgjengelighetserklaering' }, { headers: authHeaders(cookie) })
