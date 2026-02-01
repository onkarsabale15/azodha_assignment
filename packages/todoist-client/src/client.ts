import axios, { AxiosInstance } from 'axios';
import { TodoistSyncResponse, SyncCommand } from './types';

export class TodoistClient {
    private client: AxiosInstance;
    private readonly SYNC_URL = 'https://api.todoist.com/sync/v9/sync';

    constructor(private token: string) {
        this.client = axios.create({
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });
    }

    /**
     * Performs a sync operation to fetch the latest changes.
     * @param syncToken The last known sync token. Use '*' for full sync.
     * @param resourceTypes List of resources to fetch (e.g., ['projects', 'items'])
     */
    async sync(syncToken: string = '*', resourceTypes: string[] = ['all']): Promise<TodoistSyncResponse> {
        try {
            const response = await this.client.post<TodoistSyncResponse>(this.SYNC_URL, {
                sync_token: syncToken,
                resource_types: resourceTypes,
            });
            return response.data;
        } catch (error: any) {
            if (axios.isAxiosError(error)) {
                // TODO: Handle 429 Rate Limiting specifically
                throw new Error(`Todoist Sync API Error: ${error.response?.status} - ${JSON.stringify(error.response?.data)}`);
            }
            throw error;
        }
    }

    /**
     * Commits a batch of commands to Todoist.
     * @param commands Array of SyncCommand objects
     */
    async commit(commands: SyncCommand[]): Promise<TodoistSyncResponse> {
        if (commands.length === 0) {
            throw new Error("No commands to commit");
        }

        try {
            console.log(`[TodoistClient] Sending ${commands.length} commands to Todoist:`, JSON.stringify(commands, null, 2));

            const response = await this.client.post<TodoistSyncResponse>(this.SYNC_URL, {
                commands: JSON.stringify(commands)
            });

            console.log(`[TodoistClient] Commit Success. Status: ${response.status}`, JSON.stringify(response.data, null, 2));
            return response.data;
        } catch (error: any) {
            if (axios.isAxiosError(error)) {
                throw new Error(`Todoist Commit Error: ${error.response?.status} - ${JSON.stringify(error.response?.data)}`);
            }
            throw error;
        }
    }
}
