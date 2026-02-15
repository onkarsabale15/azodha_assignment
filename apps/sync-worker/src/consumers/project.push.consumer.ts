import { Consumer } from '@packages/messaging';
import { prisma, Project } from '@packages/database';
import { TodoistClient } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';
import { createLogger } from '@packages/logger';

const logger = createLogger('sync-worker:project-push');

export class ProjectPushConsumer extends Consumer<Project> {
    protected queue = 'q.sync.project.push';
    protected exchange = 'domain.events';
    protected routingKey = 'project.#';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'topic';

    async onMessage(message: any, msg: amqp.Message): Promise<void> {
        const data = message.data || message;
        logger.info(`[ProjectPush] Received project event for Project ID: ${data.id}. Name: "${data.name}"`);

        const integration = await prisma.integration.findFirst({
            where: { userId: data.userId, status: 'ACTIVE' }
        });

        if (!integration || !integration.accessToken) {
            logger.info(`[ProjectPush] No active integration for user ${data.userId}. Skipping.`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        try {
            if (!data.externalId) {
                // Create new project in Todoist using REST API v2
                const todoistProject = await client.createProject({
                    name: data.name
                });

                await prisma.project.update({
                    where: { id: data.id },
                    data: {
                        externalId: todoistProject.id,
                        isDeleted: false
                    }
                });
                logger.info(`[ProjectPush] Project created in Todoist. Mapped ${data.id} -> ${todoistProject.id}`);
            } else {
                // Update existing project in Todoist using REST API v2
                await client.updateProject(data.externalId, {
                    name: data.name
                });
                logger.info(`[ProjectPush] Project updated in Todoist.`);
            }

        } catch (error) {
            logger.error(error as Error, `[ProjectPush] Error syncing to Todoist`);
        }
    }
}
