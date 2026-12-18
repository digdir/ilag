import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'
import { generateNKeysBetween } from 'payload/shared'

// The user groups in the styringsfundament go from the first list in «Våre
// brukarar» to a collection of their own, which teams choose from (TO-14).
// The list's points become the user groups, in its order, and the list leaves
// the text, in the published styringsfundament and its latest draft. The way
// back puts the list back at the start of the text.

/** The points of the text's first list, and the text without it. */
const splitFirstList = (text: string): { names: string[]; rest: string } => {
  const lines = text.split('\n')
  const isPoint = (line: string) => /^\s*[-*+]\s+\S/.test(line)
  const start = lines.findIndex(isPoint)
  if (start === -1) return { names: [], rest: text }
  let end = start
  while (end < lines.length && isPoint(lines[end])) end++
  const names = lines.slice(start, end).map((line) => line.replace(/^\s*[-*+]\s+/, '').trim())
  const rest = [...lines.slice(0, start), ...lines.slice(end)].join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return { names, rest }
}

const textColumns = [
  { table: 'governance_foundation', column: 'audiences', where: sql`true` },
  { table: '_governance_foundation_v', column: 'version_audiences', where: sql`latest` },
]

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ilag"."user_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "ilag"."teams_rels" ADD COLUMN "user_groups_id" integer;
  ALTER TABLE "ilag"."feedback_rels" ADD COLUMN "user_groups_id" integer;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD COLUMN "user_groups_id" integer;
  CREATE INDEX "user_groups__order_idx" ON "ilag"."user_groups" USING btree ("_order");
  CREATE UNIQUE INDEX "user_groups_name_idx" ON "ilag"."user_groups" USING btree ("name");
  CREATE INDEX "user_groups_updated_at_idx" ON "ilag"."user_groups" USING btree ("updated_at");
  CREATE INDEX "user_groups_created_at_idx" ON "ilag"."user_groups" USING btree ("created_at");
  ALTER TABLE "ilag"."teams_rels" ADD CONSTRAINT "teams_rels_brukergrupper_fk" FOREIGN KEY ("user_groups_id") REFERENCES "ilag"."user_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."feedback_rels" ADD CONSTRAINT "feedback_rels_brukergrupper_fk" FOREIGN KEY ("user_groups_id") REFERENCES "ilag"."user_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brukergrupper_fk" FOREIGN KEY ("user_groups_id") REFERENCES "ilag"."user_groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "teams_rels_user_groups_id_idx" ON "ilag"."teams_rels" USING btree ("user_groups_id");
  CREATE INDEX "feedback_rels_user_groups_id_idx" ON "ilag"."feedback_rels" USING btree ("user_groups_id");
  CREATE INDEX "payload_locked_documents_rels_user_groups_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("user_groups_id");`)

  const names: string[] = []
  for (const { table, column, where } of textColumns) {
    const { rows } = await db.execute(
      sql`SELECT id, ${sql.identifier(column)} AS text FROM "ilag".${sql.identifier(table)} WHERE ${where}`,
    )
    for (const row of rows as { id: number; text: string | null }[]) {
      if (!row.text) continue
      const split = splitFirstList(row.text)
      for (const name of split.names) if (!names.includes(name)) names.push(name)
      await db.execute(
        sql`UPDATE "ilag".${sql.identifier(table)} SET ${sql.identifier(column)} = ${split.rest || null} WHERE id = ${row.id}`,
      )
    }
  }
  const keys = generateNKeysBetween(null, null, names.length)
  for (const [i, name] of names.entries()) {
    await db.execute(sql`INSERT INTO "ilag"."user_groups" ("_order", "name") VALUES (${keys[i]}, ${name})`)
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  const { rows } = await db.execute(sql`SELECT name FROM "ilag"."user_groups" ORDER BY _order`)
  const list = (rows as { name: string }[]).map(({ name }) => `- ${name}`).join('\n')
  if (list) {
    for (const { table, column, where } of textColumns) {
      const text = sql.identifier(column)
      await db.execute(
        sql`UPDATE "ilag".${sql.identifier(table)} SET ${text} = ${list} || COALESCE(${'\n\n'} || NULLIF(${text}, ''), '') WHERE ${where}`,
      )
    }
  }
  await db.execute(sql`
   ALTER TABLE "ilag"."user_groups" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ilag"."user_groups" CASCADE;
  ALTER TABLE "ilag"."teams_rels" DROP CONSTRAINT "teams_rels_brukergrupper_fk";
  
  ALTER TABLE "ilag"."feedback_rels" DROP CONSTRAINT "feedback_rels_brukergrupper_fk";
  
  ALTER TABLE "ilag"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_brukergrupper_fk";
  
  DROP INDEX "ilag"."teams_rels_user_groups_id_idx";
  DROP INDEX "ilag"."feedback_rels_user_groups_id_idx";
  DROP INDEX "ilag"."payload_locked_documents_rels_user_groups_id_idx";
  ALTER TABLE "ilag"."teams_rels" DROP COLUMN "user_groups_id";
  ALTER TABLE "ilag"."feedback_rels" DROP COLUMN "user_groups_id";
  ALTER TABLE "ilag"."payload_locked_documents_rels" DROP COLUMN "user_groups_id";`)
}
