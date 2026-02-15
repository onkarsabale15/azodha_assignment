import { initNodeInstrumentation } from '@packages/tracer/dist/node';
initNodeInstrumentation('api-service');
import { createLogger } from '@packages/logger';
const logger = createLogger('api-service');

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import { taskRouter } from './routers/task.router';
import { projectRouter } from './routers/project.router';
import { syncRouter } from './routers/sync.router';
import { authRouter } from './routers/auth.router';
import { userRouter } from './routers/user.router';
import { webhookRouter } from './routers/webhook.router';
import { RabbitMQConnection } from '@packages/messaging';
import { swaggerOptions } from './swagger';
import { requestLoggingMiddleware } from './middleware/logging.middleware';
import { responseMiddleware } from './middleware/response.middleware';
import { errorMiddleware } from './middleware/error.middleware';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors({
    origin: [process.env.FRONTEND_URL || 'http://localhost:3000'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'traceparent', 'tracestate', 'baggage'],
    exposedHeaders: ['traceparent', 'tracestate'],
}));
app.use(express.json());

// Request logging
app.use(requestLoggingMiddleware);

// Response wrapper
app.use(responseMiddleware);

// Swagger Docs
const specs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));

// Routes
app.use('/tasks', taskRouter);
app.use('/projects', projectRouter);
app.use('/sync', syncRouter);
app.use('/auth', authRouter);
app.use('/users', userRouter);
app.use('/webhooks', webhookRouter);

// Health Check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Global error handler (MUST be last)
app.use(errorMiddleware);

const start = async () => {
    try {
        // Connect to RabbitMQ (optional - server will start without it)
        try {
            const conn = RabbitMQConnection.getInstance();
            await conn.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672');
            conn.onConnectionClose(() => {
                logger.error('RabbitMQ connection lost. Exiting...');
                process.exit(1);
            });
            logger.info('RabbitMQ connected successfully');
        } catch (rabbitError) {
            logger.warn('RabbitMQ connection failed - server will start without message queue functionality');
            logger.warn(rabbitError);
        }

        app.listen(PORT, () => {
            logger.info(`Running on port ${PORT}`);
            logger.info(`Swagger docs available at http://localhost:${PORT}/api-docs`);
        });
    } catch (error) {
        logger.error(error as Error, 'Failed to start server');
        process.exit(1);
    }
};

start();
