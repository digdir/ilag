import { diag, DiagConsoleLogger, DiagLogLevel, SeverityNumber } from '@opentelemetry/api'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto'
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg'
import { PinoInstrumentation } from '@opentelemetry/instrumentation-pino'
import { RuntimeNodeInstrumentation } from '@opentelemetry/instrumentation-runtime-node'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { BatchLogRecordProcessor, type LogRecordProcessor } from '@opentelemetry/sdk-logs'
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics'
import { NodeSDK } from '@opentelemetry/sdk-node'
import { BatchSpanProcessor, type ReadableSpan, type SpanProcessor } from '@opentelemetry/sdk-trace'

// With their extensions: the frontend runs this file in Node as it is.
import grpcExporters from './grpcExporters.cjs'
import { redactAttributes, redactText } from './redact.ts'
import { setRoute } from './route.ts'

// Health checks and static files, which would drown out what people do.
const IGNORED_PATHS = /^\/(health\/?$|api\/health\/?$|_astro\/|_next\/(static|image)|favicon)/

export const isIgnoredPath = (url = '/') => IGNORED_PATHS.test(url.split('?')[0]!)

/** Cleans every span before the processors after it send it. */
export const redactSpans: SpanProcessor = {
  onStart() {},
  onEnd(span: ReadableSpan) {
    const mutable = span as { name: string }
    mutable.name = redactText(span.name)
    redactAttributes(span.attributes)
    for (const event of span.events) redactAttributes(event.attributes ?? {})
    if (span.status.message) span.status.message = redactText(span.status.message)
  },
  forceFlush: async () => {},
  shutdown: async () => {},
}

/** Passes on warnings and errors, cleaned, and drops the rest. */
export const redactLogs = (next: LogRecordProcessor): LogRecordProcessor => ({
  onEmit(record, context) {
    if ((record.severityNumber ?? 0) < SeverityNumber.WARN) return
    if (typeof record.body === 'string') record.setBody(redactText(record.body))
    redactAttributes(record.attributes)
    next.onEmit(record, context)
  },
  forceFlush: () => next.forceFlush(),
  shutdown: () => next.shutdown(),
})

/**
 * Sends traces, metrics and logs to OTEL_EXPORTER_OTLP_ENDPOINT, and does
 * nothing without it. OTEL_TRACES_EXPORTER, OTEL_METRICS_EXPORTER and
 * OTEL_LOGS_EXPORTER set to `none` turn one of them off.
 *
 * `routeOf` gives a path its route, for a server that can't call setRoute.
 */
export function startTelemetry({
  env = process.env,
  routeOf,
}: {
  env?: Record<string, string | undefined>
  routeOf?: (path: string) => string | undefined
} = {}): NodeSDK | undefined {
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT) return

  // Otherwise a wrong address or a collector that is down goes unnoticed.
  if (!env.OTEL_LOG_LEVEL) diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR)

  const exporters =
    env.OTEL_EXPORTER_OTLP_PROTOCOL === 'grpc'
      ? grpcExporters
      : { OTLPLogExporter, OTLPMetricExporter, OTLPTraceExporter }
  const on = (signal: 'TRACES' | 'METRICS' | 'LOGS') => env[`OTEL_${signal}_EXPORTER`] !== 'none'

  // Built here, not by the SDK from the environment, to clean what is sent.
  const sdk = new NodeSDK({
    spanProcessors: on('TRACES')
      ? [redactSpans, new BatchSpanProcessor({ exporter: new exporters.OTLPTraceExporter() })]
      : [],
    metricReaders: on('METRICS')
      ? [
          new PeriodicExportingMetricReader({
            exporter: new exporters.OTLPMetricExporter(),
            exportIntervalMillis: Number(env.OTEL_METRIC_EXPORT_INTERVAL) || 60_000,
          }),
        ]
      : [],
    logRecordProcessors: on('LOGS')
      ? [redactLogs(new BatchLogRecordProcessor({ exporter: new exporters.OTLPLogExporter() }))]
      : [],
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (request) => isIgnoredPath(request.url),
        requireParentforOutgoingSpans: true,
        // Runs for outgoing requests too, which have no `url`.
        requestHook: (_span, request) => {
          if ('url' in request && request.url) setRoute(routeOf?.(request.url))
        },
      }),
      new UndiciInstrumentation({ requireParentforSpans: true }),
      // The job queue asks the database every 10 seconds, outside any request.
      new PgInstrumentation({ requireParentSpan: true, ignoreConnectSpans: true }),
      new PinoInstrumentation(),
      new RuntimeNodeInstrumentation(),
    ],
  })
  sdk.start()
  // The instrumentation takes hold when http is loaded again, so do it before the first request.
  process.getBuiltinModule('http')
  return sdk
}
