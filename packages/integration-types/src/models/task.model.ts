/**
 * Due date information for tasks
 */
export interface IDueDate {
    date: string;
    string?: string;
    timezone?: string;
    isRecurring: boolean;
}

/**
 * Common task interface for all integrations
 */
export interface ITask {
    id: string;
    projectId: string;
    content: string;
    description: string;
    isCompleted: boolean;
    isDeleted: boolean;
    priority: number;
    labels: string[];
    due?: IDueDate | null;
    createdAt: string;
    updatedAt: string;
    completedAt?: string | null;
}
