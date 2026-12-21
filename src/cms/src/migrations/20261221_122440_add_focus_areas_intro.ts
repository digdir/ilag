import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas" ADD COLUMN "intro" varchar;
  ALTER TABLE "ilag"."_focus_areas_v" ADD COLUMN "version_intro" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas" DROP COLUMN "intro";
  ALTER TABLE "ilag"."_focus_areas_v" DROP COLUMN "version_intro";`)
}
