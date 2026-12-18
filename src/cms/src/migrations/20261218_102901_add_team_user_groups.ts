import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_teams_user_groups" AS ENUM('offentleg-sektor', 'innbyggarar', 'naeringslivet', 'frivillig-sektor', 'interne');
  CREATE TYPE "ilag"."enum_feedback_new_team_user_groups" AS ENUM('offentleg-sektor', 'innbyggarar', 'naeringslivet', 'frivillig-sektor', 'interne');
  CREATE TABLE "ilag"."teams_user_groups" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "ilag"."enum_teams_user_groups",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "ilag"."feedback_new_team_user_groups" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "ilag"."enum_feedback_new_team_user_groups",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "ilag"."teams_user_groups" ADD CONSTRAINT "teams_user_groups_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."feedback_new_team_user_groups" ADD CONSTRAINT "feedback_new_team_user_groups_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."feedback"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "teams_user_groups_order_idx" ON "ilag"."teams_user_groups" USING btree ("order");
  CREATE INDEX "teams_user_groups_parent_idx" ON "ilag"."teams_user_groups" USING btree ("parent_id");
  CREATE INDEX "feedback_new_team_user_groups_order_idx" ON "ilag"."feedback_new_team_user_groups" USING btree ("order");
  CREATE INDEX "feedback_new_team_user_groups_parent_idx" ON "ilag"."feedback_new_team_user_groups" USING btree ("parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."teams_user_groups" CASCADE;
  DROP TABLE "ilag"."feedback_new_team_user_groups" CASCADE;
  DROP TYPE "ilag"."enum_teams_user_groups";
  DROP TYPE "ilag"."enum_feedback_new_team_user_groups";`)
}
