import { context } from '@opentelemetry/api'
import { getRPCMetadata } from '@opentelemetry/core'

/**
 * Names the request being handled after its route, such as /folk/[id], in
 * traces and metrics. Does nothing when telemetry is off.
 */
export function setRoute(route: string | undefined): void {
  const request = getRPCMetadata(context.active())
  if (request && route) request.route = route
}
