import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'

// The page about porteføljestyring (PS-01): administrators and redaktører
// edit it, and signed-in readers see only what is published.

let payload: Payload
let admin: User
let editor: User
let user: User

const prefix = `int-portfolio-${Date.now()}`
const slug = 'portefoljestyring'
const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })
const publish = (text: string, u: User) =>
  payload.updateGlobal({ slug, data: { text, _status: 'published' }, ...as(u) })

describe('Porteføljestyring', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const create = (name: string, roles?: User['roles']) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${name}@example.com`, password: 'test-password', roles },
      })
    admin = await create('admin', ['admin'])
    editor = await create('editor', ['editor'])
    user = await create('user')
  })

  afterAll(async () => {
    await payload.updateGlobal({ slug, data: { text: null, links: [], _status: 'published' } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  it('PS-01: administrators and redaktører publish it, and readers see it', async () => {
    for (const u of [admin, editor]) {
      await publish(`Fra ${u.email}`, u)
      expect((await payload.findGlobal({ slug, ...as(user) })).text).toBe(`Fra ${u.email}`)
    }
  })

  it('PS-01: shows a draft only to those who edit it', async () => {
    await publish('Publisert', editor)
    await payload.updateGlobal({ slug, data: { text: 'Utkast' }, draft: true, ...as(editor) })

    expect((await payload.findGlobal({ slug, ...as(user) })).text).toBe('Publisert')
    expect((await payload.findGlobal({ slug, draft: true, ...as(user) })).text).toBe('Publisert')
    for (const u of [admin, editor]) {
      expect((await payload.findGlobal({ slug, draft: true, ...as(u) })).text).toBe('Utkast')
    }
  })

  it('PS-01: other users can’t change it or read its versions', async () => {
    await expect(publish('Ikke lov', user)).rejects.toThrow()
    await expect(payload.findGlobalVersions({ slug, ...as(user) })).rejects.toThrow()
  })

  it('NF-11: refuses anonymous readers', async () => {
    await expect(payload.findGlobal({ slug, overrideAccess: false })).rejects.toThrow()
  })

  it('PS-01: takes links to pages in ilag and https addresses, and no others', async () => {
    const withLink = (href: string) =>
      payload.updateGlobal({
        slug,
        data: { links: [{ label: 'Lenke', href }], _status: 'published' },
        ...as(editor),
      })

    for (const href of ['/verktoy/begreper', 'https://www.digdir.no']) {
      expect((await withLink(href)).links?.[0].href).toBe(href)
    }
    for (const href of ['www.digdir.no', '//example.com', 'javascript:alert(1)']) {
      await expect(withLink(href), href).rejects.toThrow()
    }
  })
})
