import { Response } from 'express';
import { prisma } from '@packages/database';
import { AuthRequest } from '../middleware/auth.middleware';

export class ProjectController {

    create = async (req: AuthRequest, res: Response) => {
        const { name } = req.body;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const project = await prisma.project.create({
                data: {
                    name,
                    userId: req.user.id,
                }
            });

            res.status(201).json(project);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Failed to create project' });
        }
    }

    list = async (req: AuthRequest, res: Response) => {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const projects = await prisma.project.findMany({
                where: { userId: req.user.id, isDeleted: false }
            });
            res.json({ data: projects });
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch projects' });
        }
    }

    getById = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const project = await prisma.project.findFirst({
                where: { id, userId: req.user.id, isDeleted: false }
            });

            if (!project) {
                res.status(404).json({ error: 'Project not found' });
                return;
            }

            res.json(project);
        } catch (error) {
            res.status(500).json({ error: 'Failed to fetch project' });
        }
    }

    update = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;
        const { name } = req.body;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const existingProject = await prisma.project.findFirst({
                where: { id, userId: req.user.id }
            });

            if (!existingProject) {
                res.status(404).json({ error: 'Project not found' });
                return;
            }

            const project = await prisma.project.update({
                where: { id },
                data: { name }
            });

            res.json(project);
        } catch (error) {
            res.status(500).json({ error: 'Failed to update project' });
        }
    }

    delete = async (req: AuthRequest, res: Response) => {
        const { id } = req.params;

        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated' });
            return;
        }

        try {
            const existingProject = await prisma.project.findFirst({
                where: { id, userId: req.user.id }
            });

            if (!existingProject) {
                res.status(404).json({ error: 'Project not found' });
                return;
            }

            await prisma.project.update({
                where: { id },
                data: { isDeleted: true }
            });

            res.status(204).send();
        } catch (error) {
            res.status(500).json({ error: 'Failed to delete project' });
        }
    }
}
