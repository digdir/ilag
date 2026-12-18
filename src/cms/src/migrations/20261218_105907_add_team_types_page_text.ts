import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."page_texts" ADD COLUMN "team_types_intro" varchar;
  ALTER TABLE "ilag"."_page_texts_v" ADD COLUMN "version_team_types_intro" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."page_texts" DROP COLUMN "team_types_intro";
  ALTER TABLE "ilag"."_page_texts_v" DROP COLUMN "version_team_types_intro";`)
}
