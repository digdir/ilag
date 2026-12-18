import type { AnyValue } from '@opentelemetry/api'

// What telemetry may never contain: who was looked up, what was searched for,
// login codes, values from the database, and who is asking. Names in free text
// can't be recognised, so don't log them.

const DROPPED_ATTRIBUTES = new Set([
  'client.address',
  'http.client_ip',
  'http.user_agent',
  'net.peer.ip',
  'network.peer.address',
  'network.peer.port',
  'url.query',
  'user_agent.original',
])

// Fields on logged errors that hold values: Drizzle's and PostgreSQL's.
const DROPPED_FIELDS = new Set(['detail', 'parameters', 'params', 'values', 'where'])

const RULES: [RegExp, string][] = [
  // Query strings, also in an address inside a message.
  [/(\/[^\s?"'<>]*)\?[^\s"'<>]*/g, '$1'],
  // The person, user or uploaded file an address is about.
  [/\/(folk|personer)\/[^/\s?#"'<>]+/g, '/$1/[id]'],
  [/\/brukere\/\d+/g, '/brukere/[id]'],
  [/\/media\/file\/[^/\s?#"'<>]+/g, '/media/file/[name]'],
  [/[\w.+-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g, '[email]'],
  // Values in errors from Drizzle and PostgreSQL.
  [/\nparams: [\s\S]*?(?=\n\s+at |$)/g, '\nparams: [removed]'],
  [/\)=\([^\n]*\)/g, ')=([removed])'],
  [/(invalid input [^:\n]*: )"[^\n]*"/g, '$1[removed]'],
]

export const redactText = (text: string) =>
  RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text)

/** SQL with its text literals removed. Values sent as parameters are never in it. */
export const redactSql = (sql: string) => sql.replace(/'(?:[^']|'')*'/g, "'?'")

function redactValue(value: AnyValue): AnyValue {
  if (typeof value === 'string') return redactText(value)
  if (Array.isArray(value)) return value.map(redactValue)
  if (value && typeof value === 'object' && !(value instanceof Uint8Array)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !DROPPED_FIELDS.has(key))
        .map(([key, field]) => [key, redactValue(field as AnyValue)]),
    )
  }
  return value
}

/** Removes personal data from the attributes of a span, span event or log record. */
export function redactAttributes(attributes: Record<string, AnyValue | undefined>): void {
  for (const [key, value] of Object.entries(attributes)) {
    if (DROPPED_ATTRIBUTES.has(key) || DROPPED_FIELDS.has(key)) delete attributes[key]
    else if (key === 'db.query.text' || key === 'db.statement') attributes[key] = redactSql(String(value))
    else attributes[key] = redactValue(value as AnyValue)
  }
}
