import { Request, Response } from 'express';
import { prisma } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';

class TaskPublisher extends Publisher<any> {
    protected exchange = 'domain.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
    protected routingKey = ''; // Dynamic
}

export class TaskController {
    private publisher: TaskPublisher;

    constructor() {
        // Initialize publisher with global connection
        const channel = RabbitMQConnection.getInstance().getChannel();
        this.publisher = new TaskPublisher(channel);
    }

    create = async (req: Request, res: Response) => {
        const { content, description, project_id, user_id } = req.body;
        // NOTE: In a real app, user_id would come from Auth Middleware

        try {
            const task = await prisma.task.create({
                data: {
                    content,
                    description,
                    projectId: project_id,
                    userId: user_id,
                    localUpdatedAt: new Date(),
                }
            });

            // Publish Event
            await this.publisher.publish({
                event: 'task.created',
                data: task
            }, `task.created.${user_id}`);

            res.status(201).json(task);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to create task' });
        }
    }

    list = async (req: Request, res: Response) => {
        const { user_id } = req.query; // Mock auth

        const tasks = await prisma.task.findMany({
            where: { userId: String(user_id), isDeleted: false }
        });
        res.json({ data: tasks });
    }

    update = async (req: Request, res: Response) => {
        const { id } = req.params;
        const { content, is_completed } = req.body;

        try {
            const task = await prisma.task.update({
                where: { id },
                data: {
                    content,
                    isCompleted: is_completed,
                    localUpdatedAt: new Date()
                }
            });

            await this.publisher.publish({
                event: 'task.updated',
                data: task
            }, `task.updated.${task.userId}`);

            res.json(task);
        } catch (error) {
            res.status(500).json({ error: 'Update failed' });
        }
    }
}
