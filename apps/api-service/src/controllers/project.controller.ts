import { Request, Response, NextFunction } from 'express';
import { prisma, Project } from '@packages/database';
import { AuthRequest } from '../middleware/auth.middleware';
import {
    CreateProjectRequestSchema,
    UpdateProjectRequestSchema,
    ProjectResponse,
    ListProjectsResponse,
} from '@packages/common';
import { UnauthorizedError, NotFoundError, ValidationError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

export class ProjectController {

    create = async (req: AuthRequest, res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new UnauthorizedError('Not authenticated');
            }

            // Validate request body
            const validatedData = CreateProjectRequestSchema.parse(req.body);

            const project = await prisma.project.create({
                data: {
                    userId: req.user.id,
                    name: validatedData.name,
                }
            });

            const response: ProjectResponse = {
                id: project.id,
                name: project.name,
                externalId: project.externalId,
                isDeleted: project.isDeleted,
                updatedAt: project.updatedAt.toISOString(),
            };

            setSuccessMessage(res, 'Project created successfully');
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

            const projects = await prisma.project.findMany({
                where: {
                    userId: req.user.id,
                    isDeleted: false
                },
                orderBy: {
                    updatedAt: 'desc'
                }
            });

            const response: ListProjectsResponse = {
                projects: projects.map((p: Project) => ({
                    id: p.id,
                    name: p.name,
                    externalId: p.externalId,
                    isDeleted: p.isDeleted,
                    updatedAt: p.updatedAt.toISOString(),
                }))
            };

            setSuccessMessage(res, 'Projects retrieved successfully');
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

            const project = await prisma.project.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!project) {
                throw new NotFoundError('Project not found');
            }

            const response: ProjectResponse = {
                id: project.id,
                name: project.name,
                externalId: project.externalId,
                isDeleted: project.isDeleted,
                updatedAt: project.updatedAt.toISOString(),
            };

            setSuccessMessage(res, 'Project retrieved successfully');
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
            const validatedData = UpdateProjectRequestSchema.parse(req.body);

            const existing = await prisma.project.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!existing) {
                throw new NotFoundError('Project not found');
            }

            const project = await prisma.project.update({
                where: { id },
                data: {
                    name: validatedData.name,
                }
            });

            const response: ProjectResponse = {
                id: project.id,
                name: project.name,
                externalId: project.externalId,
                isDeleted: project.isDeleted,
                updatedAt: project.updatedAt.toISOString(),
            };

            setSuccessMessage(res, 'Project updated successfully');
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

            const existing = await prisma.project.findFirst({
                where: {
                    id,
                    userId: req.user.id,
                    isDeleted: false
                }
            });

            if (!existing) {
                throw new NotFoundError('Project not found');
            }

            await prisma.project.update({
                where: { id },
                data: {
                    isDeleted: true,
                }
            });

            setSuccessMessage(res, 'Project deleted successfully');
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
}
