import { Request, Response, NextFunction } from 'express';
import { trace, context } from '@opentelemetry/api';
import { createErrorResponse, ErrorMetadata } from '@packages/common';
import { extractErrorMetadata } from '@packages/logger';
import { AppError } from '../errors/app-error';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Sanitize error metadata for production
 * Removes sensitive information while keeping trace ID
 */
function sanitizeMetadata(metadata: ErrorMetadata): ErrorMetadata | undefined {
    if (isProduction) {
        // In production, only return trace-related info, no file/line details
        return undefined;
    }
    return metadata;
}

/**
 * Sanitize error details for production
 * Removes sensitive information from error details
 */
function sanitizeDetails(details: any): any {
    if (!details || isProduction) {
        return undefined;
    }
    return details;
}

/**
 * Global error handling middleware
 * Catches all errors and returns standardized error responses
 * Sanitizes sensitive data in production
 */
export function errorMiddleware(
    error: Error,
    req: Request,
    res: Response,
    next: NextFunction
) {
    // Get trace context
    const span = trace.getSpan(context.active());
    const traceId = span?.spanContext().traceId;

    // Extract error metadata for logging (always extract for logs)
    const metadata = extractErrorMetadata(error);

    // Log the error with full metadata (logs are internal, not exposed to users)
    const logger = (req as any).logger || console;
    logger.error({ error, metadata, traceId }, 'Request error');

    // Handle different error types
    if (error instanceof AppError) {
        // Custom application errors
        const response = createErrorResponse(
            error.message,
            error.code,
            sanitizeDetails(error.details), // Sanitize details
            traceId,
            sanitizeMetadata(metadata) // Sanitize metadata
        );

        return res.status(error.statusCode).json(response);
    }

    if (error instanceof ZodError) {
        // Zod validation errors - these are safe to expose
        const response = createErrorResponse(
            'Validation failed',
            'VALIDATION_ERROR',
            isProduction ? undefined : error.errors, // Hide validation details in production
            traceId,
            sanitizeMetadata(metadata)
        );

        return res.status(400).json(response);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
        // Prisma database errors - sanitize heavily
        let message = 'Database error';
        let statusCode = 500;

        switch (error.code) {
            case 'P2002':
                message = 'Resource already exists';
                statusCode = 409;
                break;
            case 'P2025':
                message = 'Resource not found';
                statusCode = 404;
                break;
        }

        const response = createErrorResponse(
            message,
            'DATABASE_ERROR',
            undefined, // Never expose Prisma error details
            traceId,
            sanitizeMetadata(metadata)
        );

        return res.status(statusCode).json(response);
    }

    // Unknown errors (500) - most sensitive, sanitize completely in production
    const response = createErrorResponse(
        isProduction ? 'Internal server error' : error.message,
        'INTERNAL_ERROR',
        undefined, // Never expose stack traces or internal details
        traceId,
        sanitizeMetadata(metadata)
    );

    return res.status(500).json(response);
}
