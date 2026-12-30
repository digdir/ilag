import { createLocalReq, getPayload, Payload, type RequiredDataFromCollectionSlug } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { PAGES, type PageKey } from '@/collections/Pages'
import type { Page, Person, User } from '@/payload-types'
import { hiddenFrom } from '../helpers/menu'

// The pages' entries (NF-15): everyone signed in reads them, administrators
// and redaktører choose the content owner, and the owner may change the
// page's text, also where it is in a global of its own.

let payload: Payload
let admin: User
let editor: User
let user: User
let owner: User
let person: Person
let prinsipper: Page
let team: Page
const created: number[] = []
const saved: Pick<Page, 'id' | 'intro' | 'contentOwner'>[] = []

const prefix = `int-pages-${Date.now()}`
const as = (u: User) => ({ user: { ...u, collection: 'brukere' as const }, overrideAccess: false })
// The user as a request finds them, with the pages they own now.
const fresh = (u: User) => payload.findByID({ collection: 'brukere', id: u.id, depth: 0 })

// The page's entry, made if the database has none, with what it had saved to
// put back afterwards.
const entry = async (key: PageKey): Promise<Page> => {
  const { docs } = await payload.find({ collection: 'sider', where: { key: { equals: key } }, depth: 0 })
  if (docs[0]) {
    saved.push({ id: docs[0].id, intro: docs[0].intro, contentOwner: docs[0].contentOwner })
    return docs[0]
  }
  const label = PAGES.find((p) => p.key === key)!.label
  const page = await payload.create({ collection: 'sider', data: { key, title: label } })
  created.push(page.id)
  return page
}

describe('Sider', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const create = (name: string, roles?: User['roles'], p?: Person) =>
      payload.create({
        collection: 'brukere',
        data: { email: `${prefix}-${name}@example.com`, password: 'test-password', roles, person: p?.id },
      })
    person = await payload.create({
      collection: 'personer',
      data: {
        firstName: 'Kari',
        lastName: 'Innhold',
        email: `${prefix}-person@example.com`,
        employeeNumber: `${prefix}-person`,
        locationCode: 'LEIK',
      } as RequiredDataFromCollectionSlug<'personer'>,
    })
    admin = await create('admin', ['admin'])
    editor = await create('editor', ['editor'])
    user = await create('user')
    owner = await create('owner', undefined, person)
    prinsipper = await entry('prinsipper')
    team = await entry('team')
    await entry('portefolje')
  })

  afterAll(async () => {
    for (const { id, intro, contentOwner } of saved) {
      await payload.update({ collection: 'sider', id, data: { intro, contentOwner } })
    }
    if (created.length) await payload.delete({ collection: 'sider', where: { id: { in: created } } })
    await payload.delete({ collection: 'brukere', where: { email: { like: prefix } } })
    await payload.delete({ collection: 'personer', where: { employeeNumber: { like: prefix } } })
  })

  it('NF-15: administrators and redaktører choose the content owner, and everyone signed in sees it', async () => {
    await payload.update({ collection: 'sider', id: team.id, data: { contentOwner: person.id }, ...as(admin) })
    await payload.update({ collection: 'sider', id: prinsipper.id, data: { contentOwner: person.id }, ...as(editor) })

    const found = await payload.findByID({ collection: 'sider', id: prinsipper.id, depth: 1, ...as(user) })
    expect(found.contentOwner).toMatchObject({ id: person.id, firstName: 'Kari' })

    await payload.update({ collection: 'sider', id: team.id, data: { contentOwner: null }, ...as(admin) })
  })

  it('NF-15: the content owner changes the text of their own page, not of others', async () => {
    const me = await fresh(owner)
    expect(me.pageKeys).toEqual(['prinsipper'])

    await payload.update({ collection: 'sider', id: prinsipper.id, data: { intro: 'Ny innledning' }, ...as(me) })
    expect((await payload.findByID({ collection: 'sider', id: prinsipper.id })).intro).toBe('Ny innledning')

    await expect(
      payload.update({ collection: 'sider', id: team.id, data: { intro: 'Ikke lov' }, ...as(me) }),
    ).rejects.toThrow()
  })

  it('NF-15: shows pages in the menu to their owners, and page texts only to those who may change them', async () => {
    const me = await fresh(owner)
    expect(hiddenFrom(payload, 'sider', me)).toBe(false)
    expect(hiddenFrom(payload, 'sider', await fresh(user))).toBe(true)
    for (const slug of ['forside', 'styringsfundament'] as const) {
      expect(hiddenFrom(payload, slug, admin)).toBe(false)
      expect(hiddenFrom(payload, slug, editor)).toBe(true)
      expect(hiddenFrom(payload, slug, me)).toBe(true)
      expect(hiddenFrom(payload, slug, { ...me, pageKeys: [slug] })).toBe(false)
    }
  })

  it('NF-15: the content owner can pass the page on to no one, nor change its key', async () => {
    const me = await fresh(owner)
    const other = await payload.create({
      collection: 'personer',
      data: {
        firstName: 'Ola',
        lastName: 'Annen',
        email: `${prefix}-other@example.com`,
        employeeNumber: `${prefix}-other`,
        locationCode: 'LEIK',
      } as RequiredDataFromCollectionSlug<'personer'>,
    })

    // Fields the user may not change are left as they are.
    const updated = await payload.update({
      collection: 'sider',
      id: prinsipper.id,
      data: { contentOwner: other.id, key: 'folk', title: 'Annet navn' },
      depth: 0,
      ...as(me),
    })
    expect(updated).toMatchObject({ contentOwner: person.id, key: 'prinsipper', title: 'Prinsipper' })
  })

  it('NF-15: no one creates or deletes entries, or changes which page one is', async () => {
    for (const u of [admin, editor]) {
      await expect(
        payload.create({ collection: 'sider', data: { key: 'begreper', title: 'Begreper' }, ...as(u) }),
      ).rejects.toThrow()
      await expect(payload.delete({ collection: 'sider', id: prinsipper.id, ...as(u) })).rejects.toThrow()
    }

    const updated = await payload.update({
      collection: 'sider',
      id: prinsipper.id,
      data: { key: 'folk', title: 'Annet navn' },
      depth: 0,
      ...as(admin),
    })
    expect(updated).toMatchObject({ key: 'prinsipper', title: 'Prinsipper' })
  })

  it('NF-15: the content owner changes the page text kept in a global, but only on their own page', async () => {
    const portefolje = (await payload.find({ collection: 'sider', where: { key: { equals: 'portefolje' } } })).docs[0]
    await payload.update({ collection: 'sider', id: portefolje.id, data: { contentOwner: person.id } })
    const me = await fresh(owner)
    const before = await payload.findGlobal({ slug: 'portefoljestyring', draft: true })

    try {
      await payload.updateGlobal({ slug: 'portefoljestyring', data: { text: 'Fra eieren' }, draft: true, ...as(me) })
      expect((await payload.findGlobal({ slug: 'portefoljestyring', draft: true, ...as(me) })).text).toBe('Fra eieren')

      await expect(
        payload.updateGlobal({ slug: 'innsatsomrader', data: { text: 'Ikke lov' }, ...as(me) }),
      ).rejects.toThrow()
    } finally {
      await payload.updateGlobal({ slug: 'portefoljestyring', data: { text: before.text ?? null }, draft: true })
    }
  })

  it('NF-15: a content owner may use the admin panel, and someone else may not', async () => {
    const mayUseAdminPanel = async (u: User) =>
      payload.collections.brukere.config.access.admin!({
        req: await createLocalReq({ user: { ...u, collection: 'brukere' } }, payload),
      })

    expect(await mayUseAdminPanel(await fresh(owner))).toBe(true)
    expect(await mayUseAdminPanel(await fresh(user))).toBe(false)
  })

  it('NF-11: refuses anonymous readers', async () => {
    await expect(payload.find({ collection: 'sider', overrideAccess: false })).rejects.toThrow()
  })
})
