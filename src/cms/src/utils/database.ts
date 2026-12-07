import { DefaultAzureCredential } from '@azure/identity'
import type { PostgresAdapterArgs } from '@payloadcms/db-postgres'

// Azure Database for PostgreSQL accepts an Entra ID access token for this
// audience as the password.
const POSTGRES_SCOPE = 'https://ossrdbms-aad.database.windows.net/.default'

type PoolConfig = PostgresAdapterArgs['pool']

/**
 * How the CMS connects to PostgreSQL.
 *
 * On DIS, the database operator gives the pod DB_HOST, DB_PORT, DB_NAME,
 * DB_USER and DB_SSLMODE and no password: the CMS logs in with a token for
 * its workload identity, fetched for every new connection. Everywhere else,
 * DATABASE_URL is a plain connection string with a password.
 */
export function poolConfig(env: NodeJS.ProcessEnv = process.env): PoolConfig {
  if (!env.DB_HOST) return { connectionString: env.DATABASE_URL || '' }

  const credential = new DefaultAzureCredential()
  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT || 5432),
    database: env.DB_NAME,
    user: env.DB_USER,
    // DefaultAzureCredential caches the token and renews it before it expires.
    password: async () => (await credential.getToken(POSTGRES_SCOPE)).token,
    // The operator always says require; pg then also checks the certificate.
    ssl: env.DB_SSLMODE !== 'disable',
  }
}
