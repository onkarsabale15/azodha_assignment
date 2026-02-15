import { WebTracerProvider, BatchSpanProcessor } from '@opentelemetry/sdk-trace-web';
import { Resource } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { FetchInstrumentation } from '@opentelemetry/instrumentation-fetch';
import { XMLHttpRequestInstrumentation } from '@opentelemetry/instrumentation-xml-http-request';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ZoneContextManager } from '@opentelemetry/context-zone';

let isInitialized = false;

export function initBrowserInstrumentation(
    serviceName: string = 'frontend',
    apiBaseUrl?: string | RegExp
): void {
    if (isInitialized || typeof window === 'undefined') {
        return;
    }

    const otlpEndpoint =
        (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_OTLP_ENDPOINT) ||
        'http://localhost:4318/v1/traces';

    const resource = new Resource({
        [ATTR_SERVICE_NAME]: serviceName,
    });

    const provider = new WebTracerProvider({
        resource,
    });

    // Frontend stays on HTTP
    const exporter = new OTLPTraceExporter({
        url: otlpEndpoint,
    });

    provider.addSpanProcessor(new BatchSpanProcessor(exporter));

    provider.register({
        contextManager: new ZoneContextManager(),
    });

    const corsUrls: (string | RegExp)[] = [];
    if (apiBaseUrl) {
        corsUrls.push(apiBaseUrl);
    } else {
        corsUrls.push(/localhost:\d+/);
    }

    registerInstrumentations({
        instrumentations: [
            new FetchInstrumentation({
                propagateTraceHeaderCorsUrls: corsUrls,
                clearTimingResources: true,
            }),
            new XMLHttpRequestInstrumentation({
                propagateTraceHeaderCorsUrls: corsUrls,
            }),
        ],
    });

    isInitialized = true;
    console.log(`[tracer] Browser OTel initialized for "${serviceName}"`);
}
