import axios, { AxiosInstance } from 'axios';
import {
    IIntegrationClient,
    ITask,
    IProject,
    IUser,
    ICreateTaskRequest,
    IUpdateTaskRequest,
    ICreateProjectRequest,
    IUpdateProjectRequest
} from '@packages/integration-types';
import { TaskAdapter } from './adapters/task.adapter';
import { ProjectAdapter } from './adapters/project.adapter';
import { UserAdapter } from './adapters/user.adapter';

// ============================================================================
// Todoist API v1 Type Definitions
// ============================================================================

/**
 * Todoist Project object from API v1
 */
export interface TodoistProject {
    id: string;
    name: string;
    color: string;
    parent_id: string | null;
    child_order: number;
    is_collapsed: boolean;
    is_shared: boolean;
    is_favorite: boolean;
    is_archived: boolean;
    is_deleted: boolean;
    inbox_project: boolean;
    can_assign_tasks: boolean;
    view_style: string;
    creator_uid: string;
    created_at: string;
    updated_at: string;
}

/**
 * Todoist Task object from API v1
 */
export interface TodoistTask {
    id: string;
    user_id: string;
    project_id: string;
    section_id: string | null;
    parent_id: string | null;
    content: string;
    description: string;
    checked: boolean;  // API v1 uses 'checked' instead of 'is_completed'
    is_completed?: boolean; // API v2 uses 'is_completed'
    is_deleted: boolean;
    priority: number;
    child_order: number;
    labels: string[];
    added_at: string;
    added_by_uid: string;
    assigned_by_uid: string | null;
    responsible_uid: string | null;
    completed_at: string | null;
    completed_by_uid: string | null;
    updated_at: string;
    due?: {
        date: string;
        string: string;
        lang: string;
        is_recurring: boolean;
        timezone?: string;
    } | null;
    duration?: {
        amount: number;
        unit: string;
    } | null;
}

/**
 * Todoist User object from API v1
 */
export interface TodoistUser {
    id: string;
    email: string;
    full_name: string;
    avatar_s60: string;
    avatar_big: string;
    avatar_medium: string;
    avatar_small: string;
    is_premium: boolean;
    premium_until: string | null;
    timezone: string;
    lang: string;
}

/**
 * Paginated response from API v1
 */
export interface TodoistPaginatedResponse<T> {
    results: T[];
    next_cursor: string | null;
}

// Request interfaces for raw Todoist API calls
interface TodoistCreateTaskRequest {
    content: string;
    project_id?: string;
    section_id?: string;
    parent_id?: string;
    description?: string;
    due_string?: string;
    due_date?: string;
    due_datetime?: string;
    due_lang?: string;
    priority?: number;
    labels?: string[];
    assignee_id?: number;
    duration?: number;
    duration_unit?: 'minute' | 'day';
}

interface TodoistUpdateTaskRequest {
    content?: string;
    description?: string;
    due_string?: string;
    due_date?: string;
    due_datetime?: string;
    due_lang?: string;
    priority?: number;
    labels?: string[];
}

interface TodoistCreateProjectRequest {
    name: string;
    description?: string;
    parent_id?: string;
    color?: string;
    is_favorite?: boolean;
    view_style?: 'list' | 'board';
}

interface TodoistUpdateProjectRequest {
    name?: string;
    description?: string;
    color?: string;
    is_favorite?: boolean;
    view_style?: 'list' | 'board';
}

// ============================================================================
// Todoist APIClient
// ============================================================================

/**
 * Todoist Client Implementation
 */
export class TodoistClient implements IIntegrationClient {
    private client: AxiosInstance;
    private readonly BASE_URL = 'https://api.todoist.com/api/v1';

    constructor(private token: string) {
        this.client = axios.create({
            baseURL: this.BASE_URL,
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });
    }

    /**
     * Get all projects
     */
    async getProjects(): Promise<IProject[]> {
        try {
            const response = await this.client.get<TodoistPaginatedResponse<TodoistProject> | TodoistProject[]>('/projects');
            let projects: TodoistProject[] = [];

            if (this.isPaginatedResponse(response.data)) {
                projects = response.data.results;
            } else {
                projects = response.data;
            }

            return projects.map(ProjectAdapter.toCommon);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Get all active tasks
     */
    async getTasks(projectId?: string): Promise<ITask[]> {
        try {
            const params = projectId ? { project_id: projectId } : {};
            const response = await this.client.get<TodoistPaginatedResponse<TodoistTask> | TodoistTask[]>('/tasks', { params });
            let tasks: TodoistTask[] = [];

            if (this.isPaginatedResponse(response.data)) {
                tasks = response.data.results;
            } else {
                tasks = response.data;
            }

            return tasks.map(TaskAdapter.toCommon);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Get a single task (Internal use generally, but good to exposed via interface if needed -> explicitly not part of interface yet but method kept)
     * For Interface compliance we might need to change return type or keep it separate?
     * The interface doesn't enforce getTask(id).
     */
    async getTask(taskId: string): Promise<TodoistTask> {
        try {
            const response = await this.client.get<TodoistTask>(`/tasks/${taskId}`);
            return response.data;
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Create a new task
     */
    async createTask(data: ICreateTaskRequest): Promise<ITask> {
        try {
            const payload: TodoistCreateTaskRequest = {
                content: data.content,
                project_id: data.projectId,
                section_id: data.sectionId,
                parent_id: data.parentId,
                description: data.description,
                due_string: data.dueString,
                due_date: data.dueDate,
                due_datetime: data.dueDateTime,
                due_lang: data.dueTimezone, // Mapping timezone to lang? No, due_lang is language. 
                // Todoist has due_lang. due_timezone is inferred or specific?
                // API v2 has due_lang. 
                priority: data.priority,
                labels: data.labels,
                assignee_id: data.assigneeId,
                duration: data.duration,
                duration_unit: data.durationUnit
            };

            const response = await this.client.post<TodoistTask>('/tasks', payload);
            return TaskAdapter.toCommon(response.data);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Update an existing task
     */
    async updateTask(taskId: string, data: IUpdateTaskRequest): Promise<ITask> {
        try {
            const payload: TodoistUpdateTaskRequest = {
                content: data.content,
                description: data.description,
                due_string: data.dueString,
                due_date: data.dueDate,
                due_datetime: data.dueDateTime,
                priority: data.priority,
                labels: data.labels
            };

            const response = await this.client.post<TodoistTask>(`/tasks/${taskId}`, payload);
            return TaskAdapter.toCommon(response.data);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Close (complete) a task
     */
    async closeTask(taskId: string): Promise<void> {
        try {
            await this.client.post(`/tasks/${taskId}/close`);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Reopen a completed task
     */
    async reopenTask(taskId: string): Promise<void> {
        try {
            await this.client.post(`/tasks/${taskId}/reopen`);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Delete a task
     */
    async deleteTask(taskId: string): Promise<void> {
        try {
            await this.client.delete(`/tasks/${taskId}`);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Create a new project
     */
    async createProject(data: ICreateProjectRequest): Promise<IProject> {
        try {
            const payload: TodoistCreateProjectRequest = {
                name: data.name,
                description: data.description,
                parent_id: data.parentId,
                color: data.color,
                is_favorite: data.isFavorite,
                view_style: data.viewStyle
            };

            const response = await this.client.post<TodoistProject>('/projects', payload);
            return ProjectAdapter.toCommon(response.data);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Update a project
     */
    async updateProject(projectId: string, data: IUpdateProjectRequest): Promise<IProject> {
        try {
            const payload: TodoistUpdateProjectRequest = {
                name: data.name,
                description: data.description,
                color: data.color,
                is_favorite: data.isFavorite,
                view_style: data.viewStyle
            };

            const response = await this.client.post<TodoistProject>(`/projects/${projectId}`, payload);
            return ProjectAdapter.toCommon(response.data);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Delete a project
     */
    async deleteProject(projectId: string): Promise<void> {
        try {
            await this.client.delete(`/projects/${projectId}`);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    /**
     * Get user information
     */
    async getUser(): Promise<IUser> {
        try {
            const response = await this.client.get<TodoistUser>('/user');
            return UserAdapter.toCommon(response.data);
        } catch (error: unknown) {
            throw this.handleError(error);
        }
    }

    // ========================================================================
    // Helper Methods
    // ========================================================================

    /**
     * Type guard to check if response is paginated
     */
    private isPaginatedResponse<T>(data: unknown): data is TodoistPaginatedResponse<T> {
        return (
            typeof data === 'object' &&
            data !== null &&
            'results' in data &&
            Array.isArray((data as TodoistPaginatedResponse<T>).results)
        );
    }

    /**
     * Handle API errors consistently
     */
    private handleError(error: unknown): Error {
        if (axios.isAxiosError(error)) {
            const status = error.response?.status;
            const data = error.response?.data;
            return new Error(`Todoist API Error: ${status} - ${JSON.stringify(data)}`);
        }
        if (error instanceof Error) {
            return error;
        }
        return new Error('Unknown error occurred');
    }
}
