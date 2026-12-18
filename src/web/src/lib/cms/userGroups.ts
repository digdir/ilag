import { authHeaders, sdk, type UserGroup } from '@ilag/shared'

/**
 * The user groups in the styringsfundament (SF-01), in its order, which teams
 * choose from (TO-14).
 */
export async function getUserGroups(cookie: string | null): Promise<Pick<UserGroup, 'id' | 'name'>[]> {
  const { docs } = await sdk.find(
    { collection: 'brukergrupper', sort: '_order', pagination: false, depth: 0, select: { name: true } },
    { headers: authHeaders(cookie) },
  )
  return docs.map(({ id, name }) => ({ id, name }))
}
