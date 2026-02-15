import { ITask, IDueDate } from '@packages/integration-types';
import { TodoistTask } from '../client';

export class TaskAdapter {
    static toCommon(task: TodoistTask): ITask {
        let dueDate: IDueDate | null = null;

        if (task.due) {
            dueDate = {
                date: task.due.date,
                string: task.due.string,
                timezone: task.due.timezone,
                isRecurring: task.due.is_recurring
            };
        }

        // Handle both API v1 'checked' and v2 'is_completed' fields
        const isCompleted = Boolean((task as any).checked || (task as any).is_completed || false);

        return {
            id: task.id,
            projectId: task.project_id,
            content: task.content,
            description: task.description,
            isCompleted: isCompleted,
            isDeleted: task.is_deleted,
            priority: task.priority,
            labels: task.labels,
            due: dueDate,
            createdAt: task.added_at,
            updatedAt: task.updated_at,
            completedAt: task.completed_at
        };
    }
}
