import { Request, Response, NextFunction } from 'express';
import axios from 'axios';
import { prisma } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { AuthRequest } from '../middleware/auth.middleware';
import { OAuthStateManager } from '../utils/oauth-state';
import { AuthorizeResponse } from '@packages/common';
import { UnauthorizedError, ValidationError, IntegrationError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

class AuthPublisher extends Publisher<any> {
    protected exchange = 'domain.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
    protected routingKey = '';
}

export class AuthController {
    private readonly CLIENT_ID = process.env.TODOIST_CLIENT_ID!;
    private readonly CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET!;
    private readonly REDIRECT_URI = process.env.TODOIST_REDIRECT_URI || 'http://localhost:3001/auth/callback';

    authorize = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const state = await OAuthStateManager.createState(req.user.id);
            const scope = 'data:read_write';
            const url = `https://todoist.com/oauth/authorize?client_id=${this.CLIENT_ID}&scope=${scope}&state=${state}&redirect_uri=${encodeURIComponent(this.REDIRECT_URI)}`;
            console.log({url});

            // Redirect user to Todoist OAuth page
            res.redirect(url);
        } catch (error) {
            next(error);
        }
    }

    callback = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { code, state } = req.query;

            if (!code || !state) {
                throw new ValidationError('Missing code or state');
            }

            const userId = await OAuthStateManager.validateState(state as string);
            if (!userId) {
                throw new ValidationError('Invalid or expired state');
            }

            const tokenResponse = await axios.post('https://api.todoist.com/oauth/access_token', {
                client_id: this.CLIENT_ID,
                client_secret: this.CLIENT_SECRET,
                code,
                redirect_uri: this.REDIRECT_URI
            });

            const accessToken = tokenResponse.data.access_token;
            console.log({accessToken});

            const syncResponse = await axios.get('https://api.todoist.com/api/v1/user',
                {
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );
            console.log({syncResponse});

            const todoistUserId = syncResponse.data.id;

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

            await this.triggerInitialSync(userId, todoistUserId.toString());

            // For OAuth callback, send HTML response with redirect
            res.status(302);
            res.setHeader('Location', process.env.FRONTEND_URL || 'http://localhost:3000');
            setSuccessMessage(res, 'Integration successful');
            res.send('Integration successful! You can close this window. Your local tasks are being synced.');
        } catch (error) {
            next(error);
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

    revoke = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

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

            setSuccessMessage(res, 'Integration revoked successfully');
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}
