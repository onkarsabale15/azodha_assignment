import { Consumer } from '@packages/messaging';
import { prisma } from '@packages/database';
import { TodoistClient } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';

interface WebhookPayload {
    user_id: string | number;
    event_name: string;
    event_data: any;
    internal_user_id?: string;
}

export class PullSyncConsumer extends Consumer<WebhookPayload> {
    protected queue = 'q.webhook.todoist';
    protected exchange = 'webhook.events';
    protected routingKey = 'todoist.webhook';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'direct';

    async onMessage(data: WebhookPayload, msg: amqp.Message): Promise<void> {
        console.log(`[PullSync] Webhook received: ${data.event_name} for Todoist User ${data.user_id}`);

        let integration;

        if (data.internal_user_id) {
            integration = await prisma.integration.findFirst({
                where: { userId: data.internal_user_id, provider: 'TODOIST' }
            });
        } else {
            integration = await prisma.integration.findFirst({
                where: { externalUserId: String(data.user_id) }
            });
        }

        if (!integration) {
            console.warn(`[PullSync] Unknown Todoist User ID ${data.user_id}`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);
        const syncToken = integration.syncToken || '*';

        try {
            console.log(`[PullSync] Fetching changes since token: ${syncToken}`);
            const syncRes = await client.sync(syncToken, ['items', 'projects']);

            if (syncRes.projects) {
                for (const project of syncRes.projects) {
                    await this.processProject(integration.userId, project);
                }
            }

            if (syncRes.items) {
                for (const item of syncRes.items) {
                    await this.processItem(integration.userId, item);
                }
            }

            await prisma.integration.update({
                where: { id: integration.id },
                data: {
                    syncToken: syncRes.sync_token,
                    lastSyncAt: new Date()
                }
            });
            console.log(`[PullSync] Sync complete. New Token: ${syncRes.sync_token}`);

        } catch (error) {
            console.error('[PullSync] Failed to sync', error);
        }
    }

    private async processProject(userId: string, project: any) {
        const isDeleted = project.is_deleted || project.is_archived;

        if (isDeleted) {
            await prisma.project.updateMany({
                where: { externalId: project.id, userId },
                data: { isDeleted: true }
            });
            return;
        }

        const existing = await prisma.project.findFirst({
            where: { externalId: project.id, userId }
        });

        if (existing) {
            await prisma.project.update({
                where: { id: existing.id },
                data: {
                    name: project.name,
                    isDeleted: false
                }
            });
        } else {
            await prisma.project.create({
                data: {
                    userId,
                    name: project.name,
                    externalId: project.id,
                    isDeleted: false
                }
            });
        }
    }

    private async processItem(userId: string, item: any) {
        if (item.is_deleted) {
            await prisma.task.updateMany({
                where: { externalId: item.id, userId },
                data: { isDeleted: true }
            });
            return;
        }


        let projectId = undefined;
        if (item.project_id) {
            const proj = await prisma.project.findFirst({
                where: { externalId: item.project_id, userId }
            });
            projectId = proj?.id;
        }

        const existing = await prisma.task.findUnique({
            where: { userId_externalId: { userId, externalId: item.id } }
        });

        if (existing) {
            console.log(`[PullSync] processing item ${item.id}: checked=${item.checked} (type: ${typeof item.checked}), content="${item.content}"`);

            await prisma.task.update({
                where: { id: existing.id },
                data: {
                    content: item.content,
                    description: item.description,
                    isCompleted: item.checked === 1 || item.checked === true,
                    externalUpdatedAt: new Date(),
                    ...(projectId ? { projectId } : {})
                }
            });
        } else {
            if (!projectId) {
                const defaultProject = await prisma.project.findFirst({ where: { userId } });
                projectId = defaultProject?.id;
            }

            if (!projectId) return;

            await prisma.task.create({
                data: {
                    userId,
                    projectId,
                    externalId: item.id,
                    content: item.content,
                    isCompleted: item.checked === 1 || item.checked === true,
                    description: item.description,
                    localUpdatedAt: new Date(),
                    externalUpdatedAt: new Date(),
                    lastSyncedAt: new Date()
                }
            });
        }
    }
}
