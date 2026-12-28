import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // The old choices are now general feedback, with the choice kept as the subject.
  const { rows } = await db.execute(sql`
    SELECT "id", "category" FROM "ilag"."feedback" WHERE "category" IN ('faktafeil', 'utdatert', 'uklart', 'mangler')`)
  await db.execute(sql`
    UPDATE "ilag"."feedback" SET "category" = 'annet' WHERE "category" IN ('faktafeil', 'utdatert', 'uklart', 'mangler')`)

  await db.execute(sql`
   ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE text;
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DEFAULT 'annet'::text;
  DROP TYPE "ilag"."enum_feedback_category";
  CREATE TYPE "ilag"."enum_feedback_category" AS ENUM('annet', 'medlemskap', 'nytt-team', 'nytt-verktoy');
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DEFAULT 'annet'::"ilag"."enum_feedback_category";
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE "ilag"."enum_feedback_category" USING "category"::"ilag"."enum_feedback_category";
  ALTER TABLE "ilag"."feedback" ADD COLUMN "subject" varchar;`)

  const labels: Record<string, string> = {
    faktafeil: 'Faktafeil',
    utdatert: 'Utdatert',
    uklart: 'Uklart',
    mangler: 'Mangler',
  }
  for (const { id, category } of rows) {
    await db.execute(sql`UPDATE "ilag"."feedback" SET "subject" = ${labels[String(category)]} WHERE "id" = ${id}`)
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  // The default uses the type that is dropped below.
  await db.execute(sql`ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" DROP DEFAULT`)
  await db.execute(sql`
   ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_feedback_category";
  CREATE TYPE "ilag"."enum_feedback_category" AS ENUM('faktafeil', 'utdatert', 'uklart', 'mangler', 'medlemskap', 'nytt-team', 'nytt-verktoy', 'annet');
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" SET DATA TYPE "ilag"."enum_feedback_category" USING "category"::"ilag"."enum_feedback_category";
  ALTER TABLE "ilag"."feedback" ALTER COLUMN "category" DROP DEFAULT;
  ALTER TABLE "ilag"."feedback" DROP COLUMN "subject";`)
}
