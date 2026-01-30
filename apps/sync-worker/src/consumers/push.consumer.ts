import { Consumer } from '@packages/messaging';
import { prisma, Task } from '@packages/database';
import { TodoistClient, SyncCommand } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';

export class PushSyncConsumer extends Consumer<Task> {
    protected queue = 'q.sync.push';
    protected exchange = 'domain.events';
    protected routingKey = 'task.#'; // Listen to all task events
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'topic';

    async onMessage(data: Task, msg: amqp.Message): Promise<void> {
        console.log(`[PushSync] Processing task event for Task ID: ${data.id}`);

        // 1. Get User Integration
        const integration = await prisma.integration.findFirst({
            where: { userId: data.userId, status: 'ACTIVE' }
        });

        if (!integration || !integration.accessToken) {
            console.log(`[PushSync] No active integration for user ${data.userId}. Skipping.`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        // 2. Determine Action based on routing key (e.g. task.created vs task.updated)
        // Simplification: We look at the task state.

        try {
            if (!data.externalId) {
                // CREATE Logic
                const tempId = data.id; // Use local uuid as temp_id
                const command: SyncCommand = {
                    type: 'item_add',
                    temp_id: tempId,
                    uuid: crypto.randomUUID(),
                    args: {
                        content: data.content,
                        description: data.description || '',
                        // project_id: ... map local project to todoist project ...
                    }
                };

                const res = await client.commit([command]);
                const newItem = res.temp_id_mapping?.[tempId];

                if (newItem) {
                    await prisma.task.update({
                        where: { id: data.id },
                        data: {
                            externalId: newItem, // Use the real ID from Todoist
                            lastSyncedAt: new Date(),
                            externalUpdatedAt: new Date()
                        }
                    });
                    console.log(`[PushSync] Task created in Todoist. Mapped ${data.id} -> ${newItem}`);
                }
            } else {
                // UPDATE Logic
                const command: SyncCommand = {
                    type: 'item_update',
                    uuid: crypto.randomUUID(),
                    args: {
                        id: data.externalId,
                        content: data.content,
                        description: data.description || '',
                        checked: data.isCompleted ? 1 : 0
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
            // TODO: exponential backoff / retry queue
        }
    }
}
