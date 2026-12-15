import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'

// The intros of the pages that list a collection (NF-06): administrators and
// redaktører edit them, saving publishes, and every save is kept as a version.

let payload: Payload
let admin: User
let editor: User
let user: User

const prefix = `int-pagetexts-${Date.now()}`
const slug = 'sidetekster'
const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })
const readIntro = async () => (await payload.findGlobal({ slug, ...as(user) })).principles?.intro

describe('Sidetekster', () => {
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
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
  })

  // First, while the test database's global has never been saved.
  it('NF-06: gives readers the default intro for every page until it is saved', async () => {
    const texts = await payload.findGlobal({ slug, ...as(user) })

    expect(texts.updatedAt).toBeFalsy()
    for (const key of ['principles', 'teams', 'units', 'roles', 'people', 'tools', 'concepts', 'wizard'] as const) {
      expect(texts[key]?.intro, key).toBeTruthy()
    }
  })

  it('NF-06: administrators and redaktører update it, and readers see it at once', async () => {
    const teams = (await payload.findGlobal({ slug, ...as(user) })).teams?.intro

    for (const u of [admin, editor]) {
      await payload.updateGlobal({ slug, data: { principles: { intro: `Fra ${u.email}` } }, ...as(u) })
      expect(await readIntro()).toBe(`Fra ${u.email}`)
    }
    expect((await payload.findGlobal({ slug, ...as(user) })).teams?.intro).toBe(teams)
  })

  it('NF-06: an intro that is cleared stays empty', async () => {
    await payload.updateGlobal({ slug, data: { principles: { intro: null } }, ...as(editor) })

    expect(await readIntro()).toBeNull()
  })

  it('NF-06: an earlier version can be restored', async () => {
    await payload.updateGlobal({ slug, data: { principles: { intro: 'Den gamle' } }, ...as(editor) })
    const { docs } = await payload.findGlobalVersions({ slug, sort: '-updatedAt', limit: 1, ...as(editor) })
    await payload.updateGlobal({ slug, data: { principles: { intro: 'Den nye' } }, ...as(editor) })

    await payload.restoreGlobalVersion({ slug, id: docs[0].id, ...as(editor) })

    expect(await readIntro()).toBe('Den gamle')
  })

  it('other users neither update it nor read its versions', async () => {
    await expect(
      payload.updateGlobal({ slug, data: { principles: { intro: 'Ikke lov' } }, ...as(user) }),
    ).rejects.toThrow()
    await expect(payload.findGlobalVersions({ slug, ...as(user) })).rejects.toThrow()
  })

  it('NF-11: refuses anonymous readers', async () => {
    await expect(payload.findGlobal({ slug, overrideAccess: false })).rejects.toThrow()
  })
})
