import { z } from 'zod';

// ============================================================================
// Task DTOs
// ============================================================================

/**
 * Create task request
 */
// Create task request
export const CreateTaskRequestSchema = z.object({
    projectId: z.string().uuid('Invalid project ID'),
    content: z.string().min(1, 'Task content is required').max(1000, 'Content too long'),
    description: z.string().max(5000, 'Description too long').optional(),
    dueString: z.string().optional(),
    dueDate: z.string().datetime().optional(),
    dueTimezone: z.string().optional(),
    isRecurring: z.boolean().optional(),
});

export type CreateTaskRequest = z.infer<typeof CreateTaskRequestSchema>;

/**
 * Update task request
 */
export const UpdateTaskRequestSchema = z.object({
    content: z.string().min(1, 'Task content is required').max(1000, 'Content too long').optional(),
    description: z.string().max(5000, 'Description too long').optional(),
    isCompleted: z.boolean().optional(),
    projectId: z.string().uuid('Invalid project ID').optional(),
    dueString: z.string().optional(),
    dueDate: z.string().datetime().optional(),
    dueTimezone: z.string().optional(),
    isRecurring: z.boolean().optional(),
});

export type UpdateTaskRequest = z.infer<typeof UpdateTaskRequestSchema>;

/**
 * Task response
 */
export interface TaskResponse {
    id: string;
    projectId: string;
    content: string;
    description: string | null;
    isCompleted: boolean;
    externalId: string | null;

    // Due date fields
    dueDate: string | null;
    dueString: string | null;
    dueTimezone: string | null;
    isRecurring: boolean;

    localUpdatedAt: string;
    lastSyncedAt: string | null;
    externalUpdatedAt: string | null;
    isDeleted: boolean;
}

/**
 * List tasks response
 */
export interface ListTasksResponse {
    tasks: TaskResponse[];
}
