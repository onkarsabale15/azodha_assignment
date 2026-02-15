// Node-side instrumentation (backend services)
export { initNodeInstrumentation } from './node';

// Browser-side instrumentation (frontend)
export { initBrowserInstrumentation } from './browser';

// Shared config
export { InstrumentationConfig, getOtlpGrpcEndpoint, getOtlpHttpEndpoint } from './config';

// Re-export OTel API for convenience (so consumers don't need a separate dep)
export { trace, context, SpanStatusCode } from '@opentelemetry/api';
export type { Span, Tracer } from '@opentelemetry/api';
