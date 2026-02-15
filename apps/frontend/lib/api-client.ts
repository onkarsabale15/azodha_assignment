import { trace, context as otelContext } from '@opentelemetry/api';

export type ApiResponse<T = any> = {
    type: 'success' | 'error' | 'warning';
    message: string;
    data: T;
};

export type ErrorResponse = {
    code: string;
    details?: any;
    traceId?: string;
    metadata?: {
        file?: string;
        line?: number;
        function?: string;
    };
};

class ApiClient {
    private baseUrl: string;

    constructor() {
        this.baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    }

    private getHeaders(): HeadersInit {
        const headers: HeadersInit = {
            'Content-Type': 'application/json',
        };

        // Add auth token if available (client-side only)
        if (typeof window !== 'undefined') {
            const token = localStorage.getItem('token');
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }


        }

        return headers;
    }

    async request<T>(
        endpoint: string,
        options?: RequestInit
    ): Promise<T> {
        const url = `${this.baseUrl}${endpoint}`;
        const headers = this.getHeaders();

        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    ...headers,
                    ...options?.headers,
                },
            });

            if (response.status === 204) {
                return {} as T;
            }

            let data: ApiResponse<T>;
            const text = await response.text();

            try {
                data = text ? JSON.parse(text) : {};
            } catch (err) {
                if (!response.ok) {
                    throw new Error(text || response.statusText || 'Request failed');
                }
                // If OK but invalid JSON, return null or throw? 
                // Creating a dummy success response if empty
                data = { type: 'success', message: 'Success', data: {} as T };
            }

            if (!response.ok || (data && data.type === 'error')) {
                const error = new Error(data.message || 'Request failed');
                (error as any).data = data.data;
                (error as any).statusCode = response.status;
                throw error;
            }

            return data.data;
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    }

    async get<T>(endpoint: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'GET' });
    }

    async post<T>(endpoint: string, body?: any): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'POST',
            body: JSON.stringify(body),
        });
    }

    async patch<T>(endpoint: string, body?: any): Promise<T> {
        return this.request<T>(endpoint, {
            method: 'PATCH',
            body: JSON.stringify(body),
        });
    }

    async delete<T>(endpoint: string): Promise<T> {
        return this.request<T>(endpoint, { method: 'DELETE' });
    }
}

export const apiClient = new ApiClient();
