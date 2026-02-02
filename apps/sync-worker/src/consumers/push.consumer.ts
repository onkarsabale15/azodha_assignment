import { Consumer } from '@packages/messaging';
import { prisma, Task } from '@packages/database';
import { TodoistClient, SyncCommand } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';
import crypto from 'crypto';

export class PushSyncConsumer extends Consumer<Task> {
    protected queue = 'q.sync.push';
    protected exchange = 'domain.events';
    protected routingKey = 'task.#';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'topic';

    async onMessage(message: any, msg: amqp.Message): Promise<void> {
        const data = message.data || message;
        console.log(`[PushSync] Received task event for Task ID: ${data.id}. Content: "${data.content}"`);

        const integration = await prisma.integration.findFirst({
            where: { userId: data.userId, status: 'ACTIVE' }
        });

        if (!integration || !integration.accessToken) {
            console.log(`[PushSync] No active integration for user ${data.userId}. Skipping.`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        try {
            const task = await prisma.task.findUnique({
                where: { id: data.id },
                include: { project: true }
            });

            if (!task) return;

            const externalProjectId = task.project?.externalId;

            if (!data.externalId) {
                const tempId = data.id;
                const command: SyncCommand = {
                    type: 'item_add',
                    temp_id: tempId,
                    uuid: crypto.randomUUID(),
                    args: {
                        content: data.content,
                        description: data.description || '',
                        project_id: externalProjectId || undefined
                    }
                };

                const res = await client.commit([command]);
                const newItem = res.temp_id_mapping?.[tempId];

                if (newItem) {
                    await prisma.task.update({
                        where: { id: data.id },
                        data: {
                            externalId: newItem,
                            lastSyncedAt: new Date(),
                            externalUpdatedAt: new Date()
                        }
                    });
                    console.log(`[PushSync] Task created in Todoist. Mapped ${data.id} -> ${newItem}`);
                }
            } else {
                const command: SyncCommand = {
                    type: 'item_update',
                    uuid: crypto.randomUUID(),
                    args: {
                        id: data.externalId,
                        content: data.content,
                        description: data.description || '',
                        checked: data.isCompleted ? 1 : 0,
                        project_id: externalProjectId || undefined
                    }
                };

                await client.commit([command]);
                await prisma.task.update({
                    where: { id: data.id },
                    data: { lastSyncedAt: new Date() }
                });
                console.log(`[PushSync] Task updated in Todoist.`);
            }
        } catch (error) {
            console.error(`[PushSync] Error syncing to Todoist:`, error);
        }
    }
}
