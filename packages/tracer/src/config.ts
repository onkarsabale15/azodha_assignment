/**
 * Shared OTel configuration used by both Node and Browser instrumentation.
 */

export interface InstrumentationConfig {
    serviceName: string;
    /** OTLP endpoint base URL. Defaults to http://localhost:4317 for gRPC, 4318 for HTTP */
    otlpEndpoint?: string;
    /** Enable console debug logging for OTel internals */
    debug?: boolean;
}

export function getOtlpGrpcEndpoint(config: InstrumentationConfig): string {
    return (
        config.otlpEndpoint ||
        process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
        'http://localhost:4317'
    );
}

export function getOtlpHttpEndpoint(config: InstrumentationConfig): string {
    return (
        config.otlpEndpoint ||
        process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
        'http://localhost:4318'
    );
}
