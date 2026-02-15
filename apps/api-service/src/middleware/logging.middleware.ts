import { Request, Response, NextFunction } from 'express';
import { createLogger } from '@packages/logger';

const logger = createLogger('api-service');

/**
 * Request logging middleware
 * Logs all incoming requests with trace context
 */
export function requestLoggingMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    // Attach logger to request for use in error handling
    (req as any).logger = logger;

    const start = Date.now();

    // Log request
    logger.info({
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('user-agent'),
    }, 'Incoming request');

    // Log response when finished
    res.on('finish', () => {
        const duration = Date.now() - start;

        logger.info({
            method: req.method,
            url: req.url,
            statusCode: res.statusCode,
            duration,
        }, 'Request completed');
    });

    next();
}
