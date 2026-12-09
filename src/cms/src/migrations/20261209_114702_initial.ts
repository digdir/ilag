import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "ilag"."enum_principles_area" AS ENUM('felles', 'ledelse', 'arkitektur');
  CREATE TYPE "ilag"."enum_mandates_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__mandates_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum_teams_links_type" AS ENUM('dokumentasjon', 'kodelager', 'verktoy', 'kommunikasjon', 'oppgavestyring');
  CREATE TYPE "ilag"."enum_tools_tool_type" AS ENUM('mal', 'metode', 'veileder', 'verktoy');
  CREATE TYPE "ilag"."enum_units_level" AS ENUM('directorate', 'division', 'support', 'authority', 'department', 'section');
  CREATE TYPE "ilag"."enum_users_roles" AS ENUM('admin', 'editor', 'integration');
  CREATE TYPE "ilag"."enum_users_identities_provider" AS ENUM('entra');
  CREATE TYPE "ilag"."enum_feedback_category" AS ENUM('faktafeil', 'utdatert', 'uklart', 'mangler', 'medlemskap', 'annet');
  CREATE TYPE "ilag"."enum_feedback_status" AS ENUM('ny', 'under-arbeid', 'rettet', 'avvist');
  CREATE TYPE "ilag"."enum_import_runs_kind" AS ENUM('units', 'people');
  CREATE TYPE "ilag"."enum_import_runs_status" AS ENUM('queued', 'held', 'running', 'succeeded', 'failed', 'superseded');
  CREATE TYPE "ilag"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'importUnits', 'importPeople', 'removeOldPeopleFiles');
  CREATE TYPE "ilag"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "ilag"."enum_payload_jobs_task_slug" AS ENUM('inline', 'importUnits', 'importPeople', 'removeOldPeopleFiles');
  CREATE TYPE "ilag"."enum_governance_foundation_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__governance_foundation_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum_front_page_status" AS ENUM('draft', 'published');
  CREATE TYPE "ilag"."enum__front_page_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "ilag"."principles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" numeric NOT NULL,
  	"title" varchar NOT NULL,
  	"area" "ilag"."enum_principles_area" NOT NULL,
  	"description" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."mandates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"team_id" integer,
  	"unit_id" integer,
  	"problem" varchar,
  	"outcomes" varchar,
  	"expectations" varchar,
  	"collaboration" varchar,
  	"approved_at" timestamp(3) with time zone,
  	"approved_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "ilag"."enum_mandates_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "ilag"."_mandates_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_team_id" integer,
  	"version_unit_id" integer,
  	"version_problem" varchar,
  	"version_outcomes" varchar,
  	"version_expectations" varchar,
  	"version_collaboration" varchar,
  	"version_approved_at" timestamp(3) with time zone,
  	"version_approved_by_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "ilag"."enum__mandates_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "ilag"."teams_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"type" "ilag"."enum_teams_links_type"
  );
  
  CREATE TABLE "ilag"."teams" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"team_type_id" integer NOT NULL,
  	"active" boolean DEFAULT true NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."teams_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"tools_id" integer
  );
  
  CREATE TABLE "ilag"."team_memberships" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"team_id" integer NOT NULL,
  	"person_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."team_memberships_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"roles_id" integer
  );
  
  CREATE TABLE "ilag"."team_types" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"requirements" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."tools_resources" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "ilag"."tools" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"tool_type" "ilag"."enum_tools_tool_type" NOT NULL,
  	"description" varchar NOT NULL,
  	"tool_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."tools_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"team_types_id" integer
  );
  
  CREATE TABLE "ilag"."concepts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"definition" varchar NOT NULL,
  	"auto_link" boolean DEFAULT true NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."concepts_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "ilag"."team_type_wizard_questions_answers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"hint" varchar
  );
  
  CREATE TABLE "ilag"."team_type_wizard_questions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"is_start" boolean DEFAULT false,
  	"intro" varchar,
  	"considerations" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."team_type_wizard_questions_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"team_type_wizard_questions_id" integer,
  	"team_types_id" integer
  );
  
  CREATE TABLE "ilag"."people" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"first_name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"full_name" varchar,
  	"email" varchar NOT NULL,
  	"title" varchar,
  	"employee_number" varchar NOT NULL,
  	"external_id" varchar NOT NULL,
  	"manager_employee_number" varchar,
  	"manager_id" integer,
  	"location_code" varchar NOT NULL,
  	"location_id" integer,
  	"is_employee" boolean DEFAULT false NOT NULL,
  	"active" boolean DEFAULT true NOT NULL,
  	"mobile" varchar,
  	"photo_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."people_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "ilag"."people_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"units_id" integer
  );
  
  CREATE TABLE "ilag"."units" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"external_unit_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"code" varchar,
  	"level" "ilag"."enum_units_level" NOT NULL,
  	"description" varchar,
  	"parent_id" integer,
  	"leader_id" integer,
  	"advises_all_of_digdir" boolean DEFAULT false NOT NULL,
  	"active" boolean DEFAULT true NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."locations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"latitude" numeric,
  	"longitude" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."roles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"code" varchar,
  	"role" varchar,
  	"responsibility" varchar,
  	"authority" varchar,
  	"tasks" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."roles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"team_types_id" integer
  );
  
  CREATE TABLE "ilag"."users_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "ilag"."enum_users_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "ilag"."users_identities" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"provider" "ilag"."enum_users_identities_provider" NOT NULL,
  	"subject" varchar NOT NULL
  );
  
  CREATE TABLE "ilag"."users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "ilag"."users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"first_name" varchar,
  	"last_name" varchar,
  	"person_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"enable_a_p_i_key" boolean,
  	"api_key" varchar,
  	"api_key_index" varchar,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."feedback" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"category" "ilag"."enum_feedback_category" NOT NULL,
  	"text" varchar NOT NULL,
  	"status" "ilag"."enum_feedback_status" DEFAULT 'ny' NOT NULL,
  	"page" varchar NOT NULL,
  	"team_id" integer,
  	"unit_id" integer,
  	"contact_me" boolean DEFAULT false,
  	"reporter_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."import_runs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "ilag"."enum_import_runs_kind" NOT NULL,
  	"status" "ilag"."enum_import_runs_status" NOT NULL,
  	"sender_id" integer,
  	"rows" numeric NOT NULL,
  	"count" numeric NOT NULL,
  	"active_before" numeric NOT NULL,
  	"result" jsonb,
  	"error" varchar,
  	"confirmed_by_id" integer,
  	"confirmed_at" timestamp(3) with time zone,
  	"finished_at" timestamp(3) with time zone,
  	"file" varchar,
  	"file_removed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "ilag"."search" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"priority" numeric,
  	"subtitle" varchar,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."search_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"teams_id" integer,
  	"team_types_id" integer,
  	"units_id" integer,
  	"people_id" integer,
  	"roles_id" integer,
  	"tools_id" integer
  );
  
  CREATE TABLE "ilag"."payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "ilag"."payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "ilag"."enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "ilag"."enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "ilag"."payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "ilag"."enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"concurrency_key" varchar,
  	"meta" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"principles_id" integer,
  	"mandates_id" integer,
  	"teams_id" integer,
  	"team_memberships_id" integer,
  	"team_types_id" integer,
  	"tools_id" integer,
  	"concepts_id" integer,
  	"team_type_wizard_questions_id" integer,
  	"people_id" integer,
  	"units_id" integer,
  	"locations_id" integer,
  	"roles_id" integer,
  	"users_id" integer,
  	"feedback_id" integer,
  	"import_runs_id" integer,
  	"media_id" integer,
  	"search_id" integer
  );
  
  CREATE TABLE "ilag"."payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "ilag"."payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ilag"."governance_foundation_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"tag" varchar,
  	"summary" varchar,
  	"details" varchar
  );
  
  CREATE TABLE "ilag"."governance_foundation_goals" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"details" varchar
  );
  
  CREATE TABLE "ilag"."governance_foundation_values" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "ilag"."governance_foundation" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"intro" varchar,
  	"vision" varchar,
  	"mission" varchar,
  	"plan_title" varchar DEFAULT 'Virksomhetsplanen',
  	"plan_text" varchar,
  	"audiences" varchar,
  	"roles" varchar,
  	"footnote" varchar,
  	"_status" "ilag"."enum_governance_foundation_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."governance_foundation_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "ilag"."_governance_foundation_v_version_documents" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"tag" varchar,
  	"summary" varchar,
  	"details" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_governance_foundation_v_version_goals" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"details" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_governance_foundation_v_version_values" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_governance_foundation_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_intro" varchar,
  	"version_vision" varchar,
  	"version_mission" varchar,
  	"version_plan_title" varchar DEFAULT 'Virksomhetsplanen',
  	"version_plan_text" varchar,
  	"version_audiences" varchar,
  	"version_roles" varchar,
  	"version_footnote" varchar,
  	"version__status" "ilag"."enum__governance_foundation_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "ilag"."_governance_foundation_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "ilag"."front_page_entries_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "ilag"."front_page_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "ilag"."front_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"title" varchar,
  	"intro" varchar,
  	"image_id" integer,
  	"_status" "ilag"."enum_front_page_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "ilag"."_front_page_v_version_entries_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_front_page_v_version_entries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "ilag"."_front_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_eyebrow" varchar,
  	"version_title" varchar,
  	"version_intro" varchar,
  	"version_image_id" integer,
  	"version__status" "ilag"."enum__front_page_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "ilag"."payload_jobs_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "ilag"."mandates" ADD CONSTRAINT "mandates_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "ilag"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."mandates" ADD CONSTRAINT "mandates_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "ilag"."units"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."mandates" ADD CONSTRAINT "mandates_approved_by_id_people_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_mandates_v" ADD CONSTRAINT "_mandates_v_parent_id_mandates_id_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."mandates"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_mandates_v" ADD CONSTRAINT "_mandates_v_version_team_id_teams_id_fk" FOREIGN KEY ("version_team_id") REFERENCES "ilag"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_mandates_v" ADD CONSTRAINT "_mandates_v_version_unit_id_units_id_fk" FOREIGN KEY ("version_unit_id") REFERENCES "ilag"."units"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_mandates_v" ADD CONSTRAINT "_mandates_v_version_approved_by_id_people_id_fk" FOREIGN KEY ("version_approved_by_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."teams_links" ADD CONSTRAINT "teams_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."teams" ADD CONSTRAINT "teams_team_type_id_team_types_id_fk" FOREIGN KEY ("team_type_id") REFERENCES "ilag"."team_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."teams_rels" ADD CONSTRAINT "teams_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."teams_rels" ADD CONSTRAINT "teams_rels_verktoy_fk" FOREIGN KEY ("tools_id") REFERENCES "ilag"."tools"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_memberships" ADD CONSTRAINT "team_memberships_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "ilag"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."team_memberships" ADD CONSTRAINT "team_memberships_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."team_memberships_rels" ADD CONSTRAINT "team_memberships_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."team_memberships"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_memberships_rels" ADD CONSTRAINT "team_memberships_rels_roller_fk" FOREIGN KEY ("roles_id") REFERENCES "ilag"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."tools_resources" ADD CONSTRAINT "tools_resources_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."tools"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."tools_rels" ADD CONSTRAINT "tools_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."tools"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."tools_rels" ADD CONSTRAINT "tools_rels_teamtyper_fk" FOREIGN KEY ("team_types_id") REFERENCES "ilag"."team_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."concepts_texts" ADD CONSTRAINT "concepts_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_type_wizard_questions_answers" ADD CONSTRAINT "team_type_wizard_questions_answers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."team_type_wizard_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_type_wizard_questions_rels" ADD CONSTRAINT "team_type_wizard_questions_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."team_type_wizard_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_type_wizard_questions_rels" ADD CONSTRAINT "team_type_wizard_questions_rels_teamtype_veiviser_fk" FOREIGN KEY ("team_type_wizard_questions_id") REFERENCES "ilag"."team_type_wizard_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."team_type_wizard_questions_rels" ADD CONSTRAINT "team_type_wizard_questions_rels_teamtyper_fk" FOREIGN KEY ("team_types_id") REFERENCES "ilag"."team_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."people" ADD CONSTRAINT "people_manager_id_people_id_fk" FOREIGN KEY ("manager_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."people" ADD CONSTRAINT "people_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "ilag"."locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."people" ADD CONSTRAINT "people_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "ilag"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."people_texts" ADD CONSTRAINT "people_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."people_rels" ADD CONSTRAINT "people_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."people_rels" ADD CONSTRAINT "people_rels_enheter_fk" FOREIGN KEY ("units_id") REFERENCES "ilag"."units"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."units" ADD CONSTRAINT "units_parent_id_units_id_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."units"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."units" ADD CONSTRAINT "units_leader_id_people_id_fk" FOREIGN KEY ("leader_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."roles_rels" ADD CONSTRAINT "roles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."roles_rels" ADD CONSTRAINT "roles_rels_teamtyper_fk" FOREIGN KEY ("team_types_id") REFERENCES "ilag"."team_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."users_roles" ADD CONSTRAINT "users_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."users_identities" ADD CONSTRAINT "users_identities_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."users" ADD CONSTRAINT "users_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "ilag"."people"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "ilag"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "ilag"."units"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."feedback" ADD CONSTRAINT "feedback_reporter_id_users_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "ilag"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."import_runs" ADD CONSTRAINT "import_runs_sender_id_users_id_fk" FOREIGN KEY ("sender_id") REFERENCES "ilag"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."import_runs" ADD CONSTRAINT "import_runs_confirmed_by_id_users_id_fk" FOREIGN KEY ("confirmed_by_id") REFERENCES "ilag"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_team_fk" FOREIGN KEY ("teams_id") REFERENCES "ilag"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_teamtyper_fk" FOREIGN KEY ("team_types_id") REFERENCES "ilag"."team_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_enheter_fk" FOREIGN KEY ("units_id") REFERENCES "ilag"."units"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_personer_fk" FOREIGN KEY ("people_id") REFERENCES "ilag"."people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_roller_fk" FOREIGN KEY ("roles_id") REFERENCES "ilag"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."search_rels" ADD CONSTRAINT "search_rels_verktoy_fk" FOREIGN KEY ("tools_id") REFERENCES "ilag"."tools"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_prinsipper_fk" FOREIGN KEY ("principles_id") REFERENCES "ilag"."principles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_mandater_fk" FOREIGN KEY ("mandates_id") REFERENCES "ilag"."mandates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_team_fk" FOREIGN KEY ("teams_id") REFERENCES "ilag"."teams"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_teammedlemskap_fk" FOREIGN KEY ("team_memberships_id") REFERENCES "ilag"."team_memberships"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_teamtyper_fk" FOREIGN KEY ("team_types_id") REFERENCES "ilag"."team_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_verktoy_fk" FOREIGN KEY ("tools_id") REFERENCES "ilag"."tools"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_begreper_fk" FOREIGN KEY ("concepts_id") REFERENCES "ilag"."concepts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_teamtype_veiviser_fk" FOREIGN KEY ("team_type_wizard_questions_id") REFERENCES "ilag"."team_type_wizard_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_personer_fk" FOREIGN KEY ("people_id") REFERENCES "ilag"."people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_enheter_fk" FOREIGN KEY ("units_id") REFERENCES "ilag"."units"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_lokasjoner_fk" FOREIGN KEY ("locations_id") REFERENCES "ilag"."locations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_roller_fk" FOREIGN KEY ("roles_id") REFERENCES "ilag"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brukere_fk" FOREIGN KEY ("users_id") REFERENCES "ilag"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tilbakemeldinger_fk" FOREIGN KEY ("feedback_id") REFERENCES "ilag"."feedback"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_importkjoringer_fk" FOREIGN KEY ("import_runs_id") REFERENCES "ilag"."import_runs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_medier_fk" FOREIGN KEY ("media_id") REFERENCES "ilag"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sok_fk" FOREIGN KEY ("search_id") REFERENCES "ilag"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_brukere_fk" FOREIGN KEY ("users_id") REFERENCES "ilag"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."governance_foundation_documents" ADD CONSTRAINT "governance_foundation_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."governance_foundation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."governance_foundation_goals" ADD CONSTRAINT "governance_foundation_goals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."governance_foundation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."governance_foundation_values" ADD CONSTRAINT "governance_foundation_values_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."governance_foundation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."governance_foundation_rels" ADD CONSTRAINT "governance_foundation_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."governance_foundation"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."governance_foundation_rels" ADD CONSTRAINT "governance_foundation_rels_medier_fk" FOREIGN KEY ("media_id") REFERENCES "ilag"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_governance_foundation_v_version_documents" ADD CONSTRAINT "_governance_foundation_v_version_documents_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_governance_foundation_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_governance_foundation_v_version_goals" ADD CONSTRAINT "_governance_foundation_v_version_goals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_governance_foundation_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_governance_foundation_v_version_values" ADD CONSTRAINT "_governance_foundation_v_version_values_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_governance_foundation_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_governance_foundation_v_rels" ADD CONSTRAINT "_governance_foundation_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "ilag"."_governance_foundation_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_governance_foundation_v_rels" ADD CONSTRAINT "_governance_foundation_v_rels_medier_fk" FOREIGN KEY ("media_id") REFERENCES "ilag"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."front_page_entries_links" ADD CONSTRAINT "front_page_entries_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."front_page_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."front_page_entries" ADD CONSTRAINT "front_page_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."front_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."front_page" ADD CONSTRAINT "front_page_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "ilag"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ilag"."_front_page_v_version_entries_links" ADD CONSTRAINT "_front_page_v_version_entries_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_front_page_v_version_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_front_page_v_version_entries" ADD CONSTRAINT "_front_page_v_version_entries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "ilag"."_front_page_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ilag"."_front_page_v" ADD CONSTRAINT "_front_page_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "ilag"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "principles_number_idx" ON "ilag"."principles" USING btree ("number");
  CREATE UNIQUE INDEX "principles_title_idx" ON "ilag"."principles" USING btree ("title");
  CREATE INDEX "principles_updated_at_idx" ON "ilag"."principles" USING btree ("updated_at");
  CREATE INDEX "principles_created_at_idx" ON "ilag"."principles" USING btree ("created_at");
  CREATE UNIQUE INDEX "mandates_team_idx" ON "ilag"."mandates" USING btree ("team_id");
  CREATE UNIQUE INDEX "mandates_unit_idx" ON "ilag"."mandates" USING btree ("unit_id");
  CREATE INDEX "mandates_approved_by_idx" ON "ilag"."mandates" USING btree ("approved_by_id");
  CREATE INDEX "mandates_updated_at_idx" ON "ilag"."mandates" USING btree ("updated_at");
  CREATE INDEX "mandates_created_at_idx" ON "ilag"."mandates" USING btree ("created_at");
  CREATE INDEX "mandates__status_idx" ON "ilag"."mandates" USING btree ("_status");
  CREATE INDEX "_mandates_v_parent_idx" ON "ilag"."_mandates_v" USING btree ("parent_id");
  CREATE INDEX "_mandates_v_version_version_team_idx" ON "ilag"."_mandates_v" USING btree ("version_team_id");
  CREATE INDEX "_mandates_v_version_version_unit_idx" ON "ilag"."_mandates_v" USING btree ("version_unit_id");
  CREATE INDEX "_mandates_v_version_version_approved_by_idx" ON "ilag"."_mandates_v" USING btree ("version_approved_by_id");
  CREATE INDEX "_mandates_v_version_version_updated_at_idx" ON "ilag"."_mandates_v" USING btree ("version_updated_at");
  CREATE INDEX "_mandates_v_version_version_created_at_idx" ON "ilag"."_mandates_v" USING btree ("version_created_at");
  CREATE INDEX "_mandates_v_version_version__status_idx" ON "ilag"."_mandates_v" USING btree ("version__status");
  CREATE INDEX "_mandates_v_created_at_idx" ON "ilag"."_mandates_v" USING btree ("created_at");
  CREATE INDEX "_mandates_v_updated_at_idx" ON "ilag"."_mandates_v" USING btree ("updated_at");
  CREATE INDEX "_mandates_v_latest_idx" ON "ilag"."_mandates_v" USING btree ("latest");
  CREATE INDEX "teams_links_order_idx" ON "ilag"."teams_links" USING btree ("_order");
  CREATE INDEX "teams_links_parent_id_idx" ON "ilag"."teams_links" USING btree ("_parent_id");
  CREATE INDEX "teams_name_idx" ON "ilag"."teams" USING btree ("name");
  CREATE INDEX "teams_team_type_idx" ON "ilag"."teams" USING btree ("team_type_id");
  CREATE INDEX "teams_updated_at_idx" ON "ilag"."teams" USING btree ("updated_at");
  CREATE INDEX "teams_created_at_idx" ON "ilag"."teams" USING btree ("created_at");
  CREATE INDEX "teams_rels_order_idx" ON "ilag"."teams_rels" USING btree ("order");
  CREATE INDEX "teams_rels_parent_idx" ON "ilag"."teams_rels" USING btree ("parent_id");
  CREATE INDEX "teams_rels_path_idx" ON "ilag"."teams_rels" USING btree ("path");
  CREATE INDEX "teams_rels_tools_id_idx" ON "ilag"."teams_rels" USING btree ("tools_id");
  CREATE INDEX "team_memberships_team_idx" ON "ilag"."team_memberships" USING btree ("team_id");
  CREATE INDEX "team_memberships_person_idx" ON "ilag"."team_memberships" USING btree ("person_id");
  CREATE INDEX "team_memberships_updated_at_idx" ON "ilag"."team_memberships" USING btree ("updated_at");
  CREATE INDEX "team_memberships_created_at_idx" ON "ilag"."team_memberships" USING btree ("created_at");
  CREATE UNIQUE INDEX "team_person_idx" ON "ilag"."team_memberships" USING btree ("team_id","person_id");
  CREATE INDEX "team_memberships_rels_order_idx" ON "ilag"."team_memberships_rels" USING btree ("order");
  CREATE INDEX "team_memberships_rels_parent_idx" ON "ilag"."team_memberships_rels" USING btree ("parent_id");
  CREATE INDEX "team_memberships_rels_path_idx" ON "ilag"."team_memberships_rels" USING btree ("path");
  CREATE INDEX "team_memberships_rels_roles_id_idx" ON "ilag"."team_memberships_rels" USING btree ("roles_id");
  CREATE UNIQUE INDEX "team_types_name_idx" ON "ilag"."team_types" USING btree ("name");
  CREATE INDEX "team_types_updated_at_idx" ON "ilag"."team_types" USING btree ("updated_at");
  CREATE INDEX "team_types_created_at_idx" ON "ilag"."team_types" USING btree ("created_at");
  CREATE INDEX "tools_resources_order_idx" ON "ilag"."tools_resources" USING btree ("_order");
  CREATE INDEX "tools_resources_parent_id_idx" ON "ilag"."tools_resources" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "tools_name_idx" ON "ilag"."tools" USING btree ("name");
  CREATE INDEX "tools_updated_at_idx" ON "ilag"."tools" USING btree ("updated_at");
  CREATE INDEX "tools_created_at_idx" ON "ilag"."tools" USING btree ("created_at");
  CREATE INDEX "tools_rels_order_idx" ON "ilag"."tools_rels" USING btree ("order");
  CREATE INDEX "tools_rels_parent_idx" ON "ilag"."tools_rels" USING btree ("parent_id");
  CREATE INDEX "tools_rels_path_idx" ON "ilag"."tools_rels" USING btree ("path");
  CREATE INDEX "tools_rels_team_types_id_idx" ON "ilag"."tools_rels" USING btree ("team_types_id");
  CREATE UNIQUE INDEX "concepts_name_idx" ON "ilag"."concepts" USING btree ("name");
  CREATE INDEX "concepts_updated_at_idx" ON "ilag"."concepts" USING btree ("updated_at");
  CREATE INDEX "concepts_created_at_idx" ON "ilag"."concepts" USING btree ("created_at");
  CREATE INDEX "concepts_texts_order_parent" ON "ilag"."concepts_texts" USING btree ("order","parent_id");
  CREATE INDEX "team_type_wizard_questions_answers_order_idx" ON "ilag"."team_type_wizard_questions_answers" USING btree ("_order");
  CREATE INDEX "team_type_wizard_questions_answers_parent_id_idx" ON "ilag"."team_type_wizard_questions_answers" USING btree ("_parent_id");
  CREATE INDEX "team_type_wizard_questions_updated_at_idx" ON "ilag"."team_type_wizard_questions" USING btree ("updated_at");
  CREATE INDEX "team_type_wizard_questions_created_at_idx" ON "ilag"."team_type_wizard_questions" USING btree ("created_at");
  CREATE INDEX "team_type_wizard_questions_rels_order_idx" ON "ilag"."team_type_wizard_questions_rels" USING btree ("order");
  CREATE INDEX "team_type_wizard_questions_rels_parent_idx" ON "ilag"."team_type_wizard_questions_rels" USING btree ("parent_id");
  CREATE INDEX "team_type_wizard_questions_rels_path_idx" ON "ilag"."team_type_wizard_questions_rels" USING btree ("path");
  CREATE INDEX "team_type_wizard_questions_rels_team_type_wizard_questio_idx" ON "ilag"."team_type_wizard_questions_rels" USING btree ("team_type_wizard_questions_id");
  CREATE INDEX "team_type_wizard_questions_rels_team_types_id_idx" ON "ilag"."team_type_wizard_questions_rels" USING btree ("team_types_id");
  CREATE INDEX "people_full_name_idx" ON "ilag"."people" USING btree ("full_name");
  CREATE INDEX "people_email_idx" ON "ilag"."people" USING btree ("email");
  CREATE UNIQUE INDEX "people_employee_number_idx" ON "ilag"."people" USING btree ("employee_number");
  CREATE UNIQUE INDEX "people_external_id_idx" ON "ilag"."people" USING btree ("external_id");
  CREATE INDEX "people_manager_employee_number_idx" ON "ilag"."people" USING btree ("manager_employee_number");
  CREATE INDEX "people_manager_idx" ON "ilag"."people" USING btree ("manager_id");
  CREATE INDEX "people_location_code_idx" ON "ilag"."people" USING btree ("location_code");
  CREATE INDEX "people_location_idx" ON "ilag"."people" USING btree ("location_id");
  CREATE INDEX "people_photo_idx" ON "ilag"."people" USING btree ("photo_id");
  CREATE INDEX "people_updated_at_idx" ON "ilag"."people" USING btree ("updated_at");
  CREATE INDEX "people_created_at_idx" ON "ilag"."people" USING btree ("created_at");
  CREATE INDEX "people_texts_order_parent" ON "ilag"."people_texts" USING btree ("order","parent_id");
  CREATE INDEX "people_rels_order_idx" ON "ilag"."people_rels" USING btree ("order");
  CREATE INDEX "people_rels_parent_idx" ON "ilag"."people_rels" USING btree ("parent_id");
  CREATE INDEX "people_rels_path_idx" ON "ilag"."people_rels" USING btree ("path");
  CREATE INDEX "people_rels_units_id_idx" ON "ilag"."people_rels" USING btree ("units_id");
  CREATE UNIQUE INDEX "units_external_unit_id_idx" ON "ilag"."units" USING btree ("external_unit_id");
  CREATE INDEX "units_name_idx" ON "ilag"."units" USING btree ("name");
  CREATE INDEX "units_parent_idx" ON "ilag"."units" USING btree ("parent_id");
  CREATE INDEX "units_leader_idx" ON "ilag"."units" USING btree ("leader_id");
  CREATE INDEX "units_updated_at_idx" ON "ilag"."units" USING btree ("updated_at");
  CREATE INDEX "units_created_at_idx" ON "ilag"."units" USING btree ("created_at");
  CREATE UNIQUE INDEX "locations_code_idx" ON "ilag"."locations" USING btree ("code");
  CREATE INDEX "locations_updated_at_idx" ON "ilag"."locations" USING btree ("updated_at");
  CREATE INDEX "locations_created_at_idx" ON "ilag"."locations" USING btree ("created_at");
  CREATE UNIQUE INDEX "roles_name_idx" ON "ilag"."roles" USING btree ("name");
  CREATE UNIQUE INDEX "roles_code_idx" ON "ilag"."roles" USING btree ("code");
  CREATE INDEX "roles_updated_at_idx" ON "ilag"."roles" USING btree ("updated_at");
  CREATE INDEX "roles_created_at_idx" ON "ilag"."roles" USING btree ("created_at");
  CREATE INDEX "roles_rels_order_idx" ON "ilag"."roles_rels" USING btree ("order");
  CREATE INDEX "roles_rels_parent_idx" ON "ilag"."roles_rels" USING btree ("parent_id");
  CREATE INDEX "roles_rels_path_idx" ON "ilag"."roles_rels" USING btree ("path");
  CREATE INDEX "roles_rels_team_types_id_idx" ON "ilag"."roles_rels" USING btree ("team_types_id");
  CREATE INDEX "users_roles_order_idx" ON "ilag"."users_roles" USING btree ("order");
  CREATE INDEX "users_roles_parent_idx" ON "ilag"."users_roles" USING btree ("parent_id");
  CREATE INDEX "users_identities_order_idx" ON "ilag"."users_identities" USING btree ("_order");
  CREATE INDEX "users_identities_parent_id_idx" ON "ilag"."users_identities" USING btree ("_parent_id");
  CREATE INDEX "users_identities_subject_idx" ON "ilag"."users_identities" USING btree ("subject");
  CREATE INDEX "users_sessions_order_idx" ON "ilag"."users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "ilag"."users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_person_idx" ON "ilag"."users" USING btree ("person_id");
  CREATE INDEX "users_updated_at_idx" ON "ilag"."users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "ilag"."users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "ilag"."users" USING btree ("email");
  CREATE INDEX "feedback_team_idx" ON "ilag"."feedback" USING btree ("team_id");
  CREATE INDEX "feedback_unit_idx" ON "ilag"."feedback" USING btree ("unit_id");
  CREATE INDEX "feedback_reporter_idx" ON "ilag"."feedback" USING btree ("reporter_id");
  CREATE INDEX "feedback_updated_at_idx" ON "ilag"."feedback" USING btree ("updated_at");
  CREATE INDEX "feedback_created_at_idx" ON "ilag"."feedback" USING btree ("created_at");
  CREATE INDEX "import_runs_sender_idx" ON "ilag"."import_runs" USING btree ("sender_id");
  CREATE INDEX "import_runs_confirmed_by_idx" ON "ilag"."import_runs" USING btree ("confirmed_by_id");
  CREATE INDEX "import_runs_updated_at_idx" ON "ilag"."import_runs" USING btree ("updated_at");
  CREATE INDEX "import_runs_created_at_idx" ON "ilag"."import_runs" USING btree ("created_at");
  CREATE INDEX "media_updated_at_idx" ON "ilag"."media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "ilag"."media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "ilag"."media" USING btree ("filename");
  CREATE INDEX "search_updated_at_idx" ON "ilag"."search" USING btree ("updated_at");
  CREATE INDEX "search_created_at_idx" ON "ilag"."search" USING btree ("created_at");
  CREATE INDEX "search_rels_order_idx" ON "ilag"."search_rels" USING btree ("order");
  CREATE INDEX "search_rels_parent_idx" ON "ilag"."search_rels" USING btree ("parent_id");
  CREATE INDEX "search_rels_path_idx" ON "ilag"."search_rels" USING btree ("path");
  CREATE INDEX "search_rels_teams_id_idx" ON "ilag"."search_rels" USING btree ("teams_id");
  CREATE INDEX "search_rels_team_types_id_idx" ON "ilag"."search_rels" USING btree ("team_types_id");
  CREATE INDEX "search_rels_units_id_idx" ON "ilag"."search_rels" USING btree ("units_id");
  CREATE INDEX "search_rels_people_id_idx" ON "ilag"."search_rels" USING btree ("people_id");
  CREATE INDEX "search_rels_roles_id_idx" ON "ilag"."search_rels" USING btree ("roles_id");
  CREATE INDEX "search_rels_tools_id_idx" ON "ilag"."search_rels" USING btree ("tools_id");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "ilag"."payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "ilag"."payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "ilag"."payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "ilag"."payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "ilag"."payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "ilag"."payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "ilag"."payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "ilag"."payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "ilag"."payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "ilag"."payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_concurrency_key_idx" ON "ilag"."payload_jobs" USING btree ("concurrency_key");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "ilag"."payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "ilag"."payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "ilag"."payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "ilag"."payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "ilag"."payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_principles_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("principles_id");
  CREATE INDEX "payload_locked_documents_rels_mandates_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("mandates_id");
  CREATE INDEX "payload_locked_documents_rels_teams_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("teams_id");
  CREATE INDEX "payload_locked_documents_rels_team_memberships_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("team_memberships_id");
  CREATE INDEX "payload_locked_documents_rels_team_types_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("team_types_id");
  CREATE INDEX "payload_locked_documents_rels_tools_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("tools_id");
  CREATE INDEX "payload_locked_documents_rels_concepts_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("concepts_id");
  CREATE INDEX "payload_locked_documents_rels_team_type_wizard_questions_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("team_type_wizard_questions_id");
  CREATE INDEX "payload_locked_documents_rels_people_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("people_id");
  CREATE INDEX "payload_locked_documents_rels_units_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("units_id");
  CREATE INDEX "payload_locked_documents_rels_locations_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("locations_id");
  CREATE INDEX "payload_locked_documents_rels_roles_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("roles_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_feedback_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("feedback_id");
  CREATE INDEX "payload_locked_documents_rels_import_runs_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("import_runs_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_search_id_idx" ON "ilag"."payload_locked_documents_rels" USING btree ("search_id");
  CREATE INDEX "payload_preferences_key_idx" ON "ilag"."payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "ilag"."payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "ilag"."payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "ilag"."payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "ilag"."payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "ilag"."payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "ilag"."payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "ilag"."payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "ilag"."payload_migrations" USING btree ("created_at");
  CREATE INDEX "governance_foundation_documents_order_idx" ON "ilag"."governance_foundation_documents" USING btree ("_order");
  CREATE INDEX "governance_foundation_documents_parent_id_idx" ON "ilag"."governance_foundation_documents" USING btree ("_parent_id");
  CREATE INDEX "governance_foundation_goals_order_idx" ON "ilag"."governance_foundation_goals" USING btree ("_order");
  CREATE INDEX "governance_foundation_goals_parent_id_idx" ON "ilag"."governance_foundation_goals" USING btree ("_parent_id");
  CREATE INDEX "governance_foundation_values_order_idx" ON "ilag"."governance_foundation_values" USING btree ("_order");
  CREATE INDEX "governance_foundation_values_parent_id_idx" ON "ilag"."governance_foundation_values" USING btree ("_parent_id");
  CREATE INDEX "governance_foundation__status_idx" ON "ilag"."governance_foundation" USING btree ("_status");
  CREATE INDEX "governance_foundation_rels_order_idx" ON "ilag"."governance_foundation_rels" USING btree ("order");
  CREATE INDEX "governance_foundation_rels_parent_idx" ON "ilag"."governance_foundation_rels" USING btree ("parent_id");
  CREATE INDEX "governance_foundation_rels_path_idx" ON "ilag"."governance_foundation_rels" USING btree ("path");
  CREATE INDEX "governance_foundation_rels_media_id_idx" ON "ilag"."governance_foundation_rels" USING btree ("media_id");
  CREATE INDEX "_governance_foundation_v_version_documents_order_idx" ON "ilag"."_governance_foundation_v_version_documents" USING btree ("_order");
  CREATE INDEX "_governance_foundation_v_version_documents_parent_id_idx" ON "ilag"."_governance_foundation_v_version_documents" USING btree ("_parent_id");
  CREATE INDEX "_governance_foundation_v_version_goals_order_idx" ON "ilag"."_governance_foundation_v_version_goals" USING btree ("_order");
  CREATE INDEX "_governance_foundation_v_version_goals_parent_id_idx" ON "ilag"."_governance_foundation_v_version_goals" USING btree ("_parent_id");
  CREATE INDEX "_governance_foundation_v_version_values_order_idx" ON "ilag"."_governance_foundation_v_version_values" USING btree ("_order");
  CREATE INDEX "_governance_foundation_v_version_values_parent_id_idx" ON "ilag"."_governance_foundation_v_version_values" USING btree ("_parent_id");
  CREATE INDEX "_governance_foundation_v_version_version__status_idx" ON "ilag"."_governance_foundation_v" USING btree ("version__status");
  CREATE INDEX "_governance_foundation_v_created_at_idx" ON "ilag"."_governance_foundation_v" USING btree ("created_at");
  CREATE INDEX "_governance_foundation_v_updated_at_idx" ON "ilag"."_governance_foundation_v" USING btree ("updated_at");
  CREATE INDEX "_governance_foundation_v_latest_idx" ON "ilag"."_governance_foundation_v" USING btree ("latest");
  CREATE INDEX "_governance_foundation_v_rels_order_idx" ON "ilag"."_governance_foundation_v_rels" USING btree ("order");
  CREATE INDEX "_governance_foundation_v_rels_parent_idx" ON "ilag"."_governance_foundation_v_rels" USING btree ("parent_id");
  CREATE INDEX "_governance_foundation_v_rels_path_idx" ON "ilag"."_governance_foundation_v_rels" USING btree ("path");
  CREATE INDEX "_governance_foundation_v_rels_media_id_idx" ON "ilag"."_governance_foundation_v_rels" USING btree ("media_id");
  CREATE INDEX "front_page_entries_links_order_idx" ON "ilag"."front_page_entries_links" USING btree ("_order");
  CREATE INDEX "front_page_entries_links_parent_id_idx" ON "ilag"."front_page_entries_links" USING btree ("_parent_id");
  CREATE INDEX "front_page_entries_order_idx" ON "ilag"."front_page_entries" USING btree ("_order");
  CREATE INDEX "front_page_entries_parent_id_idx" ON "ilag"."front_page_entries" USING btree ("_parent_id");
  CREATE INDEX "front_page_image_idx" ON "ilag"."front_page" USING btree ("image_id");
  CREATE INDEX "front_page__status_idx" ON "ilag"."front_page" USING btree ("_status");
  CREATE INDEX "_front_page_v_version_entries_links_order_idx" ON "ilag"."_front_page_v_version_entries_links" USING btree ("_order");
  CREATE INDEX "_front_page_v_version_entries_links_parent_id_idx" ON "ilag"."_front_page_v_version_entries_links" USING btree ("_parent_id");
  CREATE INDEX "_front_page_v_version_entries_order_idx" ON "ilag"."_front_page_v_version_entries" USING btree ("_order");
  CREATE INDEX "_front_page_v_version_entries_parent_id_idx" ON "ilag"."_front_page_v_version_entries" USING btree ("_parent_id");
  CREATE INDEX "_front_page_v_version_version_image_idx" ON "ilag"."_front_page_v" USING btree ("version_image_id");
  CREATE INDEX "_front_page_v_version_version__status_idx" ON "ilag"."_front_page_v" USING btree ("version__status");
  CREATE INDEX "_front_page_v_created_at_idx" ON "ilag"."_front_page_v" USING btree ("created_at");
  CREATE INDEX "_front_page_v_updated_at_idx" ON "ilag"."_front_page_v" USING btree ("updated_at");
  CREATE INDEX "_front_page_v_latest_idx" ON "ilag"."_front_page_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "ilag"."principles" CASCADE;
  DROP TABLE "ilag"."mandates" CASCADE;
  DROP TABLE "ilag"."_mandates_v" CASCADE;
  DROP TABLE "ilag"."teams_links" CASCADE;
  DROP TABLE "ilag"."teams" CASCADE;
  DROP TABLE "ilag"."teams_rels" CASCADE;
  DROP TABLE "ilag"."team_memberships" CASCADE;
  DROP TABLE "ilag"."team_memberships_rels" CASCADE;
  DROP TABLE "ilag"."team_types" CASCADE;
  DROP TABLE "ilag"."tools_resources" CASCADE;
  DROP TABLE "ilag"."tools" CASCADE;
  DROP TABLE "ilag"."tools_rels" CASCADE;
  DROP TABLE "ilag"."concepts" CASCADE;
  DROP TABLE "ilag"."concepts_texts" CASCADE;
  DROP TABLE "ilag"."team_type_wizard_questions_answers" CASCADE;
  DROP TABLE "ilag"."team_type_wizard_questions" CASCADE;
  DROP TABLE "ilag"."team_type_wizard_questions_rels" CASCADE;
  DROP TABLE "ilag"."people" CASCADE;
  DROP TABLE "ilag"."people_texts" CASCADE;
  DROP TABLE "ilag"."people_rels" CASCADE;
  DROP TABLE "ilag"."units" CASCADE;
  DROP TABLE "ilag"."locations" CASCADE;
  DROP TABLE "ilag"."roles" CASCADE;
  DROP TABLE "ilag"."roles_rels" CASCADE;
  DROP TABLE "ilag"."users_roles" CASCADE;
  DROP TABLE "ilag"."users_identities" CASCADE;
  DROP TABLE "ilag"."users_sessions" CASCADE;
  DROP TABLE "ilag"."users" CASCADE;
  DROP TABLE "ilag"."feedback" CASCADE;
  DROP TABLE "ilag"."import_runs" CASCADE;
  DROP TABLE "ilag"."media" CASCADE;
  DROP TABLE "ilag"."search" CASCADE;
  DROP TABLE "ilag"."search_rels" CASCADE;
  DROP TABLE "ilag"."payload_kv" CASCADE;
  DROP TABLE "ilag"."payload_jobs_log" CASCADE;
  DROP TABLE "ilag"."payload_jobs" CASCADE;
  DROP TABLE "ilag"."payload_locked_documents" CASCADE;
  DROP TABLE "ilag"."payload_locked_documents_rels" CASCADE;
  DROP TABLE "ilag"."payload_preferences" CASCADE;
  DROP TABLE "ilag"."payload_preferences_rels" CASCADE;
  DROP TABLE "ilag"."payload_migrations" CASCADE;
  DROP TABLE "ilag"."governance_foundation_documents" CASCADE;
  DROP TABLE "ilag"."governance_foundation_goals" CASCADE;
  DROP TABLE "ilag"."governance_foundation_values" CASCADE;
  DROP TABLE "ilag"."governance_foundation" CASCADE;
  DROP TABLE "ilag"."governance_foundation_rels" CASCADE;
  DROP TABLE "ilag"."_governance_foundation_v_version_documents" CASCADE;
  DROP TABLE "ilag"."_governance_foundation_v_version_goals" CASCADE;
  DROP TABLE "ilag"."_governance_foundation_v_version_values" CASCADE;
  DROP TABLE "ilag"."_governance_foundation_v" CASCADE;
  DROP TABLE "ilag"."_governance_foundation_v_rels" CASCADE;
  DROP TABLE "ilag"."front_page_entries_links" CASCADE;
  DROP TABLE "ilag"."front_page_entries" CASCADE;
  DROP TABLE "ilag"."front_page" CASCADE;
  DROP TABLE "ilag"."_front_page_v_version_entries_links" CASCADE;
  DROP TABLE "ilag"."_front_page_v_version_entries" CASCADE;
  DROP TABLE "ilag"."_front_page_v" CASCADE;
  DROP TABLE "ilag"."payload_jobs_stats" CASCADE;
  DROP TYPE "ilag"."enum_principles_area";
  DROP TYPE "ilag"."enum_mandates_status";
  DROP TYPE "ilag"."enum__mandates_v_version_status";
  DROP TYPE "ilag"."enum_teams_links_type";
  DROP TYPE "ilag"."enum_tools_tool_type";
  DROP TYPE "ilag"."enum_units_level";
  DROP TYPE "ilag"."enum_users_roles";
  DROP TYPE "ilag"."enum_users_identities_provider";
  DROP TYPE "ilag"."enum_feedback_category";
  DROP TYPE "ilag"."enum_feedback_status";
  DROP TYPE "ilag"."enum_import_runs_kind";
  DROP TYPE "ilag"."enum_import_runs_status";
  DROP TYPE "ilag"."enum_payload_jobs_log_task_slug";
  DROP TYPE "ilag"."enum_payload_jobs_log_state";
  DROP TYPE "ilag"."enum_payload_jobs_task_slug";
  DROP TYPE "ilag"."enum_governance_foundation_status";
  DROP TYPE "ilag"."enum__governance_foundation_v_version_status";
  DROP TYPE "ilag"."enum_front_page_status";
  DROP TYPE "ilag"."enum__front_page_v_version_status";`)
}
