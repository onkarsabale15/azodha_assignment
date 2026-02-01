import { Consumer } from '@packages/messaging';
import { prisma, Project } from '@packages/database';
import { TodoistClient, SyncCommand } from '@packages/todoist-client';
import * as amqp from 'amqplib/callback_api';
import * as crypto from 'crypto';

export class ProjectPushConsumer extends Consumer<Project> {
    protected queue = 'q.sync.project.push';
    protected exchange = 'domain.events';
    protected routingKey = 'project.#';
    protected exchangeType: 'topic' | 'direct' | 'fanout' = 'topic';

    async onMessage(message: any, msg: amqp.Message): Promise<void> {
        const data = message.data || message;
        console.log(`[ProjectPush] Received project event for Project ID: ${data.id}. Name: "${data.name}"`);

        const integration = await prisma.integration.findFirst({
            where: { userId: data.userId, status: 'ACTIVE' }
        });

        if (!integration || !integration.accessToken) {
            console.log(`[ProjectPush] No active integration for user ${data.userId}. Skipping.`);
            return;
        }

        const client = new TodoistClient(integration.accessToken);

        try {
            if (!data.externalId) {
                const tempId = data.id;
                const command: SyncCommand = {
                    type: 'project_add',
                    temp_id: tempId,
                    uuid: crypto.randomUUID(),
                    args: {
                        name: data.name
                    }
                };

                const res = await client.commit([command]);
                const newItemId = res.temp_id_mapping?.[tempId];

                if (newItemId) {
                    await prisma.project.update({
                        where: { id: data.id },
                        data: {
                            externalId: newItemId,
                            isDeleted: false
                        }
                    });
                    console.log(`[ProjectPush] Project created in Todoist. Mapped ${data.id} -> ${newItemId}`);
                }
            } else {
                const command: SyncCommand = {
                    type: 'project_update',
                    uuid: crypto.randomUUID(),
                    args: {
                        id: data.externalId,
                        name: data.name
                    }
                };

                await client.commit([command]);
                console.log(`[ProjectPush] Project updated in Todoist.`);
            }

        } catch (error) {
            console.error(`[ProjectPush] Error syncing to Todoist:`, error);
        }
    }
}
