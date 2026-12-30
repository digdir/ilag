import {
  type Access,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
  type Plugin,
  ValidationError,
  type Where,
} from 'payload'
import { fieldAffectsData } from 'payload/shared'

// How long a document stays in the trash before the nightly purge deletes it
// for good (purge.ts).
export const TRASH_RETENTION_DAYS = 30

const notInTrash: Where = { deletedAt: { exists: false } }

// Limits an access function to documents outside the trash and the ones in it
// that the user may delete.
const outsideTrash =
  (access: Access, mayDelete: Access): Access =>
  async (args) => {
    const [result, deletable] = await Promise.all([access(args), mayDelete(args)])
    if (!result || deletable === true) return result
    const visible: Where = deletable ? { or: [notInTrash, deletable] } : notInTrash
    return result === true ? visible : { and: [result, visible] }
  }

// Documents in the trash keep their unique values, so a new one with the same
// value would only get the database's «must be unique». This says where the
// other one is. `uniques` is the fields that are unique, alone or together.
const notTakenInTrash =
  (uniques: string[][], titleField: string): CollectionBeforeValidateHook =>
  async ({ collection, data, originalDoc, req }) => {
    if (!data || data.deletedAt) return data
    const doc: Record<string, unknown> = { ...originalDoc, ...data }
    for (const fields of uniques) {
      if (fields.some((field) => doc[field] == null)) continue
      if (originalDoc && fields.every((field) => doc[field] === originalDoc[field])) continue
      const { docs } = await req.payload.find({
        collection: collection.slug as 'begreper',
        where: { and: [{ deletedAt: { exists: true } }, ...fields.map((field) => ({ [field]: { equals: doc[field] } }))] },
        trash: true,
        limit: 1,
        depth: 0,
        req,
      })
      if (!docs[0]) continue
      const title = (docs[0] as unknown as Record<string, unknown>)[titleField]
      throw new ValidationError({
        collection: collection.slug,
        errors: [
          {
            message: `«${title}» i papirkurven har samme verdi. Gjenopprett eller slett den permanent der, eller velg en annen verdi.`,
            path: fields[fields.length - 1],
          },
        ],
        req,
      })
    }
    return data
  }

// Adds what a trash needs in ilag to a collection with `trash: true`.
const withTrashRules = (collection: CollectionConfig): CollectionConfig => {
  const { access, admin, fields, hooks, indexes, slug, versions } = collection
  // Trashing and restoring a collection with drafts also changes what is
  // published, which would go past the approval of mandates (ADR-0007).
  if (versions) throw new Error(`${slug} has versions, and can't have a trash (ADR-0018)`)
  if (!access?.read || !access.update || !access.delete) throw new Error(`${slug} needs its own access functions`)

  const uniques = [
    ...fields.flatMap((field) => (fieldAffectsData(field) && 'unique' in field && field.unique ? [[field.name]] : [])),
    ...(indexes ?? []).filter((index) => index.unique).map((index) => index.fields),
  ]
  return {
    ...collection,
    access: {
      ...access,
      read: outsideTrash(access.read, access.delete),
      update: outsideTrash(access.update, access.delete),
    },
    hooks: {
      ...hooks,
      beforeValidate: [...(hooks?.beforeValidate ?? []), notTakenInTrash(uniques, admin?.useAsTitle ?? 'id')],
    },
  }
}

// The rules for every collection with `trash: true` (ADR-0018). «Slett» in the
// admin panel moves a document to the trash, and the nightly purge deletes it
// after TRASH_RETENTION_DAYS. Only those who may delete see what is in the
// trash and restore it, on top of the collection's own access functions.
//
// Moving to the trash is an update to Payload, so `beforeDelete` hooks run
// only when the document is deleted for good. Put a rule for who may delete
// which document in `access.delete`, which covers both, as in Roles.ts.
export const trashRules: Plugin = (config) => ({
  ...config,
  collections: config.collections?.map((collection) => (collection.trash ? withTrashRules(collection) : collection)),
})
