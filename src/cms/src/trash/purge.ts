import type { CollectionSlug, TaskConfig } from 'payload'

import { TRASH_RETENTION_DAYS } from './withTrash'

// Deletes what has been in the trash longer than TRASH_RETENTION_DAYS, in
// every collection with a trash (ADR-0018). In the «imports» queue, the one
// the CMS runs, half an hour after the import files are cleaned up.
export const purgeTrash: TaskConfig = {
  slug: 'purgeTrash',
  schedule: [{ cron: '0 30 3 * * *', queue: 'imports' }],
  handler: async ({ req: { payload } }) => {
    const cutoff = new Date(Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000)
    for (const { slug } of payload.config.collections.filter(({ trash }) => trash)) {
      const { docs, errors } = await payload.delete({
        collection: slug as CollectionSlug,
        where: { deletedAt: { less_than: cutoff.toISOString() } },
        trash: true,
        depth: 0,
      })
      if (docs.length) payload.logger.info(`Purged ${docs.length} from the trash of ${slug}`)
      for (const { id, message } of errors) payload.logger.error(`Could not purge ${slug} ${id}: ${message}`)
    }
    return { output: {} }
  },
}
