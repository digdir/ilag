import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The entrances on the front page go from a heading, a text and buttons to one
// link each (FS-02, FS-03). The data steps read what is there before the
// generated SQL changes the tables, and put it back in the new shape after.
const TABLES = [
  { entries: '"ilag"."front_page_entries"', links: '"ilag"."front_page_entries_links"' },
  { entries: '"ilag"."_front_page_v_version_entries"', links: '"ilag"."_front_page_v_version_entries_links"' },
]

interface OldEntry {
  id: string
  title: string
  text: string | null
  label: string | null
  href: string | null
}

interface NewEntry {
  id: string
  title: string
  href: string
}

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  const old = await Promise.all(
    TABLES.map(async ({ entries, links }) => {
      const { rows } = await db.execute(sql`
        SELECT e.id::text AS id, e.title, e.text, l.label, l.href FROM ${sql.raw(entries)} e
        LEFT JOIN LATERAL (
          SELECT label, href FROM ${sql.raw(links)} WHERE _parent_id = e.id ORDER BY _order LIMIT 1
        ) l ON true`)
      return rows as unknown as OldEntry[]
    }),
  )

  await db.execute(sql`
   CREATE TYPE "ilag"."enum_front_page_entries_icon" AS ENUM('Buildings3', 'Compass', 'PersonGroup', 'Wrench', 'OpenBook', 'FileText');
  CREATE TYPE "ilag"."enum__front_page_v_version_entries_icon" AS ENUM('Buildings3', 'Compass', 'PersonGroup', 'Wrench', 'OpenBook', 'FileText');
  DROP TABLE "ilag"."front_page_entries_links" CASCADE;
  DROP TABLE "ilag"."_front_page_v_version_entries_links" CASCADE;
  ALTER TABLE "ilag"."front_page_entries" ADD COLUMN "href" varchar;
  ALTER TABLE "ilag"."front_page_entries" ADD COLUMN "icon" "ilag"."enum_front_page_entries_icon" DEFAULT 'Buildings3';
  ALTER TABLE "ilag"."_front_page_v_version_entries" ADD COLUMN "href" varchar;
  ALTER TABLE "ilag"."_front_page_v_version_entries" ADD COLUMN "icon" "ilag"."enum__front_page_v_version_entries_icon" DEFAULT 'Buildings3';`)

  // The first link becomes the card: its label the heading, the old heading and text the text.
  for (const [i, { entries }] of TABLES.entries()) {
    for (const entry of old[i]) {
      if (!entry.href) {
        await db.execute(sql`DELETE FROM ${sql.raw(entries)} WHERE id::text = ${entry.id}`)
        continue
      }
      const text = [entry.title, entry.text].filter(Boolean).join(' ')
      await db.execute(sql`
        UPDATE ${sql.raw(entries)} SET title = ${entry.label ?? entry.title}, text = ${text}, href = ${entry.href}
        WHERE id::text = ${entry.id}`)
    }
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  const cards = await Promise.all(
    TABLES.map(async ({ entries }) => {
      const { rows } = await db.execute(sql`SELECT id::text AS id, title, href FROM ${sql.raw(entries)}`)
      return rows as unknown as NewEntry[]
    }),
  )

  await db.execute(sql`
   CREATE TABLE "ilag"."front_page_entries_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "ilag"."_front_page_v_version_entries_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "ilag"."front_page_entries_links" ADD CONSTRAINT "front_page_entries_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."front_page_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_front_page_v_version_entries_links" ADD CONSTRAINT "_front_page_v_version_entries_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_front_page_v_version_entries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "front_page_entries_links_order_idx" ON "ilag"."front_page_entries_links" USING btree ("_order");
  CREATE INDEX "front_page_entries_links_parent_id_idx" ON "ilag"."front_page_entries_links" USING btree ("_parent_id");
  CREATE INDEX "_front_page_v_version_entries_links_order_idx" ON "ilag"."_front_page_v_version_entries_links" USING btree ("_order");
  CREATE INDEX "_front_page_v_version_entries_links_parent_id_idx" ON "ilag"."_front_page_v_version_entries_links" USING btree ("_parent_id");
  ALTER TABLE "ilag"."front_page_entries" DROP COLUMN "href";
  ALTER TABLE "ilag"."front_page_entries" DROP COLUMN "icon";
  ALTER TABLE "ilag"."_front_page_v_version_entries" DROP COLUMN "href";
  ALTER TABLE "ilag"."_front_page_v_version_entries" DROP COLUMN "icon";
  DROP TYPE "ilag"."enum_front_page_entries_icon";
  DROP TYPE "ilag"."enum__front_page_v_version_entries_icon";`)

  // Each card becomes an entrance with one link, its heading as the link text.
  const [main, versions] = cards
  for (const card of main.filter((c) => c.href)) {
    await db.execute(sql`
      INSERT INTO "ilag"."front_page_entries_links" (_order, _parent_id, id, label, href)
      VALUES (1, ${card.id}, substr(md5(random()::text), 1, 24), ${card.title}, ${card.href})`)
  }
  for (const card of versions.filter((c) => c.href)) {
    await db.execute(sql`
      INSERT INTO "ilag"."_front_page_v_version_entries_links" (_order, _parent_id, label, href)
      VALUES (1, ${Number(card.id)}, ${card.title}, ${card.href})`)
  }
}
