import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "ilag"."enum_principles_area" ADD VALUE 'team' BEFORE 'ledelse';
  DROP INDEX "ilag"."principles_number_idx";
  CREATE UNIQUE INDEX "area_number_idx" ON "ilag"."principles" USING btree ("area","number");`)
  // Number the principles within their area, in the order they had. Through
  // negative numbers, so no two collide on the way.
  await db.execute(sql`
   UPDATE "ilag"."principles" p SET "number" = -r.n
   FROM (SELECT "id", row_number() OVER (PARTITION BY "area" ORDER BY "number") AS n FROM "ilag"."principles") r
   WHERE p."id" = r."id";
  UPDATE "ilag"."principles" SET "number" = -"number";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // Number the principles across all areas again, area by area, and move
  // those in Team to Alle i Digdir.
  await db.execute(sql`
   UPDATE "ilag"."principles" p SET "number" = -r.n
   FROM (SELECT "id", row_number() OVER (ORDER BY "area", "number") AS n FROM "ilag"."principles") r
   WHERE p."id" = r."id";
  UPDATE "ilag"."principles" SET "number" = -"number";
  UPDATE "ilag"."principles" SET "area" = 'felles' WHERE "area" = 'team';`)
  await db.execute(sql`
   ALTER TABLE "ilag"."principles" ALTER COLUMN "area" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_principles_area";
  CREATE TYPE "ilag"."enum_principles_area" AS ENUM('felles', 'ledelse', 'arkitektur');
  ALTER TABLE "ilag"."principles" ALTER COLUMN "area" SET DATA TYPE "ilag"."enum_principles_area" USING "area"::"ilag"."enum_principles_area";
  DROP INDEX "ilag"."area_number_idx";
  CREATE UNIQUE INDEX "principles_number_idx" ON "ilag"."principles" USING btree ("number");`)
}
