import { Response, NextFunction } from 'express';
import { prisma } from '@packages/database';
import { AuthRequest } from '../middleware/auth.middleware';
import { TriggerSyncResponse, SyncStatusResponse } from '@packages/common';
import { UnauthorizedError, NotFoundError, IntegrationError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

export class SyncController {

    trigger = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const integration = await prisma.integration.findFirst({
                where: {
                    userId: req.user.id,
                    provider: 'TODOIST',
                    status: 'ACTIVE'
                }
            });

            if (!integration) {
                throw new NotFoundError('No active Todoist integration found');
            }

            // Trigger sync logic would go here
            // For now, just return success

            const response: TriggerSyncResponse = {
                status: 'triggered',
                message: 'Sync has been triggered'
            };

            setSuccessMessage(res, 'Sync triggered successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }

    status = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const integration = await prisma.integration.findFirst({
                where: {
                    userId: req.user.id,
                    provider: 'TODOIST',
                    status: 'ACTIVE'
                }
            });

            // Return format expected by frontend
            const response = {
                connected: !!integration,
                todoistUserId: integration?.externalUserId || undefined,
                lastSyncedAt: integration?.lastSyncAt?.toISOString() || undefined
            };

            setSuccessMessage(res, 'Sync status retrieved successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }
}
