import { IProject } from '@packages/integration-types';
import { TodoistProject } from '../client';

export class ProjectAdapter {
    static toCommon(project: TodoistProject): IProject {
        return {
            id: project.id,
            name: project.name,
            color: project.color,
            parentId: project.parent_id,
            isFavorite: project.is_favorite,
            isArchived: project.is_archived,
            isDeleted: project.is_deleted,
            createdAt: project.created_at,
            updatedAt: project.updated_at
        };
    }
}
