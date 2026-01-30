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

            // 3. Process Items
            if (syncRes.items) {
                for (const item of syncRes.items) {
                    await this.processItem(integration.userId, item);
                }
            }

            // 4. Update Sync Token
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

    private async processItem(userId: string, item: any) {
        if (item.is_deleted) {
            await prisma.task.updateMany({
                where: { externalId: item.id, userId },
                data: { isDeleted: true }
            });
            return;
        }

        // Conflict Resolution / Upsert
        // We trust Todoist timestamp vs Local timestamp?
        // Simple strategy: Always update local content if it matches externalId

        const existing = await prisma.task.findUnique({
            where: { userId_externalId: { userId, externalId: item.id } }
        });

        if (existing) {
            // Update
            await prisma.task.update({
                where: { id: existing.id },
                data: {
                    content: item.content,
                    isCompleted: item.checked === 1,
                    externalUpdatedAt: new Date(),
                    // Avoid infinite loop: don't update 'updatedAt' such that it triggers Push?
                    // Ideally, we disable the Prisma middleware or flag this update as 'FROM_SYNC'
                }
            });
        } else {
            // Create (or Link if similar exists?)
            // For safety, assume new.

            // Check for race condition: Created locally recently with same content?
            // Skipped for MVP.

            // We need a Project ID. If item.project_id is set, we need to find/create local project.
            // Simplified: Mapping to a "Inbox" or default project if not found.
            const project = await prisma.project.findFirst({ where: { userId } }); // Hack: Pick any project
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
