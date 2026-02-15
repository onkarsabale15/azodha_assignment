/**
 * Common project interface for all integrations
 */
export interface IProject {
    id: string;
    name: string;
    color?: string;
    parentId?: string | null;
    isFavorite: boolean;
    isArchived: boolean;
    isDeleted: boolean;
    createdAt: string;
    updatedAt: string;
}
