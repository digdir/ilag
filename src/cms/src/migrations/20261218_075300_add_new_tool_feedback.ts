import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_feedback_new_tool_tool_type" AS ENUM('mal', 'metode', 'veileder', 'verktoy');
  ALTER TYPE "ilag"."enum_feedback_category" ADD VALUE 'nytt-verktoy' BEFORE 'annet';
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_tool_name" varchar;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_tool_tool_type" "ilag"."enum_feedback_new_tool_tool_type";
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_tool_description" varchar;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_tool_responsible_id" integer;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_tool_url" varchar;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_new_tool_responsible_id_people_id_fk" FOREIGN KEY ("new_tool_responsible_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "feedback_new_tool_new_tool_responsible_idx" ON "ilag"."feedback" USING btree ("new_tool_responsible_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."feedback" DROP CONSTRAINT "feedback_new_tool_responsible_id_people_id_fk";
  
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_feedback_category";
  CREATE TYPE "ilag"."enum_feedback_category" AS ENUM('faktafeil', 'utdatert', 'uklart', 'mangler', 'medlemskap', 'nytt-team', 'annet');
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE "ilag"."enum_feedback_category" USING "category"::"ilag"."enum_feedback_category";
  DROP INDEX "ilag"."feedback_new_tool_new_tool_responsible_idx";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_tool_name";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_tool_tool_type";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_tool_description";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_tool_responsible_id";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_tool_url";
  DROP TYPE "ilag"."enum_feedback_new_tool_tool_type";`)
}
