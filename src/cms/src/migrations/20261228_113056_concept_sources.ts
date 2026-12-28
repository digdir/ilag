import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The sources of the concepts already registered, from the ilag 2.0 design.
const SOURCES: Record<string, string[]> = {
  Rammeverk: ['ilag'],
  Team: ['ilag'],
  Enhet: ['ilag'],
  Leveranse: ['ilag'],
  Teammandat: ['ilag'],
  Teamkontrakt: ['team-agile'],
  RAMO: ['ilag'],
  OKR: ['ilag', 'produktveilederen'],
  'Innsatsområde': ['digdir-2-0'],
  'Tverrgående team': ['digdir-2-0'],
  'Porteføljestyret': ['digdir-2-0'],
  'Tight-loose-tight': ['ilag', 'produktveilederen'],
  Produkteier: ['produktveilederen'],
  Retrospektiv: ['smidige-begreper', 'produktveilederen'],
  Produkttrio: ['produktveilederen'],
  'Teknisk gjeld': ['produktveilederen'],
  'Smidig styring': ['produktveilederen'],
  Produktorganisering: ['produktveilederen'],
  Helsesjekk: ['produktveilederen'],
  Kanban: ['smidige-begreper'],
  Sprint: ['smidige-begreper', 'produktveilederen'],
}

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_concepts_sources" AS ENUM('ilag', 'digdir-2-0', 'team-agile', 'prosjektveiviseren', 'smidige-begreper', 'produktveilederen');
  CREATE TABLE "ilag"."concepts_sources" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "ilag"."enum_concepts_sources",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "ilag"."concepts_sources" ADD CONSTRAINT "concepts_sources_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."concepts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "concepts_sources_order_idx" ON "ilag"."concepts_sources" USING btree ("order");
  CREATE INDEX "concepts_sources_parent_idx" ON "ilag"."concepts_sources" USING btree ("parent_id");
  ALTER TABLE "ilag"."concepts" DROP COLUMN "source_url";`)

  for (const [name, sources] of Object.entries(SOURCES)) {
    for (const [index, source] of sources.entries()) {
      await db.execute(sql`
        INSERT INTO "ilag"."concepts_sources" ("order", "parent_id", "value")
        SELECT ${index + 1}, "id", ${source}::"ilag"."enum_concepts_sources" FROM "ilag"."concepts" WHERE "name" = ${name}`)
    }
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."concepts_sources" CASCADE;
  ALTER TABLE "ilag"."concepts" ADD COLUMN "source_url" varchar;
  DROP TYPE "ilag"."enum_concepts_sources";`)
}
