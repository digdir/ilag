import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."portfolio_management_model_levels" CASCADE;
  DROP TABLE "ilag"."_portfolio_management_v_version_model_levels" CASCADE;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level1_level" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level1_prioritizes" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level1_title" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level1_points" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level2_level" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level2_prioritizes" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level2_title" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level2_points" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level3_level" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level3_prioritizes" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level3_title" varchar;
  ALTER TABLE "ilag"."portfolio_management" ADD COLUMN "model_level3_points" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level1_level" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level1_prioritizes" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level1_title" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level1_points" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level2_level" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level2_prioritizes" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level2_title" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level2_points" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level3_level" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level3_prioritizes" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level3_title" varchar;
  ALTER TABLE "ilag"."_portfolio_management_v" ADD COLUMN "version_model_level3_points" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ilag"."portfolio_management_model_levels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"level" varchar,
  	"prioritizes" varchar,
  	"title" varchar,
  	"points" varchar
  );
  
  CREATE TABLE "ilag"."_portfolio_management_v_version_model_levels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"level" varchar,
  	"prioritizes" varchar,
  	"title" varchar,
  	"points" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "ilag"."portfolio_management_model_levels" ADD CONSTRAINT "portfolio_management_model_levels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."portfolio_management"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_portfolio_management_v_version_model_levels" ADD CONSTRAINT "_portfolio_management_v_version_model_levels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_portfolio_management_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "portfolio_management_model_levels_order_idx" ON "ilag"."portfolio_management_model_levels" USING btree ("_order");
  CREATE INDEX "portfolio_management_model_levels_parent_id_idx" ON "ilag"."portfolio_management_model_levels" USING btree ("_parent_id");
  CREATE INDEX "_portfolio_management_v_version_model_levels_order_idx" ON "ilag"."_portfolio_management_v_version_model_levels" USING btree ("_order");
  CREATE INDEX "_portfolio_management_v_version_model_levels_parent_id_idx" ON "ilag"."_portfolio_management_v_version_model_levels" USING btree ("_parent_id");
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level1_level";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level1_prioritizes";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level1_title";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level1_points";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level2_level";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level2_prioritizes";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level2_title";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level2_points";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level3_level";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level3_prioritizes";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level3_title";
  ALTER TABLE "ilag"."portfolio_management" DROP COLUMN "model_level3_points";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level1_level";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level1_prioritizes";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level1_title";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level1_points";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level2_level";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level2_prioritizes";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level2_title";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level2_points";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level3_level";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level3_prioritizes";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level3_title";
  ALTER TABLE "ilag"."_portfolio_management_v" DROP COLUMN "version_model_level3_points";`)
}
