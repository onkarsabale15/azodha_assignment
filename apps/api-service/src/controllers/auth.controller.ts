import { Request, Response } from 'express';
import axios from 'axios';
import { prisma } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { AuthRequest } from '../middleware/auth.middleware';
import { OAuthStateManager } from '../utils/oauth-state';

class AuthPublisher extends Publisher<any> {
    protected exchange = 'domain.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
    protected routingKey = '';
}

export class AuthController {
    private readonly CLIENT_ID = process.env.TODOIST_CLIENT_ID!;
    private readonly CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET!;
    private readonly REDIRECT_URI = process.env.TODOIST_REDIRECT_URI || 'http://localhost:3001/auth/callback';

    authorize = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }
        const state = await OAuthStateManager.createState(req.user.id);
        const scope = 'data:read_write';
        const url = `https://todoist.com/oauth/authorize?client_id=${this.CLIENT_ID}&scope=${scope}&state=${state}&redirect_uri=${this.REDIRECT_URI}`;

        res.json({ url });
    }

    callback = async (req: Request, res: Response) => {
        const { code, state } = req.query;

        if (!code || !state) {
            res.status(400).json({ error: 'Missing code or state' });
            return;
        }

        const userId = await OAuthStateManager.validateState(state as string);
        if (!userId) {
            res.status(400).json({ error: 'Invalid or expired state' });
            return;
        }

        try {
            const tokenResponse = await axios.post('https://api.todoist.com/oauth/access_token', {
                client_id: this.CLIENT_ID,
                client_secret: this.CLIENT_SECRET,
                code,
                redirect_uri: this.REDIRECT_URI
            });

            const accessToken = tokenResponse.data.access_token;

            const syncResponse = await axios.post('https://api.todoist.com/sync/v9/sync',
                new URLSearchParams({
                    sync_token: '*',
                    resource_types: '["user"]'
                }),
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );

            const todoistUserId = syncResponse.data.user.id;

            await prisma.integration.upsert({
                where: {
                    userId_provider: {
                        userId: userId,
                        provider: 'TODOIST'
                    }
                },
                update: {
                    accessToken: accessToken,
                    externalUserId: todoistUserId.toString(),
                    status: 'ACTIVE',
                    lastSyncAt: new Date()
                },
                create: {
                    userId: userId,
                    provider: 'TODOIST',
                    accessToken: accessToken,
                    externalUserId: todoistUserId.toString(),
                    status: 'ACTIVE'
                }
            });

            this.triggerInitialSync(userId, todoistUserId.toString());

            res.send('Integration successful! You can close this window. Your local tasks are being synced.');
        } catch (error) {
            console.error('OAuth callback error:', error);
            res.status(500).json({ error: 'OAuth failed' });
        }
    }

    private triggerInitialSync = async (userId: string, externalUserId: string) => {
        try {
            const channel = RabbitMQConnection.getInstance().getChannel();
            const publisher = new AuthPublisher(channel);
            channel.publish('webhook.events', 'todoist.webhook', Buffer.from(JSON.stringify({
                user_id: externalUserId,
                event_name: 'initial_sync',
                event_data: {},
                internal_user_id: userId
            })));
            console.log(`[Auth] Triggered initial PULL sync for user ${userId} (ext: ${externalUserId})`);

            const projects = await prisma.project.findMany({
                where: { userId, externalId: null, isDeleted: false }
            });

            for (const project of projects) {
                await publisher.publish({
                    event: 'project.created',
                    data: project
                }, `project.created.${userId}`);
            }

            const tasks = await prisma.task.findMany({
                where: { userId, externalId: null, isDeleted: false }
            });

            for (const task of tasks) {
                await publisher.publish({
                    event: 'task.created',
                    data: task
                }, `task.created.${userId}`);
            }

            console.log(`[Auth] Triggered initial PUSH sync for ${projects.length} projects and ${tasks.length} tasks`);

        } catch (error) {
            console.error('[Auth] Failed to trigger initial sync:', error);
        }
    }

    revoke = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            await prisma.integration.updateMany({
                where: {
                    userId: req.user.id,
                    provider: 'TODOIST'
                },
                data: {
                    status: 'REVOKED',
                    accessToken: ''
                }
            });

            res.status(204).send();
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to revoke integration' });
        }
    }
}
