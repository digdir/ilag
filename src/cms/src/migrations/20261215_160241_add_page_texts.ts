import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "ilag"."page_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"principles_intro" varchar DEFAULT 'Grunnleggende prinsipper vi etterstreber å leve etter i hverdagen – når vi leder og når vi jobber sammen for å levere.',
  	"teams_intro" varchar DEFAULT 'Alle team og grupperinger i Digdir, hva de leverer og hvorfor de finnes. Team registrerer og vedlikeholder informasjonen selv.',
  	"units_intro" varchar DEFAULT 'Bestemme hvilke fagmiljøer og ressurser Digdir trenger, og hvordan vi skal utvikle og forvalte dem.',
  	"roles_intro" varchar DEFAULT 'Rollene er beskrevet etter RAMO: rolle, ansvar, myndighet og oppgaver. Når rammene er klare, blir det lettere å samarbeide og enklere å ta gode beslutninger.',
  	"people_intro" varchar DEFAULT 'Alle ansatte i Digdir, med enhet i linjen og teamene de er med i.',
  	"tools_intro" varchar DEFAULT 'Anbefalte metoder, maler og verktøy. Noe må du forholde deg til, men i det store handler det om å velge verktøyet som passer formålet.',
  	"concepts_intro" varchar DEFAULT 'Målet er ikke at alle skal bruke identisk språk, men at vi har et felles referansepunkt for hva vi legger i de viktigste begrepene.',
  	"wizard_intro" varchar DEFAULT 'Spørsmål som hjelper deg å finne riktig arbeidsform, og riktig teamtype hvis det er et team du trenger. Valget avgjør hvilke prinsipper, roller og verktøy som anbefales videre.',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_page_texts_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_principles_intro" varchar DEFAULT 'Grunnleggende prinsipper vi etterstreber å leve etter i hverdagen – når vi leder og når vi jobber sammen for å levere.',
  	"version_teams_intro" varchar DEFAULT 'Alle team og grupperinger i Digdir, hva de leverer og hvorfor de finnes. Team registrerer og vedlikeholder informasjonen selv.',
  	"version_units_intro" varchar DEFAULT 'Bestemme hvilke fagmiljøer og ressurser Digdir trenger, og hvordan vi skal utvikle og forvalte dem.',
  	"version_roles_intro" varchar DEFAULT 'Rollene er beskrevet etter RAMO: rolle, ansvar, myndighet og oppgaver. Når rammene er klare, blir det lettere å samarbeide og enklere å ta gode beslutninger.',
  	"version_people_intro" varchar DEFAULT 'Alle ansatte i Digdir, med enhet i linjen og teamene de er med i.',
  	"version_tools_intro" varchar DEFAULT 'Anbefalte metoder, maler og verktøy. Noe må du forholde deg til, men i det store handler det om å velge verktøyet som passer formålet.',
  	"version_concepts_intro" varchar DEFAULT 'Målet er ikke at alle skal bruke identisk språk, men at vi har et felles referansepunkt for hva vi legger i de viktigste begrepene.',
  	"version_wizard_intro" varchar DEFAULT 'Spørsmål som hjelper deg å finne riktig arbeidsform, og riktig teamtype hvis det er et team du trenger. Valget avgjør hvilke prinsipper, roller og verktøy som anbefales videre.',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE INDEX "_page_texts_v_created_at_idx" ON "ilag"."_page_texts_v" USING btree ("created_at");
  CREATE INDEX "_page_texts_v_updated_at_idx" ON "ilag"."_page_texts_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."page_texts" CASCADE;
  DROP TABLE "ilag"."_page_texts_v" CASCADE;`)
}
