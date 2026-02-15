/**
 * Request interface for updating an existing project
 */
export interface IUpdateProjectRequest {
    name?: string;
    description?: string;
    color?: string;
    isFavorite?: boolean;
    viewStyle?: 'list' | 'board';
}
