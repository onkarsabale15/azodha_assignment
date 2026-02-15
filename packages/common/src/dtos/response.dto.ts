/**
 * Standard API Response wrapper
 * All API responses follow this structure for consistency
 */
export interface ApiResponse<T = any> {
    /** Response type: success, error, or warning */
    type: 'success' | 'error' | 'warning';

    /** Human-readable message describing the result */
    message: string;

    /** Response payload - actual data for success, error details for errors */
    data: T;
}

/**
 * Success response data
 */
export type SuccessResponse<T = any> = ApiResponse<T> & {
    type: 'success';
};

/**
 * Error response data structure
 */
export interface ErrorData {
    /** Error code for programmatic handling */
    code: string;

    /** Detailed error information */
    details?: any;

    /** OpenTelemetry trace ID for debugging */
    traceId?: string;

    /** Error metadata for auto-healing */
    metadata?: ErrorMetadata;
}

/**
 * Error metadata extracted from stack traces
 * Used for auto-healing and RCA
 */
export interface ErrorMetadata {
    /** File where error occurred */
    file?: string;

    /** Line number in the file */
    line?: number;

    /** Function/method name */
    function?: string;

    /** Full stack trace */
    stack?: string;
}

/**
 * Error response
 */
export type ErrorResponse = ApiResponse<ErrorData> & {
    type: 'error';
};

/**
 * Warning response data
 */
export interface WarningData<T = any> {
    /** Warning messages */
    warnings: string[];

    /** Actual result data */
    result: T;
}

/**
 * Warning response
 */
export type WarningResponse<T = any> = ApiResponse<WarningData<T>> & {
    type: 'warning';
};

/**
 * Helper function to create success response
 */
export function createSuccessResponse<T>(
    message: string,
    data: T
): SuccessResponse<T> {
    return {
        type: 'success',
        message,
        data,
    };
}

/**
 * Helper function to create error response
 */
export function createErrorResponse(
    message: string,
    code: string,
    details?: any,
    traceId?: string,
    metadata?: ErrorMetadata
): ErrorResponse {
    return {
        type: 'error',
        message,
        data: {
            code,
            details,
            traceId,
            metadata,
        },
    };
}

/**
 * Helper function to create warning response
 */
export function createWarningResponse<T>(
    message: string,
    warnings: string[],
    result: T
): WarningResponse<T> {
    return {
        type: 'warning',
        message,
        data: {
            warnings,
            result,
        },
    };
}
