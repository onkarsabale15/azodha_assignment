import { Consumer } from '@packages/messaging';
import { prisma, Task } from '@packages/database';
import { TodoistClient } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';
import { createLogger } from '@packages/logger';

const logger = createLogger('sync-worker:push');

export class PushSyncConsumer extends Consumer<Task> {
    protected queue = 'q.sync.push';
    protected exchange = 'domain.events';
    protected routingKey = 'task.#';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'topic';

    async onMessage(message: any, msg: amqp.Message): Promise<void> {
        const data = message.data || message;
        logger.info(`[PushSync] Received task event for Task ID: ${data.id}. Content: "${data.content}"`);

        const integration = await prisma.integration.findFirst({
            where: { userId: data.userId, status: 'ACTIVE' }
        });

        if (!integration || !integration.accessToken) {
            logger.info(`[PushSync] No active integration for user ${data.userId}. Skipping.`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        try {
            const task = await prisma.task.findUnique({
                where: { id: data.id },
                include: { project: true }
            });

            if (!task) return;

            // Check if task belongs to a project that hasn't been synced yet

            const externalProjectId = task.project?.externalId;

            if (!data.externalId) {
                const taskData = data as any; // Access new fields before client regen

                // Create new task in Todoist using REST API v2
                const todoistTask = await client.createTask({
                    content: data.content,
                    description: data.description || '',
                    projectId: externalProjectId || undefined,
                    dueString: taskData.dueString || undefined,
                    dueDateTime: taskData.dueDate ? new Date(taskData.dueDate).toISOString() : undefined
                });

                await prisma.task.update({
                    where: { id: data.id },
                    data: {
                        externalId: todoistTask.id,
                        lastSyncedAt: new Date(),
                        externalUpdatedAt: new Date()
                    }
                });
                logger.info(`[PushSync] Task created in Todoist. Mapped ${data.id} -> ${todoistTask.id}`);
            } else {
                // Handle deletion
                if (data.isDeleted) {
                    try {
                        await client.deleteTask(data.externalId);
                        logger.info(`[PushSync] Task ${data.externalId} deleted in Todoist`);
                    } catch (error: any) {
                        // Ignore 404 if already deleted
                        if (!error.message?.includes('404')) {
                            throw error;
                        }
                        logger.info(`[PushSync] Task ${data.externalId} already deleted in Todoist`);
                    }
                    return;
                }

                // Update content in Todoist
                const taskData = data as any; // Access new fields before client regen
                await client.updateTask(data.externalId, {
                    content: data.content,
                    description: data.description || '',
                    dueString: taskData.dueString || undefined,
                    dueDateTime: taskData.dueDate ? new Date(taskData.dueDate).toISOString() : undefined
                });

                // Handle completion status changes by checking Todoist state
                try {
                    const todoistTask = await client.getTask(data.externalId);

                    // API v1 'checked' means completed
                    // If local is completed but Todoist is not -> close it
                    if (data.isCompleted && !todoistTask.checked) {
                        await client.closeTask(data.externalId);
                        logger.info(`[PushSync] Task ${data.externalId} marked as completed in Todoist`);
                    }
                    // If local is not completed but Todoist is -> reopen it
                    else if (!data.isCompleted && todoistTask.checked) {
                        await client.reopenTask(data.externalId);
                        logger.info(`[PushSync] Task ${data.externalId} reopened in Todoist`);
                    }
                } catch (error: any) {
                    logger.error(error as Error, `[PushSync] Error checking task state in Todoist`);
                }

                await prisma.task.update({
                    where: { id: data.id },
                    data: { lastSyncedAt: new Date() }
                });
                logger.info(`[PushSync] Task updated in Todoist.`);
            }
        } catch (error) {
            logger.error(error as Error, `[PushSync] Error syncing to Todoist`);
        }
    }
}
