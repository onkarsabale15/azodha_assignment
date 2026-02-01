import { Response } from 'express';
import { prisma } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { AuthRequest } from '../middleware/auth.middleware';

class SyncPublisher extends Publisher<any> {
    protected exchange = 'domain.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
    protected routingKey = '';
}

export class SyncController {
    private publisher?: SyncPublisher;

    private getPublisher() {
        if (!this.publisher) {
            const channel = RabbitMQConnection.getInstance().getChannel();
            this.publisher = new SyncPublisher(channel);
        }
        return this.publisher;
    }

    trigger = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            await this.getPublisher().publish({
                event: 'sync.trigger',
                userId: req.user.id,
                timestamp: new Date()
            }, `sync.trigger.${req.user.id}`);

            res.status(202).json({
                status: 'queued',
                message: 'Sync has been triggered'
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to trigger sync' });
        }
    }

    status = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const integration = await prisma.integration.findFirst({
                where: { userId: req.user.id, provider: 'TODOIST' },
                select: {
                    lastSyncAt: true,
                    status: true
                }
            });

            if (!integration) {
                res.json({
                    last_sync_at: null,
                    sync_state: 'not_connected',
                    last_error: null
                });
                return;
            }

            res.json({
                last_sync_at: integration.lastSyncAt,
                sync_state: integration.status === 'ACTIVE' ? 'idle' : integration.status.toLowerCase(),
                last_error: null
            });
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch sync status' });
        }
    }
}
