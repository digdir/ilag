import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ilag"."page_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"principles_intro" varchar,
  	"teams_intro" varchar,
  	"units_intro" varchar,
  	"roles_intro" varchar,
  	"people_intro" varchar,
  	"tools_intro" varchar,
  	"concepts_intro" varchar,
  	"wizard_intro" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_page_texts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_principles_intro" varchar,
  	"version_teams_intro" varchar,
  	"version_units_intro" varchar,
  	"version_roles_intro" varchar,
  	"version_people_intro" varchar,
  	"version_tools_intro" varchar,
  	"version_concepts_intro" varchar,
  	"version_wizard_intro" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE INDEX "_page_texts_v_created_at_idx" ON "ilag"."_page_texts_v" USING btree ("created_at");
  CREATE INDEX "_page_texts_v_updated_at_idx" ON "ilag"."_page_texts_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."page_texts" CASCADE;
  DROP TABLE "ilag"."_page_texts_v" CASCADE;`)
}
