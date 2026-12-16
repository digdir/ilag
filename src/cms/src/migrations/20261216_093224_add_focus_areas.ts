import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_focus_areas_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__focus_areas_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "ilag"."focus_areas_areas" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"purpose" varchar,
  	"goals" varchar
  );
  
  CREATE TABLE "ilag"."focus_areas" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_status" "ilag"."enum_focus_areas_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_focus_areas_v_version_areas" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"purpose" varchar,
  	"goals" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_focus_areas_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_text" varchar,
  	"version__status" "ilag"."enum__focus_areas_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  ALTER TABLE "ilag"."focus_areas_areas" ADD CONSTRAINT "focus_areas_areas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."focus_areas"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_focus_areas_v_version_areas" ADD CONSTRAINT "_focus_areas_v_version_areas_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_focus_areas_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "focus_areas_areas_order_idx" ON "ilag"."focus_areas_areas" USING btree ("_order");
  CREATE INDEX "focus_areas_areas_parent_id_idx" ON "ilag"."focus_areas_areas" USING btree ("_parent_id");
  CREATE INDEX "focus_areas__status_idx" ON "ilag"."focus_areas" USING btree ("_status");
  CREATE INDEX "_focus_areas_v_version_areas_order_idx" ON "ilag"."_focus_areas_v_version_areas" USING btree ("_order");
  CREATE INDEX "_focus_areas_v_version_areas_parent_id_idx" ON "ilag"."_focus_areas_v_version_areas" USING btree ("_parent_id");
  CREATE INDEX "_focus_areas_v_version_version__status_idx" ON "ilag"."_focus_areas_v" USING btree ("version__status");
  CREATE INDEX "_focus_areas_v_created_at_idx" ON "ilag"."_focus_areas_v" USING btree ("created_at");
  CREATE INDEX "_focus_areas_v_updated_at_idx" ON "ilag"."_focus_areas_v" USING btree ("updated_at");
  CREATE INDEX "_focus_areas_v_latest_idx" ON "ilag"."_focus_areas_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."focus_areas_areas" CASCADE;
  DROP TABLE "ilag"."focus_areas" CASCADE;
  DROP TABLE "ilag"."_focus_areas_v_version_areas" CASCADE;
  DROP TABLE "ilag"."_focus_areas_v" CASCADE;
  DROP TYPE "ilag"."enum_focus_areas_status";
  DROP TYPE "ilag"."enum__focus_areas_v_version_status";`)
}
