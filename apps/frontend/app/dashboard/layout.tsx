'use client';

import { useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

export default function DashboardLayout({ children }: { children: ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { user, loading, logout } = useAuth();

    useEffect(() => {
        if (!loading && !user) {
            router.push('/login');
        }
    }, [user, loading, router]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!user) {
        return null;
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Navigation */}
            <nav className="bg-white shadow-sm border-b">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex">
                            <div className="flex-shrink-0 flex items-center">
                                <h1 className="text-2xl font-bold text-blue-600">Task Manager</h1>
                            </div>
                            <div className="hidden sm:ml-8 sm:flex sm:space-x-8">
                                <Link
                                    href="/dashboard"
                                    className={`inline-flex items-center px-1 pt-1 text-sm font-medium border-b-2 ${pathname === '/dashboard'
                                            ? 'text-gray-900 border-blue-500'
                                            : 'text-gray-500 hover:text-gray-900 border-transparent hover:border-gray-300'
                                        }`}
                                >
                                    Tasks
                                </Link>
                                <Link
                                    href="/dashboard/projects"
                                    className={`inline-flex items-center px-1 pt-1 text-sm font-medium border-b-2 ${pathname.startsWith('/dashboard/projects')
                                            ? 'text-gray-900 border-blue-500'
                                            : 'text-gray-500 hover:text-gray-900 border-transparent hover:border-gray-300'
                                        }`}
                                >
                                    Projects
                                </Link>
                                <Link
                                    href="/dashboard/settings"
                                    className={`inline-flex items-center px-1 pt-1 text-sm font-medium border-b-2 ${pathname.startsWith('/dashboard/settings')
                                            ? 'text-gray-900 border-blue-500'
                                            : 'text-gray-500 hover:text-gray-900 border-transparent hover:border-gray-300'
                                        }`}
                                >
                                    Settings
                                </Link>
                            </div>
                        </div>
                        <div className="flex items-center">
                            <div className="flex-shrink-0">
                                <span className="text-sm text-gray-700 mr-4">{user.email}</span>
                                <button
                                    onClick={logout}
                                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                                >
                                    Logout
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Main content */}
            <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
                {children}
            </main>
        </div>
    );
}
