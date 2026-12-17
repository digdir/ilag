import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "ilag"."enum_users_roles" ADD VALUE 'hr' BEFORE 'integration';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "ilag"."users_roles" ALTER COLUMN "value" SET DATA TYPE text;
  DROP TYPE "ilag"."enum_users_roles";
  CREATE TYPE "ilag"."enum_users_roles" AS ENUM('admin', 'editor', 'integration');
  ALTER TABLE "ilag"."users_roles" ALTER COLUMN "value" SET DATA TYPE "ilag"."enum_users_roles" USING "value"::"ilag"."enum_users_roles";`)
}
