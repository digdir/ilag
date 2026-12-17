import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'

// The statements about ilag (NF-14): administrators and redaktører edit them,
// and signed-in readers see only what is published.

let payload: Payload
let admin: User
let editor: User
let user: User

const prefix = `int-statements-${Date.now()}`
const slugs = ['personvernerklaering', 'tilgjengelighetserklaering'] as const
const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })

describe.each(slugs)('NF-14: %s', (slug) => {
  const publish = (text: string, u: User) =>
    payload.updateGlobal({ slug, data: { text, _status: 'published' }, ...as(u) })

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const create = (name: string, roles?: User['roles']) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${slug}-${name}@example.com`, password: 'test-password', roles },
      })
    admin = await create('admin', ['admin'])
    editor = await create('editor', ['editor'])
    user = await create('user')
  })

  afterAll(async () => {
    await payload.updateGlobal({ slug, data: { text: null, _status: 'published' } })
    await payload.delete({ collection: 'brukere', where: { email: { like: `${prefix}-${slug}` } } })
  })

  it('is published by administrators and redaktører, and read by everyone signed in', async () => {
    for (const u of [admin, editor]) {
      await publish(`Fra ${u.email}`, u)
      expect((await payload.findGlobal({ slug, ...as(user) })).text).toBe(`Fra ${u.email}`)
    }
  })

  it('shows a draft only to those who edit it', async () => {
    await publish('Publisert', editor)
    await payload.updateGlobal({ slug, data: { text: 'Utkast' }, draft: true, ...as(editor) })

    expect((await payload.findGlobal({ slug, draft: true, ...as(user) })).text).toBe('Publisert')
    expect((await payload.findGlobal({ slug, draft: true, ...as(editor) })).text).toBe('Utkast')
  })

  it('can’t be changed by other users, who can’t read its versions either', async () => {
    await expect(publish('Ikke lov', user)).rejects.toThrow()
    await expect(payload.findGlobalVersions({ slug, ...as(user) })).rejects.toThrow()
  })

  it('NF-11: refuses anonymous readers', async () => {
    await expect(payload.findGlobal({ slug, overrideAccess: false })).rejects.toThrow()
  })
})
