// Loaded before the server, with `node --import`, so the instrumentation is in
// place when the server loads node:http. Node runs it without a build.
import { startTelemetry } from '@ilag/shared/telemetry'

startTelemetry()
