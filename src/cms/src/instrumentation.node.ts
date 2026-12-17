import { startTelemetry } from '@ilag/shared/telemetry'
import { setTimeout } from 'node:timers/promises'

// Next names its own spans after the route, but too late for the metrics.
const ROUTES: [prefix: string, route: string][] = [
  ['/admin', '/admin/[[...segments]]'],
  ['/api/graphql', '/api/graphql'],
  ['/api/', '/api/[...slug]'],
]

const telemetry = startTelemetry({
  routeOf: (path) => ROUTES.find(([prefix]) => path.startsWith(prefix))?.[1],
})

// On SIGTERM Next finishes the requests it has and exits, without waiting for
// anyone else. Send what they left first, but never hold up a restart for long.
if (telemetry) {
  process.once('SIGTERM', () => {
    const exit = process.exit
    process.exit = ((code) => {
      const sent = telemetry.shutdown().catch(() => {})
      void Promise.race([sent, setTimeout(2_000)]).then(() => exit(code))
    }) as typeof process.exit
  })
}
