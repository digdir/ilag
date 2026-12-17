import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "ilag"."enum_feedback_category" ADD VALUE 'nytt-team' BEFORE 'annet';
  CREATE TABLE "ilag"."feedback_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"people_id" integer
  );
  
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_team_name" varchar;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_team_owner_id" integer;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_team_lead_id" integer;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_team_team_type_id" integer;
  ALTER TABLE "ilag"."feedback" ADD COLUMN "new_team_description" varchar;
  ALTER TABLE "ilag"."feedback_rels" ADD CONSTRAINT "feedback_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."feedback"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."feedback_rels" ADD CONSTRAINT "feedback_rels_personer_fk" FOREIGN KEY ("people_id") REFERENCES "ilag"."people"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "feedback_rels_order_idx" ON "ilag"."feedback_rels" USING btree ("order");
  CREATE INDEX "feedback_rels_parent_idx" ON "ilag"."feedback_rels" USING btree ("parent_id");
  CREATE INDEX "feedback_rels_path_idx" ON "ilag"."feedback_rels" USING btree ("path");
  CREATE INDEX "feedback_rels_people_id_idx" ON "ilag"."feedback_rels" USING btree ("people_id");
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_new_team_owner_id_people_id_fk" FOREIGN KEY ("new_team_owner_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_new_team_lead_id_people_id_fk" FOREIGN KEY ("new_team_lead_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_new_team_team_type_id_team_types_id_fk" FOREIGN KEY ("new_team_team_type_id") REFERENCES "ilag"."team_types"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "feedback_new_team_new_team_owner_idx" ON "ilag"."feedback" USING btree ("new_team_owner_id");
  CREATE INDEX "feedback_new_team_new_team_lead_idx" ON "ilag"."feedback" USING btree ("new_team_lead_id");
  CREATE INDEX "feedback_new_team_new_team_team_type_idx" ON "ilag"."feedback" USING btree ("new_team_team_type_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."feedback_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ilag"."feedback_rels" CASCADE;
  ALTER TABLE "ilag"."feedback" DROP CONSTRAINT "feedback_new_team_owner_id_people_id_fk";
  
  ALTER TABLE "ilag"."feedback" DROP CONSTRAINT "feedback_new_team_lead_id_people_id_fk";
  
  ALTER TABLE "ilag"."feedback" DROP CONSTRAINT "feedback_new_team_team_type_id_team_types_id_fk";
  
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_feedback_category";
  CREATE TYPE "ilag"."enum_feedback_category" AS ENUM('faktafeil', 'utdatert', 'uklart', 'mangler', 'medlemskap', 'annet');
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE "ilag"."enum_feedback_category" USING "category"::"ilag"."enum_feedback_category";
  DROP INDEX "ilag"."feedback_new_team_new_team_owner_idx";
  DROP INDEX "ilag"."feedback_new_team_new_team_lead_idx";
  DROP INDEX "ilag"."feedback_new_team_new_team_team_type_idx";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_team_name";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_team_owner_id";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_team_lead_id";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_team_team_type_id";
  ALTER TABLE "ilag"."feedback" DROP COLUMN "new_team_description";`)
}
