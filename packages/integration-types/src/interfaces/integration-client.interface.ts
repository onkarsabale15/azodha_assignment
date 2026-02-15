import { IProject } from '../models/project.model';
import { ITask } from '../models/task.model';
import { IUser } from '../models/user.model';
import { ICreateTaskRequest } from '../requests/create-task.request';
import { IUpdateTaskRequest } from '../requests/update-task.request';
import { ICreateProjectRequest } from '../requests/create-project.request';
import { IUpdateProjectRequest } from '../requests/update-project.request';

/**
 * Common interface that all integration clients must implement
 * This allows the factory pattern to work with any integration type
 */
export interface IIntegrationClient {
    // Project operations
    getProjects(): Promise<IProject[]>;
    createProject(data: ICreateProjectRequest): Promise<IProject>;
    updateProject(projectId: string, data: IUpdateProjectRequest): Promise<IProject>;
    deleteProject(projectId: string): Promise<void>;

    // Task operations
    getTasks(projectId?: string): Promise<ITask[]>;
    createTask(data: ICreateTaskRequest): Promise<ITask>;
    updateTask(taskId: string, data: IUpdateTaskRequest): Promise<ITask>;
    closeTask(taskId: string): Promise<void>;
    reopenTask(taskId: string): Promise<void>;
    deleteTask(taskId: string): Promise<void>;

    // User operations
    getUser(): Promise<IUser>;
}
