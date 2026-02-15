'use client';

import { useState, useEffect, FormEvent } from 'react';
import { apiClient } from '@/lib/api-client';
import type { ListTasksResponse, TaskResponse, ListProjectsResponse } from '@packages/common';

type Task = {
    id: string;
    projectId: string;
    content: string;
    description: string | null;
    isCompleted: boolean;
    externalId: string | null;
    localUpdatedAt: string;
    lastSyncedAt: string | null;
    externalUpdatedAt: string | null;
    isDeleted: boolean;
    dueDate?: string | null;
    dueString?: string | null;
    dueTimezone?: string | null;
    isRecurring?: boolean;
};

type Project = {
    id: string;
    name: string;
    externalId: string | null;
    isDeleted: boolean;
    updatedAt: string;
};

export default function DashboardPage() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreateTask, setShowCreateTask] = useState(false);
    const [newTaskContent, setNewTaskContent] = useState('');
    const [newTaskDescription, setNewTaskDescription] = useState('');
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [creating, setCreating] = useState(false);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [tasksData, projectsData] = await Promise.all([
                apiClient.get<ListTasksResponse>('/tasks'),
                apiClient.get<ListProjectsResponse>('/projects'),
            ]);
            setTasks(tasksData.tasks);
            setProjects(projectsData.projects);
            setError('');
        } catch (err: any) {
            setError(err.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleCreateTask = async (e: FormEvent) => {
        e.preventDefault();
        if (!newTaskContent.trim() || !selectedProjectId) return;

        setCreating(true);
        try {
            const newTask = await apiClient.post<TaskResponse>('/tasks', {
                content: newTaskContent,
                description: newTaskDescription || undefined,
                projectId: selectedProjectId,
            });
            setTasks([newTask, ...tasks]);
            setNewTaskContent('');
            setNewTaskDescription('');
            setShowCreateTask(false);
            setError('');
        } catch (err: any) {
            setError(err.message || 'Failed to create task');
        } finally {
            setCreating(false);
        }
    };

    const toggleTaskComplete = async (task: Task) => {
        try {
            const updated = await apiClient.patch<TaskResponse>(`/tasks/${task.id}`, {
                isCompleted: !task.isCompleted,
            });
            setTasks(tasks.map(t => t.id === task.id ? updated : t));
        } catch (err: any) {
            setError(err.message || 'Failed to update task');
        }
    };

    const deleteTask = async (taskId: string) => {
        try {
            await apiClient.delete(`/tasks/${taskId}`);
            setTasks(tasks.filter(t => t.id !== taskId));
        } catch (err: any) {
            setError(err.message || 'Failed to delete task');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="px-4 sm:px-0">
            <div className="sm:flex sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">My Tasks</h1>
                    <p className="mt-2 text-sm text-gray-700">
                        Manage your tasks and stay organized
                    </p>
                </div>
                <div className="mt-4 sm:mt-0">
                    <button
                        onClick={() => setShowCreateTask(true)}
                        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                        + New Task
                    </button>
                </div>
            </div>

            {error && (
                <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                    {error}
                </div>
            )}

            {/* Create Task Form */}
            {showCreateTask && (
                <div className="mt-6 bg-white shadow-sm rounded-lg p-6">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Task</h3>
                    <form onSubmit={handleCreateTask} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Project</label>
                            <select
                                value={selectedProjectId}
                                onChange={(e) => setSelectedProjectId(e.target.value)}
                                required
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">Select a project</option>
                                {projects.map(project => (
                                    <option key={project.id} value={project.id}>{project.name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Task</label>
                            <input
                                type="text"
                                value={newTaskContent}
                                onChange={(e) => setNewTaskContent(e.target.value)}
                                required
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                placeholder="What needs to be done?"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Description (optional)</label>
                            <textarea
                                value={newTaskDescription}
                                onChange={(e) => setNewTaskDescription(e.target.value)}
                                rows={3}
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Add more details..."
                            />
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={creating}
                                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                            >
                                {creating ? 'Creating...' : 'Create Task'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowCreateTask(false)}
                                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Tasks List */}
            <div className="mt-6 space-y-3">
                {tasks.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-lg shadow-sm">
                        <p className="text-gray-500">No tasks yet. Create your first task!</p>
                    </div>
                ) : (
                    tasks.map(task => {
                        const project = projects.find(p => p.id === task.projectId);
                        return (
                            <div
                                key={task.id}
                                className="bg-white shadow-sm rounded-lg p-4 hover:shadow-md transition-shadow"
                            >
                                <div className="flex items-start gap-3">
                                    <input
                                        type="checkbox"
                                        checked={task.isCompleted}
                                        onChange={() => toggleTaskComplete(task)}
                                        className="mt-1 h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                                    />
                                    <div className="flex-1">
                                        <p className={`text-lg ${task.isCompleted ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                                            {task.content}
                                        </p>
                                        {task.description && (
                                            <p className="mt-1 text-sm text-gray-600">{task.description}</p>
                                        )}
                                        <div className="mt-2 flex items-center gap-4 text-xs">
                                            <span className="text-gray-500">Project: {project?.name || 'Unknown'}</span>
                                            {(task.dueString || task.dueDate) && (
                                                <span className={`${task.dueDate && new Date(task.dueDate) < new Date() && !task.isCompleted
                                                    ? 'text-red-600 font-medium'
                                                    : 'text-gray-500'
                                                    }`}>
                                                    📅 {task.dueString || (task.dueDate && new Date(task.dueDate).toLocaleDateString())}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => deleteTask(task.id)}
                                        className="text-red-600 hover:text-red-800 text-sm font-medium"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
