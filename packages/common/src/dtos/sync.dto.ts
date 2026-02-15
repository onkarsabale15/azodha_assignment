/**
 * Sync DTOs
 */

/**
 * Trigger sync response
 */
export interface TriggerSyncResponse {
    status: string;
    message: string;
}

/**
 * Sync status response
 */
export interface SyncStatusResponse {
    last_sync_at: string | null;
    sync_state: string;
    last_error: string | null;
}
