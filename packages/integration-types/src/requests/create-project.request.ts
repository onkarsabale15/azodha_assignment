/**
 * Request interface for creating a new project
 */
export interface ICreateProjectRequest {
    name: string;
    description?: string;
    parentId?: string;
    color?: string;
    isFavorite?: boolean;
    viewStyle?: 'list' | 'board';
}
