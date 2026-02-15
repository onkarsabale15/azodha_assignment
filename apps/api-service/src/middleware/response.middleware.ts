import { Request, Response, NextFunction } from 'express';
import { createSuccessResponse } from '@packages/common';

/**
 * Response wrapper middleware
 * Wraps successful responses in standard format
 * 
 * Usage: Add this middleware BEFORE route handlers
 * Controllers should use res.locals.data to set response data
 */
export function responseMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    // Store original json method
    const originalJson = res.json.bind(res);

    // Override json method to wrap response
    res.json = function (data: any) {
        // If already in standard format, don't wrap
        if (data && typeof data === 'object' && 'type' in data && 'message' in data) {
            return originalJson(data);
        }

        // Wrap in success response
        const response = createSuccessResponse(
            res.locals.message || 'Success',
            data
        );

        return originalJson(response);
    };

    next();
}

/**
 * Helper to set success message
 * Controllers can use this to set custom success messages
 */
export function setSuccessMessage(res: Response, message: string) {
    res.locals.message = message;
}
