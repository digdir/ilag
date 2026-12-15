import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "ilag"."people_external_id_idx";
  ALTER TABLE "ilag"."people" ALTER COLUMN "external_id" DROP NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."people" ALTER COLUMN "external_id" SET NOT NULL;
  CREATE UNIQUE INDEX "people_external_id_idx" ON "ilag"."people" USING btree ("external_id");`)
}
