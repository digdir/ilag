import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_portfolio_management_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__portfolio_management_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "ilag"."portfolio_management_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar,
  	"description" varchar
  );
  
  CREATE TABLE "ilag"."portfolio_management" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_status" "ilag"."enum_portfolio_management_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_portfolio_management_v_version_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar,
  	"description" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_portfolio_management_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_text" varchar,
  	"version__status" "ilag"."enum__portfolio_management_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  ALTER TABLE "ilag"."portfolio_management_links" ADD CONSTRAINT "portfolio_management_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."portfolio_management"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_portfolio_management_v_version_links" ADD CONSTRAINT "_portfolio_management_v_version_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_portfolio_management_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "portfolio_management_links_order_idx" ON "ilag"."portfolio_management_links" USING btree ("_order");
  CREATE INDEX "portfolio_management_links_parent_id_idx" ON "ilag"."portfolio_management_links" USING btree ("_parent_id");
  CREATE INDEX "portfolio_management__status_idx" ON "ilag"."portfolio_management" USING btree ("_status");
  CREATE INDEX "_portfolio_management_v_version_links_order_idx" ON "ilag"."_portfolio_management_v_version_links" USING btree ("_order");
  CREATE INDEX "_portfolio_management_v_version_links_parent_id_idx" ON "ilag"."_portfolio_management_v_version_links" USING btree ("_parent_id");
  CREATE INDEX "_portfolio_management_v_version_version__status_idx" ON "ilag"."_portfolio_management_v" USING btree ("version__status");
  CREATE INDEX "_portfolio_management_v_created_at_idx" ON "ilag"."_portfolio_management_v" USING btree ("created_at");
  CREATE INDEX "_portfolio_management_v_updated_at_idx" ON "ilag"."_portfolio_management_v" USING btree ("updated_at");
  CREATE INDEX "_portfolio_management_v_latest_idx" ON "ilag"."_portfolio_management_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."portfolio_management_links" CASCADE;
  DROP TABLE "ilag"."portfolio_management" CASCADE;
  DROP TABLE "ilag"."_portfolio_management_v_version_links" CASCADE;
  DROP TABLE "ilag"."_portfolio_management_v" CASCADE;
  DROP TYPE "ilag"."enum_portfolio_management_status";
  DROP TYPE "ilag"."enum__portfolio_management_v_version_status";`)
}
