import { Request, Response } from 'express';
import { prisma } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { AuthRequest } from '../middleware/auth.middleware';

class TaskPublisher extends Publisher<any> {
    protected exchange = 'domain.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
    protected routingKey = '';
}

export class TaskController {
    private publisher: TaskPublisher;

    constructor() {
        const channel = RabbitMQConnection.getInstance().getChannel();
        this.publisher = new TaskPublisher(channel);
    }

    create = async (req: AuthRequest, res: Response) => {
        const { content, description, project_id } = req.body;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        const userId = req.user.id;

        try {
            const task = await prisma.task.create({
                data: {
                    content,
                    description,
                    projectId: project_id,
                    userId: userId,
                    localUpdatedAt: new Date(),
                }
            });

            await this.publisher.publish({
                event: 'task.created',
                data: task
            }, `task.created.${userId}`);

            res.status(201).json(task);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to create task' });
        }
    }

    list = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        const tasks = await prisma.task.findMany({
            where: { userId: req.user.id, isDeleted: false }
        });
        res.json({ data: tasks });
    }

    getById = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const task = await prisma.task.findFirst({
                where: { id, userId: req.user.id, isDeleted: false }
            });

            if (!task) {
                res.status(404).json({ error: 'Task not found' });
                return;
            }

            res.json(task);
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch task' });
        }
    }

    update = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;
        const { content, is_completed, description } = req.body;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const existingTask = await prisma.task.findFirst({
                where: { id, userId: req.user.id }
            });

            if (!existingTask) {
                res.status(404).json({ error: 'Task not found' });
                return;
            }

            const task = await prisma.task.update({
                where: { id },
                data: {
                    content,
                    description,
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

    delete = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const existingTask = await prisma.task.findFirst({
                where: { id, userId: req.user.id }
            });

            if (!existingTask) {
                res.status(404).json({ error: 'Task not found' });
                return;
            }

            const task = await prisma.task.update({
                where: { id },
                data: {
                    isDeleted: true,
                    localUpdatedAt: new Date()
                }
            });

            await this.publisher.publish({
                event: 'task.deleted',
                data: task
            }, `task.deleted.${task.userId}`);

            res.status(204).send();
        } catch (error) {
            res.status(500).json({ error: 'Delete failed' });
        }
    }
}
