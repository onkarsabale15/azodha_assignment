export interface TodoistSyncResponse {
    sync_token: string;
    full_sync: boolean;
    temp_id_mapping?: Record<string, string>;
    projects?: TodoistProject[];
    items?: TodoistItem[];
}

export interface TodoistProject {
    id: string;
    name: string;
    is_deleted: number; // 0 or 1
    is_archived: number; // 0 or 1
    is_favorite: number; // 0 or 1
}

export interface TodoistItem {
    id: string;
    user_id: string;
    project_id: string;
    content: string;
    description: string;
    checked: number; // 0 or 1
    is_deleted: number; // 0 or 1
    added_at: string;
    due?: {
        date: string;
        string: string;
        lang: string;
        is_recurring: boolean;
    } | null;
}

export interface SyncCommand {
    type: string;
    uuid: string;
    temp_id?: string;
    args: Record<string, any>;
}
