/**
 * Request interface for updating an existing task
 */
export interface IUpdateTaskRequest {
    content?: string;
    description?: string;
    dueString?: string;
    dueDate?: string;
    dueDateTime?: string;
    dueTimezone?: string;
    priority?: number;
    labels?: string[];
}
