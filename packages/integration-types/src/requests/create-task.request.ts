/**
 * Request interface for creating a new task
 */
export interface ICreateTaskRequest {
    content: string;
    projectId?: string;
    sectionId?: string;
    parentId?: string;
    description?: string;
    dueString?: string;
    dueDate?: string;
    dueDateTime?: string;
    dueTimezone?: string;
    priority?: number;
    labels?: string[];
    assigneeId?: number;
    duration?: number;
    durationUnit?: 'minute' | 'day';
}
