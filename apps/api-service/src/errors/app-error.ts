import { ErrorCode, ErrorStatusMap } from '@packages/common';

/**
 * Base application error class
 * All custom errors should extend this class
 */
export class AppError extends Error {
    public readonly code: ErrorCode;
    public readonly statusCode: number;
    public readonly details?: any;
    public readonly isOperational: boolean;

    constructor(
        message: string,
        code: ErrorCode,
        details?: any,
        isOperational: boolean = true
    ) {
        super(message);

        this.name = this.constructor.name;
        this.code = code;
        this.statusCode = ErrorStatusMap[code] || 500;
        this.details = details;
        this.isOperational = isOperational;

        // Capture stack trace
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Validation error (400)
 */
export class ValidationError extends AppError {
    constructor(message: string = 'Validation failed', details?: any) {
        super(message, ErrorCode.VALIDATION_ERROR, details);
    }
}

/**
 * Unauthorized error (401)
 */
export class UnauthorizedError extends AppError {
    constructor(message: string = 'Unauthorized', details?: any) {
        super(message, ErrorCode.UNAUTHORIZED, details);
    }
}

/**
 * Invalid token error (401)
 */
export class InvalidTokenError extends AppError {
    constructor(message: string = 'Invalid or expired token', details?: any) {
        super(message, ErrorCode.INVALID_TOKEN, details);
    }
}

/**
 * Invalid credentials error (401)
 */
export class InvalidCredentialsError extends AppError {
    constructor(message: string = 'Invalid credentials', details?: any) {
        super(message, ErrorCode.INVALID_CREDENTIALS, details);
    }
}

/**
 * Forbidden error (403)
 */
export class ForbiddenError extends AppError {
    constructor(message: string = 'Forbidden', details?: any) {
        super(message, ErrorCode.FORBIDDEN, details);
    }
}

/**
 * Not found error (404)
 */
export class NotFoundError extends AppError {
    constructor(message: string = 'Resource not found', details?: any) {
        super(message, ErrorCode.NOT_FOUND, details);
    }
}

/**
 * Conflict error (409)
 */
export class ConflictError extends AppError {
    constructor(message: string = 'Resource already exists', details?: any) {
        super(message, ErrorCode.CONFLICT, details);
    }
}

/**
 * Integration error (500)
 */
export class IntegrationError extends AppError {
    constructor(message: string = 'Integration error', details?: any) {
        super(message, ErrorCode.INTEGRATION_ERROR, details);
    }
}

/**
 * Sync error (500)
 */
export class SyncError extends AppError {
    constructor(message: string = 'Sync failed', details?: any) {
        super(message, ErrorCode.SYNC_ERROR, details);
    }
}
