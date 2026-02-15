import pino from 'pino';
import { trace, context } from '@opentelemetry/api';
import { extractErrorMetadata, formatErrorMetadata } from './error-metadata';

/**
 * Create a structured Pino logger with OpenTelemetry trace context injection.
 *
 * Every log entry automatically includes `traceId`, `spanId`, and `traceFlags`
 * from the active OTel span, allowing logs to be correlated with traces
 * in SigNoz or any other observability backend.
 *
 * @param serviceName - Human-readable service name for log identification
 */
export function createLogger(serviceName: string) {
    const isDev = process.env.NODE_ENV !== 'production';

    return pino({
        name: serviceName,
        level: process.env.LOG_LEVEL || 'info',

        // Inject trace context into every log entry
        mixin() {
            const span = trace.getSpan(context.active());
            if (span) {
                const spanContext = span.spanContext();
                return {
                    traceId: spanContext.traceId,
                    spanId: spanContext.spanId,
                    traceFlags: spanContext.traceFlags,
                };
            }
            return {};
        },

        // Custom serializers for enriched error logging
        serializers: {
            err: pino.stdSerializers.err,
            error(error: Error) {
                const metadata = extractErrorMetadata(error);
                return {
                    type: error.name,
                    message: error.message,
                    stack: error.stack,
                    metadata: {
                        file: metadata.file,
                        line: metadata.line,
                        function: metadata.function,
                    },
                    location: formatErrorMetadata(metadata),
                };
            },
        },

        transport: isDev
            ? {
                target: 'pino-pretty',
                options: {
                    colorize: true,
                    translateTime: 'SYS:standard',
                    ignore: 'pid,hostname',
                },
            }
            : undefined,

        redact: {
            paths: ['password', 'token', 'client_secret', 'Authorization', 'access_token', 'refresh_token'],
            censor: '[REDACTED]',
        },
    });
}
