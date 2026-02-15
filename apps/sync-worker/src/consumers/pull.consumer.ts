import { Consumer } from '@packages/messaging';
import { prisma } from '@packages/database';
import { TodoistClient } from '@packages/todoist-client';
import { ITask, IProject } from '@packages/integration-types';
import * as amqp from 'amqplib/callback_api';

interface WebhookPayload {
    user_id: string | number;
    event_name: string;
    event_data: any;
    internal_user_id?: string;
}

import { createLogger } from '@packages/logger';

const logger = createLogger('sync-worker:pull');

export class PullSyncConsumer extends Consumer<WebhookPayload> {
    protected queue = 'q.webhook.todoist';
    protected exchange = 'webhook.events';
    protected routingKey = 'todoist.webhook';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'direct';

    async onMessage(data: WebhookPayload, msg: amqp.Message): Promise<void> {
        logger.info(`[PullSync] Webhook received: ${data.event_name} for Todoist User ${data.user_id}`);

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
            logger.warn(`[PullSync] Unknown Todoist User ID ${data.user_id}`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        try {
            logger.info(`[PullSync] Fetching projects and tasks from Todoist REST API v2`);

            // Fetch all projects
            const projects = await client.getProjects();
            logger.info(`[PullSync] Fetched ${projects?.length || 0} projects`);

            // Fetch all tasks
            const tasks = await client.getTasks();
            logger.info(`[PullSync] Fetched ${tasks?.length || 0} tasks`);

            // Process projects
            if (Array.isArray(projects)) {
                for (const project of projects) {
                    await this.processProject(integration.userId, project);
                }
            } else {
                logger.warn('[PullSync] Projects response is not an array: ' + JSON.stringify(projects));
            }

            // Process tasks
            if (Array.isArray(tasks)) {
                for (const task of tasks) {
                    await this.processTask(integration.userId, task);
                }
            } else {
                logger.warn('[PullSync] Tasks response is not an array: ' + JSON.stringify(tasks));
            }

            // Update last sync time (no sync token needed for REST API)
            await prisma.integration.update({
                where: { id: integration.id },
                data: {
                    lastSyncAt: new Date()
                }
            });
            logger.info(`[PullSync] Sync complete`);

        } catch (error) {
            logger.error(error as Error, '[PullSync] Failed to sync');
        }
    }

    private async processProject(userId: string, project: IProject) {
        // Use standard isDeleted/isArchived from adapter
        const isDeleted = project.isDeleted || project.isArchived || false;

        if (isDeleted) {
            await prisma.project.updateMany({
                where: { externalId: project.id, userId },
                data: { isDeleted: true }
            });
            return;
        }

        let existing = await prisma.project.findFirst({
            where: { externalId: project.id, userId }
        });

        // If not found by external ID, try to find local project by name (soft linking)
        if (!existing) {
            existing = await prisma.project.findFirst({
                where: {
                    userId,
                    name: project.name,
                    externalId: null,
                    isDeleted: false
                }
            });

            if (existing) {
                logger.info(`[PullSync] Linked local project "${project.name}" (${existing.id}) to Todoist project ${project.id}`);
                await prisma.project.update({
                    where: { id: existing.id },
                    data: { externalId: project.id }
                });
            }
        }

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

    private async processTask(userId: string, task: ITask) {
        let projectId = undefined;
        if (task.projectId) {
            const proj = await prisma.project.findFirst({
                where: { externalId: task.projectId, userId }
            });
            projectId = proj?.id;
        }

        // Ensure ID is a string to match DB persistence
        const taskId = String(task.id);

        // Use the isCompleted field directly from the adapter
        const isCompleted = task.isCompleted;

        const existing = await prisma.task.findUnique({
            where: { userId_externalId: { userId, externalId: taskId } }
        });

        if (existing) {
            logger.info(`[PullSync] processing task ${taskId}: completed=${isCompleted}, content="${task.content}"`);

            // Conflict resolution: only update if external data is newer than local changes
            // or if there are no local changes yet (lastSyncedAt is null)
            const shouldUpdate = !existing.lastSyncedAt ||
                !existing.localUpdatedAt ||
                existing.localUpdatedAt <= (existing.lastSyncedAt || new Date(0));

            if (shouldUpdate) {
                await prisma.task.update({
                    where: { id: existing.id },
                    data: {
                        content: task.content,
                        description: task.description || '',
                        isCompleted: isCompleted,
                        externalUpdatedAt: new Date(),
                        lastSyncedAt: new Date(),
                        ...(projectId ? { projectId } : {})
                    }
                });
                logger.info(`[PullSync] Updated task ${taskId} from Todoist`);
            } else {
                logger.info(`[PullSync] Skipping task ${taskId} - local changes are newer`);
            }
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
                    externalId: taskId,
                    content: task.content,
                    isCompleted: isCompleted,
                    description: task.description || '',
                    localUpdatedAt: new Date(),
                    externalUpdatedAt: new Date(),
                    lastSyncedAt: new Date()
                }
            });

        }
    }
}
