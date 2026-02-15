import { z } from 'zod';

// ============================================================================
// Project DTOs
// ============================================================================

/**
 * Create project request
 */
export const CreateProjectRequestSchema = z.object({
    name: z.string().min(1, 'Project name is required').max(255, 'Project name too long'),
});

export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;

/**
 * Update project request
 */
export const UpdateProjectRequestSchema = z.object({
    name: z.string().min(1, 'Project name is required').max(255, 'Project name too long'),
});

export type UpdateProjectRequest = z.infer<typeof UpdateProjectRequestSchema>;

/**
 * Project response
 */
export interface ProjectResponse {
    id: string;
    name: string;
    externalId: string | null;
    isDeleted: boolean;
    updatedAt: string;
}

/**
 * List projects response
 */
export interface ListProjectsResponse {
    projects: ProjectResponse[];
}
