import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."governance_foundation_goals" ADD COLUMN "summary" varchar;
  ALTER TABLE "ilag"."governance_foundation" ADD COLUMN "notice" varchar;
  ALTER TABLE "ilag"."_governance_foundation_v_version_goals" ADD COLUMN "summary" varchar;
  ALTER TABLE "ilag"."_governance_foundation_v" ADD COLUMN "version_notice" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."governance_foundation_goals" DROP COLUMN "summary";
  ALTER TABLE "ilag"."governance_foundation" DROP COLUMN "notice";
  ALTER TABLE "ilag"."_governance_foundation_v_version_goals" DROP COLUMN "summary";
  ALTER TABLE "ilag"."_governance_foundation_v" DROP COLUMN "version_notice";`)
}
