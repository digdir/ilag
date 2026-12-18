// CommonJS on purpose: the exporters' ES modules load @grpc/grpc-js in a way
// Next's bundler doesn't see, so the CMS's image would lack it and send nothing.
const { OTLPLogExporter } = require('@opentelemetry/exporter-logs-otlp-grpc')
const { OTLPMetricExporter } = require('@opentelemetry/exporter-metrics-otlp-grpc')
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-grpc')

module.exports = { OTLPLogExporter, OTLPMetricExporter, OTLPTraceExporter }
