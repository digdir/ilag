import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas" ADD COLUMN "text_before_figure" varchar;
  ALTER TABLE "ilag"."_focus_areas_v" ADD COLUMN "version_text_before_figure" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas" DROP COLUMN "text_before_figure";
  ALTER TABLE "ilag"."_focus_areas_v" DROP COLUMN "version_text_before_figure";`)
}
