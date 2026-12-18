import type { Payload } from 'payload'

// Every team needs a user group (TO-14). Tests that aren't about them share
// one, made the first time it is asked for.
export const testUserGroups = async (payload: Payload): Promise<number[]> => {
  const name = 'Testbrukergruppe'
  const { docs } = await payload.find({ collection: 'brukergrupper', where: { name: { equals: name } }, limit: 1, depth: 0 })
  return [docs[0]?.id ?? (await payload.create({ collection: 'brukergrupper', data: { name } })).id]
}
