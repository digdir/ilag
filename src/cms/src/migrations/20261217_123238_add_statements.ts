import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_privacy_statement_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__privacy_statement_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum_accessibility_statement_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__accessibility_statement_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "ilag"."privacy_statement" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_status" "ilag"."enum_privacy_statement_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_privacy_statement_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_text" varchar,
  	"version__status" "ilag"."enum__privacy_statement_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "ilag"."accessibility_statement" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_status" "ilag"."enum_accessibility_statement_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_accessibility_statement_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_text" varchar,
  	"version__status" "ilag"."enum__accessibility_statement_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE INDEX "privacy_statement__status_idx" ON "ilag"."privacy_statement" USING btree ("_status");
  CREATE INDEX "_privacy_statement_v_version_version__status_idx" ON "ilag"."_privacy_statement_v" USING btree ("version__status");
  CREATE INDEX "_privacy_statement_v_created_at_idx" ON "ilag"."_privacy_statement_v" USING btree ("created_at");
  CREATE INDEX "_privacy_statement_v_updated_at_idx" ON "ilag"."_privacy_statement_v" USING btree ("updated_at");
  CREATE INDEX "_privacy_statement_v_latest_idx" ON "ilag"."_privacy_statement_v" USING btree ("latest");
  CREATE INDEX "accessibility_statement__status_idx" ON "ilag"."accessibility_statement" USING btree ("_status");
  CREATE INDEX "_accessibility_statement_v_version_version__status_idx" ON "ilag"."_accessibility_statement_v" USING btree ("version__status");
  CREATE INDEX "_accessibility_statement_v_created_at_idx" ON "ilag"."_accessibility_statement_v" USING btree ("created_at");
  CREATE INDEX "_accessibility_statement_v_updated_at_idx" ON "ilag"."_accessibility_statement_v" USING btree ("updated_at");
  CREATE INDEX "_accessibility_statement_v_latest_idx" ON "ilag"."_accessibility_statement_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."privacy_statement" CASCADE;
  DROP TABLE "ilag"."_privacy_statement_v" CASCADE;
  DROP TABLE "ilag"."accessibility_statement" CASCADE;
  DROP TABLE "ilag"."_accessibility_statement_v" CASCADE;
  DROP TYPE "ilag"."enum_privacy_statement_status";
  DROP TYPE "ilag"."enum__privacy_statement_v_version_status";
  DROP TYPE "ilag"."enum_accessibility_statement_status";
  DROP TYPE "ilag"."enum__accessibility_statement_v_version_status";`)
}
