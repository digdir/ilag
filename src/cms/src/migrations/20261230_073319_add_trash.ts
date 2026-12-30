import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "ilag"."enum_payload_jobs_log_task_slug" ADD VALUE 'purgeTrash';
  ALTER TYPE "ilag"."enum_payload_jobs_task_slug" ADD VALUE 'purgeTrash';
  ALTER TABLE "ilag"."principles" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."teams" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."tools" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."concepts" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."team_type_wizard_questions" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."locations" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."roles" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "ilag"."media" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  CREATE INDEX "principles_deleted_at_idx" ON "ilag"."principles" USING btree ("deleted_at");
  CREATE INDEX "teams_deleted_at_idx" ON "ilag"."teams" USING btree ("deleted_at");
  CREATE INDEX "tools_deleted_at_idx" ON "ilag"."tools" USING btree ("deleted_at");
  CREATE INDEX "concepts_deleted_at_idx" ON "ilag"."concepts" USING btree ("deleted_at");
  CREATE INDEX "team_type_wizard_questions_deleted_at_idx" ON "ilag"."team_type_wizard_questions" USING btree ("deleted_at");
  CREATE INDEX "locations_deleted_at_idx" ON "ilag"."locations" USING btree ("deleted_at");
  CREATE INDEX "roles_deleted_at_idx" ON "ilag"."roles" USING btree ("deleted_at");
  CREATE INDEX "media_deleted_at_idx" ON "ilag"."media" USING btree ("deleted_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "ilag"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'importUnits', 'importPeople', 'removeOldPeopleFiles');
  ALTER TABLE "ilag"."payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "ilag"."enum_payload_jobs_log_task_slug" USING "task_slug"::"ilag"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "ilag"."payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_payload_jobs_task_slug";
  CREATE TYPE "ilag"."enum_payload_jobs_task_slug" AS ENUM('inline', 'importUnits', 'importPeople', 'removeOldPeopleFiles');
  ALTER TABLE "ilag"."payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "ilag"."enum_payload_jobs_task_slug" USING "task_slug"::"ilag"."enum_payload_jobs_task_slug";
  DROP INDEX "ilag"."principles_deleted_at_idx";
  DROP INDEX "ilag"."teams_deleted_at_idx";
  DROP INDEX "ilag"."tools_deleted_at_idx";
  DROP INDEX "ilag"."concepts_deleted_at_idx";
  DROP INDEX "ilag"."team_type_wizard_questions_deleted_at_idx";
  DROP INDEX "ilag"."locations_deleted_at_idx";
  DROP INDEX "ilag"."roles_deleted_at_idx";
  DROP INDEX "ilag"."media_deleted_at_idx";
  ALTER TABLE "ilag"."principles" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."teams" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."tools" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."concepts" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."team_type_wizard_questions" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."locations" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."roles" DROP COLUMN "deleted_at";
  ALTER TABLE "ilag"."media" DROP COLUMN "deleted_at";`)
}
