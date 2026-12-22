import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas_areas" ADD COLUMN "responsible_id" integer;
  ALTER TABLE "ilag"."_focus_areas_v_version_areas" ADD COLUMN "responsible_id" integer;
  ALTER TABLE "ilag"."focus_areas_areas" ADD CONSTRAINT "focus_areas_areas_responsible_id_people_id_fk" FOREIGN KEY ("responsible_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_focus_areas_v_version_areas" ADD CONSTRAINT "_focus_areas_v_version_areas_responsible_id_people_id_fk" FOREIGN KEY ("responsible_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "focus_areas_areas_responsible_idx" ON "ilag"."focus_areas_areas" USING btree ("responsible_id");
  CREATE INDEX "_focus_areas_v_version_areas_responsible_idx" ON "ilag"."_focus_areas_v_version_areas" USING btree ("responsible_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."focus_areas_areas" DROP CONSTRAINT "focus_areas_areas_responsible_id_people_id_fk";
  
  ALTER TABLE "ilag"."_focus_areas_v_version_areas" DROP CONSTRAINT "_focus_areas_v_version_areas_responsible_id_people_id_fk";
  
  DROP INDEX "ilag"."focus_areas_areas_responsible_idx";
  DROP INDEX "ilag"."_focus_areas_v_version_areas_responsible_idx";
  ALTER TABLE "ilag"."focus_areas_areas" DROP COLUMN "responsible_id";
  ALTER TABLE "ilag"."_focus_areas_v_version_areas" DROP COLUMN "responsible_id";`)
}
