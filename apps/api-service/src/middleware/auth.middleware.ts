import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { createLogger } from '@packages/logger';

const logger = createLogger('api:auth-middleware');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
    };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({ error: 'No token provided' });
            return;
        }

        const token = authHeader.substring(7);

        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
        req.user = decoded;

        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid or expired token' });
    }
};

/**
 * Flexible auth middleware that accepts token from query parameter or Authorization header
 * Used for OAuth redirects where we can't easily set headers
 */
export const authMiddlewareFlexible = (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        // Try to get token from query parameter first (for OAuth redirects)
        let token = req.query.token as string;

        // If not in query, try Authorization header
        if (!token) {
            const authHeader = req.headers.authorization;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                token = authHeader.substring(7);
            }
        }

        if (!token) {
            res.status(401).json({ error: 'No token provided' });
            return;
        }

        const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
        req.user = decoded;

        next();
    } catch (error) {
        logger.error(error as Error, 'Auth Middleware Error');
        res.status(401).json({ error: 'Invalid or expired token' });
    }
};
