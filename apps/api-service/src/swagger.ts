export const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Task Manager API',
            version: '1.0.0',
            description: 'Complete API for task management, user authentication, and Todoist integration',
        },
        servers: [
            {
                url: 'http://localhost:3001',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
    },
    tags: [
        { name: 'Auth', description: 'Authentication and OAuth with Todoist' },
        { name: 'Users', description: 'User management' },
        { name: 'Tasks', description: 'Task management operations' },
        { name: 'Projects', description: 'Project management operations' },
        { name: 'Sync', description: 'Synchronization triggers and status' },
        { name: 'Webhooks', description: 'Incoming webhooks from Todoist' },
    ],
    apis: ['./src/routers/*.ts'],
};
