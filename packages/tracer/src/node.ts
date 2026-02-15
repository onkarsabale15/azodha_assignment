import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-grpc';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-grpc';
import { BatchLogRecordProcessor } from '@opentelemetry/sdk-logs';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { Resource } from '@opentelemetry/resources';
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { PrismaInstrumentation } from '@prisma/instrumentation';
import { AmqplibInstrumentation } from '@opentelemetry/instrumentation-amqplib';
import { PinoInstrumentation } from '@opentelemetry/instrumentation-pino';
import { InstrumentationConfig, getOtlpGrpcEndpoint } from './config';
import { createLogger } from '@packages/logger';

const logger = createLogger('tracer');

let sdk: NodeSDK | null = null;

export function initNodeInstrumentation(
    serviceName: string,
    config?: Partial<InstrumentationConfig>
): void {
    if (sdk) {
        logger.warn(`[tracer] Already initialized for ${serviceName}, skipping.`);
        return;
    }

    const fullConfig: InstrumentationConfig = {
        serviceName,
        ...config,
    };

    const endpoint = getOtlpGrpcEndpoint(fullConfig);

    const resource = new Resource({
        [SEMRESATTRS_SERVICE_NAME]: serviceName,
    });

    // --- Trace Exporter (gRPC) ---
    const traceExporter = new OTLPTraceExporter({
        url: endpoint,
    });

    // --- Log Exporter (gRPC) ---
    const logExporter = new OTLPLogExporter({
        url: endpoint,
    });
    const logRecordProcessor = new BatchLogRecordProcessor(logExporter);

    // --- Metric Exporter (gRPC) ---
    const metricExporter = new OTLPMetricExporter({
        url: endpoint,
    });
    const metricReader = new PeriodicExportingMetricReader({
        exporter: metricExporter,
        exportIntervalMillis: 30000,
    });

    // --- NodeSDK ---
    sdk = new NodeSDK({
        resource,
        traceExporter,
        logRecordProcessor,
        metricReader,
        instrumentations: [
            getNodeAutoInstrumentations({
                '@opentelemetry/instrumentation-fs': { enabled: false },
                '@opentelemetry/instrumentation-express': { enabled: true },
                '@opentelemetry/instrumentation-http': { enabled: true },
                '@opentelemetry/instrumentation-pino': { enabled: false },
            }),
            new PrismaInstrumentation(),
            new AmqplibInstrumentation(),
            new PinoInstrumentation(),
        ],
    });

    sdk.start();

    console.log(`[tracer] OTel (gRPC) initialized for "${serviceName}" → ${endpoint}`);

    const shutdown = () => {
        sdk?.shutdown()
            .then(() => console.log('[tracer] OTel shut down successfully'))
            .catch((err) => console.error('[tracer] OTel shutdown error', err))
            .finally(() => process.exit(0));
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
}
