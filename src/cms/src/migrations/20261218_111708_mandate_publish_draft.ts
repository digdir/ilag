import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."mandates" ADD COLUMN "publish_draft" boolean DEFAULT false;
  ALTER TABLE "ilag"."_mandates_v" ADD COLUMN "version_publish_draft" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."mandates" DROP COLUMN "publish_draft";
  ALTER TABLE "ilag"."_mandates_v" DROP COLUMN "version_publish_draft";`)
}
