/**
 * Standard error codes used across the application
 */
export enum ErrorCode {
    // Validation errors (400)
    VALIDATION_ERROR = 'VALIDATION_ERROR',
    INVALID_INPUT = 'INVALID_INPUT',

    // Authentication errors (401)
    UNAUTHORIZED = 'UNAUTHORIZED',
    INVALID_TOKEN = 'INVALID_TOKEN',
    TOKEN_EXPIRED = 'TOKEN_EXPIRED',
    INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',

    // Authorization errors (403)
    FORBIDDEN = 'FORBIDDEN',
    INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',

    // Not found errors (404)
    NOT_FOUND = 'NOT_FOUND',
    RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',

    // Conflict errors (409)
    CONFLICT = 'CONFLICT',
    DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',

    // Server errors (500)
    INTERNAL_ERROR = 'INTERNAL_ERROR',
    DATABASE_ERROR = 'DATABASE_ERROR',
    EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',

    // Integration errors
    INTEGRATION_ERROR = 'INTEGRATION_ERROR',
    SYNC_ERROR = 'SYNC_ERROR',
    TODOIST_API_ERROR = 'TODOIST_API_ERROR',
}

/**
 * HTTP status codes mapped to error types
 */
export const ErrorStatusMap: Record<ErrorCode, number> = {
    [ErrorCode.VALIDATION_ERROR]: 400,
    [ErrorCode.INVALID_INPUT]: 400,

    [ErrorCode.UNAUTHORIZED]: 401,
    [ErrorCode.INVALID_TOKEN]: 401,
    [ErrorCode.TOKEN_EXPIRED]: 401,
    [ErrorCode.INVALID_CREDENTIALS]: 401,

    [ErrorCode.FORBIDDEN]: 403,
    [ErrorCode.INSUFFICIENT_PERMISSIONS]: 403,

    [ErrorCode.NOT_FOUND]: 404,
    [ErrorCode.RESOURCE_NOT_FOUND]: 404,

    [ErrorCode.CONFLICT]: 409,
    [ErrorCode.DUPLICATE_RESOURCE]: 409,

    [ErrorCode.INTERNAL_ERROR]: 500,
    [ErrorCode.DATABASE_ERROR]: 500,
    [ErrorCode.EXTERNAL_SERVICE_ERROR]: 500,
    [ErrorCode.INTEGRATION_ERROR]: 500,
    [ErrorCode.SYNC_ERROR]: 500,
    [ErrorCode.TODOIST_API_ERROR]: 500,
};
