import { Consumer } from '@packages/messaging';
import { prisma } from '@packages/database';
import { TodoistClient } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';

interface WebhookPayload {
    user_id: string | number; // Todoist User ID
    event_name: string;
    event_data: any;
}

export class PullSyncConsumer extends Consumer<WebhookPayload> {
    protected queue = 'q.webhook.todoist';
    protected exchange = 'webhook.events';
    protected routingKey = 'todoist.webhook';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'direct';

    async onMessage(data: WebhookPayload, msg: amqp.Message): Promise<void> {
        console.log(`[PullSync] Webhook received: ${data.event_name} for Todoist User ${data.user_id}`);

        // 1. Find the User by External ID
        const integration = await prisma.integration.findFirst({
            where: { externalUserId: String(data.user_id) }
        });

        if (!integration) {
            // Optimization: If we haven't stored the externalUserId yet (first sync), try to look up by user logic or just fail.
            // For LLD: Assuming we saved externalUserId during OAuth or initial sync.
            console.warn(`[PullSync] Unknown Todoist User ID ${data.user_id}`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);
        const syncToken = integration.syncToken || '*';

        try {
            // 2. Perform Incremental Sync
            console.log(`[PullSync] Fetching changes since token: ${syncToken}`);
            const syncRes = await client.sync(syncToken, ['items', 'projects']);

            // 3. Process Projects (Sync projects first ideally to satisfy FKs if strict, though here unrelated)
            if (syncRes.projects) {
                for (const project of syncRes.projects) {
                    await this.processProject(integration.userId, project);
                }
            }

            // 4. Process Items
            if (syncRes.items) {
                for (const item of syncRes.items) {
                    await this.processItem(integration.userId, item);
                }
            }

            // 5. Update Sync Token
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
        // Handle Delete or Archive as "Deleted" locally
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
                    isDeleted: false // Ensure it's active if unarchived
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

        const existing = await prisma.task.findUnique({
            where: { userId_externalId: { userId, externalId: item.id } }
        });

        if (existing) {
            await prisma.task.update({
                where: { id: existing.id },
                data: {
                    content: item.content,
                    isCompleted: item.checked === 1,
                    externalUpdatedAt: new Date(),
                }
            });
        } else {
            const project = await prisma.project.findFirst({ where: { userId } });
            if (!project) return;

            await prisma.task.create({
                data: {
                    userId,
                    projectId: project.id,
                    externalId: item.id,
                    content: item.content,
                    isCompleted: item.checked === 1,
                    description: item.description,
                    localUpdatedAt: new Date(),
                    externalUpdatedAt: new Date(),
                    lastSyncedAt: new Date()
                }
            });
        }
    }
}
