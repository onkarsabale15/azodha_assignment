import { Request, Response, NextFunction } from 'express';
import { prisma, Task } from '@packages/database';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { AuthRequest } from '../middleware/auth.middleware';
import {
    CreateTaskRequestSchema,
    UpdateTaskRequestSchema,
    TaskResponse,
    ListTasksResponse,
} from '@packages/common';
import { UnauthorizedError, NotFoundError, ValidationError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

class TaskPublisher extends Publisher<Task> {
    protected exchange = 'domain.events';
    protected routingKey = 'task.updated';
    protected type: 'topic' | 'direct' | 'fanout' = 'topic';
}

export class TaskController {
    private publisher?: TaskPublisher;

    private getPublisher() {
        if (!this.publisher) {
            const channel = RabbitMQConnection.getInstance().getChannel();
            this.publisher = new TaskPublisher(channel);
        }
        return this.publisher;
    }

    create = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            // Validate request body
            const validatedData = CreateTaskRequestSchema.parse(req.body);

            // Verify project belongs to user
            const project = await prisma.project.findFirst({
                where: {
                    id: validatedData.projectId,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!project) {
                throw new NotFoundError('Project not found');
            }

            const t = await prisma.task.create({
                data: {
                    userId: req.user.id,
                    projectId: validatedData.projectId,
                    content: validatedData.content,
                    description: validatedData.description || null,
                    isCompleted: false,

                    // Due date fields
                    dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null,
                    dueString: validatedData.dueString,
                    dueTimezone: validatedData.dueTimezone,
                    isRecurring: validatedData.isRecurring || false,

                    localUpdatedAt: new Date()
                }
            });

            const task = t as any;
            const response: TaskResponse = {
                id: task.id,
                projectId: task.projectId,
                content: task.content,
                description: task.description,
                isCompleted: task.isCompleted,
                externalId: task.externalId,

                dueDate: task.dueDate?.toISOString() || null,
                dueString: task.dueString || null,
                dueTimezone: task.dueTimezone || null,
                isRecurring: task.isRecurring || false,

                localUpdatedAt: task.localUpdatedAt.toISOString(),
                lastSyncedAt: task.lastSyncedAt?.toISOString() || null,
                externalUpdatedAt: task.externalUpdatedAt?.toISOString() || null,
                isDeleted: task.isDeleted,
            };

            // Publish event for push sync
            try {
                await this.getPublisher().publish(task);
                console.log(`[TaskController] Published task.created event for task ${task.id}`);
            } catch (error) {
                console.error('[TaskController] Failed to publish task event:', error);
            }

            setSuccessMessage(res, 'Task created successfully');
            res.status(201).json(response);
        } catch (error) {
            next(error);
        }
    }

    list = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const { projectId } = req.query;

            const where: any = {
                userId: req.user.id,
                isDeleted: false
            };

            if (projectId) {
                where.projectId = projectId as string;
            }

            const tasks = await prisma.task.findMany({
                where,
                orderBy: {
                    localUpdatedAt: 'desc'
                }
            });

            const response: ListTasksResponse = {
                tasks: tasks.map((t: Task) => {
                    const task = t as any;
                    return {
                        id: t.id,
                        projectId: t.projectId,
                        content: t.content,
                        description: t.description,
                        isCompleted: t.isCompleted,
                        externalId: t.externalId,

                        dueDate: task.dueDate?.toISOString() || null,
                        dueString: task.dueString || null,
                        dueTimezone: task.dueTimezone || null,
                        isRecurring: task.isRecurring || false,

                        localUpdatedAt: t.localUpdatedAt.toISOString(),
                        lastSyncedAt: t.lastSyncedAt?.toISOString() || null,
                        externalUpdatedAt: t.externalUpdatedAt?.toISOString() || null,
                        isDeleted: t.isDeleted,
                    };
                })
            };

            setSuccessMessage(res, 'Tasks retrieved successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }

    getById = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const { id } = req.params;

            const task = await prisma.task.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!task) {
                throw new NotFoundError('Task not found');
            }

            const tAny = task as any;
            const response: TaskResponse = {
                id: task.id,
                projectId: task.projectId,
                content: task.content,
                description: task.description,
                isCompleted: task.isCompleted,
                externalId: task.externalId,

                dueDate: tAny.dueDate?.toISOString() || null,
                dueString: tAny.dueString || null,
                dueTimezone: tAny.dueTimezone || null,
                isRecurring: tAny.isRecurring || false,

                localUpdatedAt: task.localUpdatedAt.toISOString(),
                lastSyncedAt: task.lastSyncedAt?.toISOString() || null,
                externalUpdatedAt: task.externalUpdatedAt?.toISOString() || null,
                isDeleted: task.isDeleted,
            };

            setSuccessMessage(res, 'Task retrieved successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }

    update = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const { id } = req.params;

            // Validate request body
            const validatedData = UpdateTaskRequestSchema.parse(req.body);

            const existing = await prisma.task.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!existing) {
                throw new NotFoundError('Task not found');
            }

            // If projectId is being updated, verify it belongs to user
            if (validatedData.projectId) {
                const project = await prisma.project.findFirst({
                    where: {
                        id: validatedData.projectId,
                        userId: req.user.id,
                        isDeleted: false
                    }
                });

                if (!project) {
                    throw new NotFoundError('Project not found');
                }
            }

            const t = await prisma.task.update({
                where: { id },
                data: {
                    ...(validatedData.content !== undefined && { content: validatedData.content }),
                    ...(validatedData.description !== undefined && { description: validatedData.description }),
                    ...(validatedData.isCompleted !== undefined && { isCompleted: validatedData.isCompleted }),
                    ...(validatedData.projectId !== undefined && { projectId: validatedData.projectId }),

                    // Due date fields
                    ...(validatedData.dueDate !== undefined && { dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : null }),
                    ...(validatedData.dueString !== undefined && { dueString: validatedData.dueString }),
                    ...(validatedData.dueTimezone !== undefined && { dueTimezone: validatedData.dueTimezone }),
                    ...(validatedData.isRecurring !== undefined && { isRecurring: validatedData.isRecurring }),

                    localUpdatedAt: new Date()
                }
            });

            // Publish event for push sync
            try {
                await this.getPublisher().publish(t);
                console.log(`[TaskController] Published task.updated event for task ${t.id}, isCompleted=${t.isCompleted}`);
            } catch (error) {
                console.error('[TaskController] Failed to publish task event:', error);
            }

            const task = t as any;
            const response: TaskResponse = {
                id: t.id,
                projectId: t.projectId,
                content: t.content,
                description: t.description,
                isCompleted: t.isCompleted,
                externalId: t.externalId,

                dueDate: task.dueDate?.toISOString() || null,
                dueString: task.dueString || null,
                dueTimezone: task.dueTimezone || null,
                isRecurring: task.isRecurring || false,

                localUpdatedAt: t.localUpdatedAt.toISOString(),
                lastSyncedAt: t.lastSyncedAt?.toISOString() || null,
                externalUpdatedAt: t.externalUpdatedAt?.toISOString() || null,
                isDeleted: t.isDeleted,
            };

            setSuccessMessage(res, 'Task updated successfully');
            res.json(response);
        } catch (error) {
            next(error);
        }
    }

    delete = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            const { id } = req.params;

            const existing = await prisma.task.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!existing) {
                throw new NotFoundError('Task not found');
            }

            const task = await prisma.task.update({
                where: { id },
                data: {
                    isDeleted: true,
                    localUpdatedAt: new Date()
                }
            });

            // Publish event for push sync
            try {
                await this.getPublisher().publish(task);
                console.log(`[TaskController] Published task.deleted event for task ${task.id}`);
            } catch (error) {
                console.error('[TaskController] Failed to publish task event:', error);
            }

            setSuccessMessage(res, 'Task deleted successfully');
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}
