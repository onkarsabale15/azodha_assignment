'use client';

import { useState, useEffect, FormEvent } from 'react';
import { apiClient } from '@/lib/api-client';
import type { ListProjectsResponse, ProjectResponse } from '@packages/common';

type Project = {
    id: string;
    name: string;
    externalId: string | null;
    isDeleted: boolean;
    updatedAt: string;
};

export default function ProjectsPage() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreateProject, setShowCreateProject] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');
    const [creating, setCreating] = useState(false);

    const fetchProjects = async () => {
        try {
            setLoading(true);
            const data = await apiClient.get<ListProjectsResponse>('/projects');
            setProjects(data.projects);
            setError('');
        } catch (err: any) {
            setError(err.message || 'Failed to load projects');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProjects();
    }, []);

    const handleCreateProject = async (e: FormEvent) => {
        e.preventDefault();
        if (!newProjectName.trim()) return;

        setCreating(true);
        try {
            const newProject = await apiClient.post<ProjectResponse>('/projects', {
                name: newProjectName,
            });
            setProjects([newProject, ...projects]);
            setNewProjectName('');
            setShowCreateProject(false);
            setError('');
        } catch (err: any) {
            setError(err.message || 'Failed to create project');
        } finally {
            setCreating(false);
        }
    };

    const deleteProject = async (projectId: string) => {
        try {
            await apiClient.delete(`/projects/${projectId}`);
            setProjects(projects.filter(p => p.id !== projectId));
        } catch (err: any) {
            setError(err.message || 'Failed to delete project');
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
                    <h1 className="text-3xl font-bold text-gray-900">My Projects</h1>
                    <p className="mt-2 text-sm text-gray-700">
                        Organize your tasks into projects
                    </p>
                </div>
                <div className="mt-4 sm:mt-0">
                    <button
                        onClick={() => setShowCreateProject(true)}
                        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                    >
                        + New Project
                    </button>
                </div>
            </div>

            {error && (
                <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                    {error}
                </div>
            )}

            {/* Create Project Form */}
            {showCreateProject && (
                <div className="mt-6 bg-white shadow-sm rounded-lg p-6">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Project</h3>
                    <form onSubmit={handleCreateProject} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">Project Name</label>
                            <input
                                type="text"
                                value={newProjectName}
                                onChange={(e) => setNewProjectName(e.target.value)}
                                required
                                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 text-gray-900"
                                placeholder="e.g., Work, Personal, Shopping"
                            />
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                disabled={creating}
                                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50"
                            >
                                {creating ? 'Creating...' : 'Create Project'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowCreateProject(false)}
                                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Projects Grid */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.length === 0 ? (
                    <div className="col-span-full text-center py-12 bg-white rounded-lg shadow-sm">
                        <p className="text-gray-500">No projects yet. Create your first project!</p>
                    </div>
                ) : (
                    projects.map(project => (
                        <div
                            key={project.id}
                            className="bg-white shadow-sm rounded-lg p-6 hover:shadow-md transition-shadow border-l-4 border-purple-500"
                        >
                            <div className="flex justify-between items-start">
                                <div className="flex-1">
                                    <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                                    <p className="mt-2 text-sm text-gray-500">
                                        Updated: {new Date(project.updatedAt).toLocaleDateString()}
                                    </p>
                                </div>
                                <button
                                    onClick={() => deleteProject(project.id)}
                                    className="text-red-600 hover:text-red-800 text-sm font-medium"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
