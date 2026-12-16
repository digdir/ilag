import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."tools" ADD COLUMN "responsible_id" integer;
  ALTER TABLE "ilag"."tools" ADD CONSTRAINT "tools_responsible_id_people_id_fk" FOREIGN KEY ("responsible_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tools_responsible_idx" ON "ilag"."tools" USING btree ("responsible_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."tools" DROP CONSTRAINT "tools_responsible_id_people_id_fk";
  
  DROP INDEX "ilag"."tools_responsible_idx";
  ALTER TABLE "ilag"."tools" DROP COLUMN "responsible_id";`)
}
