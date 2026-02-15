/**
 * Common user interface for all integrations
 */
export interface IUser {
    id: string;
    email: string;
    fullName: string;
    timezone?: string;
    isPremium?: boolean;
}
