import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The link to the tool itself becomes the first of its resources (VK-07,
// VK-08), so it isn't lost when the column goes. The way back can't tell it
// from the other resources and leaves it there.
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "ilag"."tools_resources" r SET "_order" = r."_order" + 1
   FROM "ilag"."tools" t WHERE r."_parent_id" = t."id" AND t."tool_url" IS NOT NULL AND t."tool_url" <> '';
   INSERT INTO "ilag"."tools_resources" ("_order", "_parent_id", "id", "label", "url")
   SELECT 1, "id", substr(md5(random()::text), 1, 24), 'Åpne ' || "name", "tool_url"
   FROM "ilag"."tools" WHERE "tool_url" IS NOT NULL AND "tool_url" <> '';`)

  await db.execute(sql`
   ALTER TABLE "ilag"."tools" DROP COLUMN "tool_url";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."tools" ADD COLUMN "tool_url" varchar;`)
}
