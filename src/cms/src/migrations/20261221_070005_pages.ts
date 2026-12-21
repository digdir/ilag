import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The intros move from the global «Sidetekster» to an entry per page (NF-15,
// ADR-0015), and every page gets an entry. The data steps read what is there
// before the generated SQL changes the tables, and put it back in the new shape
// after. The pages as they were when this was written, not PAGES, which may
// change later.
const PAGES = [
  ['forside', 'Forside', null],
  ['prinsipper', 'Prinsipper', 'principles'],
  ['styringsfundament', 'Styringsfundament', null],
  ['portefolje', 'Porteføljestyring', null],
  ['team', 'Teamoversikt', 'teams'],
  ['teamtyper', 'Teamtyper', 'team_types'],
  ['linjeorganisasjon', 'Linjeorganisasjon', 'units'],
  ['innsatsomrader', 'Innsatsområder', null],
  ['roller', 'Roller', 'roles'],
  ['folk', 'Folk', 'people'],
  ['verktoykasse', 'Verktøykasse', 'tools'],
  ['begreper', 'Begreper', 'concepts'],
  ['veiviser', 'Veiviser for arbeidsform', 'wizard'],
  ['personvernerklaering', 'Personvernerklæring', null],
  ['tilgjengelighetserklaering', 'Tilgjengelighetserklæring', null],
] as const

type Intros = Record<string, string | null>

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  const { rows } = await db.execute(sql`SELECT * FROM "ilag"."page_texts" LIMIT 1`)
  const old = (rows[0] ?? {}) as Intros

  await db.execute(sql`
   CREATE TYPE "ilag"."enum_pages_key" AS ENUM('forside', 'prinsipper', 'styringsfundament', 'portefolje', 'team', 'teamtyper', 'linjeorganisasjon', 'innsatsomrader', 'roller', 'folk', 'verktoykasse', 'begreper', 'veiviser', 'personvernerklaering', 'tilgjengelighetserklaering');
  CREATE TYPE "ilag"."enum__pages_v_version_key" AS ENUM('forside', 'prinsipper', 'styringsfundament', 'portefolje', 'team', 'teamtyper', 'linjeorganisasjon', 'innsatsomrader', 'roller', 'folk', 'verktoykasse', 'begreper', 'veiviser', 'personvernerklaering', 'tilgjengelighetserklaering');
  CREATE TABLE "ilag"."pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" "ilag"."enum_pages_key" NOT NULL,
  	"title" varchar NOT NULL,
  	"content_owner_id" integer,
  	"intro" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_key" "ilag"."enum__pages_v_version_key" NOT NULL,
  	"version_title" varchar NOT NULL,
  	"version_content_owner_id" integer,
  	"version_intro" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "ilag"."page_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ilag"."_page_texts_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ilag"."page_texts" CASCADE;
  DROP TABLE "ilag"."_page_texts_v" CASCADE;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD COLUMN "pages_id" integer;
  ALTER TABLE "ilag"."pages" ADD CONSTRAINT "pages_content_owner_id_people_id_fk" FOREIGN KEY ("content_owner_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_pages_v" ADD CONSTRAINT "_pages_v_version_content_owner_id_people_id_fk" FOREIGN KEY ("version_content_owner_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "pages_key_idx" ON "ilag"."pages" USING btree ("key");
  CREATE INDEX "pages_content_owner_idx" ON "ilag"."pages" USING btree ("content_owner_id");
  CREATE INDEX "pages_updated_at_idx" ON "ilag"."pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "ilag"."pages" USING btree ("created_at");
  CREATE INDEX "_pages_v_parent_idx" ON "ilag"."_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version_key_idx" ON "ilag"."_pages_v" USING btree ("version_key");
  CREATE INDEX "_pages_v_version_version_content_owner_idx" ON "ilag"."_pages_v" USING btree ("version_content_owner_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "ilag"."_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "ilag"."_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_created_at_idx" ON "ilag"."_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "ilag"."_pages_v" USING btree ("updated_at");
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sider_fk" FOREIGN KEY ("pages_id") REFERENCES "ilag"."pages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("pages_id");`)

  for (const [key, title, field] of PAGES) {
    const intro = field ? (old[`${field}_intro`] ?? null) : null
    await db.execute(sql`INSERT INTO "ilag"."pages" ("key", "title", "intro") VALUES (${key}, ${title}, ${intro})`)
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  const { rows } = await db.execute(sql`SELECT key::text AS key, intro FROM "ilag"."pages"`)
  const intros = Object.fromEntries((rows as unknown as { key: string; intro: string | null }[]).map((r) => [r.key, r.intro]))

  await db.execute(sql`
   CREATE TABLE "ilag"."page_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"principles_intro" varchar,
  	"teams_intro" varchar,
  	"team_types_intro" varchar,
  	"units_intro" varchar,
  	"roles_intro" varchar,
  	"people_intro" varchar,
  	"tools_intro" varchar,
  	"concepts_intro" varchar,
  	"wizard_intro" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_page_texts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_principles_intro" varchar,
  	"version_teams_intro" varchar,
  	"version_team_types_intro" varchar,
  	"version_units_intro" varchar,
  	"version_roles_intro" varchar,
  	"version_people_intro" varchar,
  	"version_tools_intro" varchar,
  	"version_concepts_intro" varchar,
  	"version_wizard_intro" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "ilag"."pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ilag"."_pages_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ilag"."pages" CASCADE;
  DROP TABLE "ilag"."_pages_v" CASCADE;
  ALTER TABLE "ilag"."payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sider_fk";
  
  DROP INDEX "ilag"."payload_locked_documents_rels_pages_id_idx";
  CREATE INDEX "_page_texts_v_created_at_idx" ON "ilag"."_page_texts_v" USING btree ("created_at");
  CREATE INDEX "_page_texts_v_updated_at_idx" ON "ilag"."_page_texts_v" USING btree ("updated_at");
  ALTER TABLE "ilag"."payload_locked_documents_rels" DROP COLUMN "pages_id";
  DROP TYPE "ilag"."enum_pages_key";
  DROP TYPE "ilag"."enum__pages_v_version_key";`)

  const columns = PAGES.flatMap(([key, , field]) => (field ? [[`${field}_intro`, intros[key] ?? null] as const] : []))
  await db.execute(sql`
    INSERT INTO "ilag"."page_texts" (${sql.join(columns.map(([c]) => sql.identifier(c)), sql`, `)}, "updated_at", "created_at")
    VALUES (${sql.join(columns.map(([, v]) => sql`${v}`), sql`, `)}, now(), now())
  `)
}
