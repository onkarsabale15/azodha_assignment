import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { taskRouter } from './routers/task.router';
import { RabbitMQConnection } from '@packages/messaging';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(express.json());

// Routes
app.use('/tasks', taskRouter);

// Health Check
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

const start = async () => {
    try {
        // Connect to RabbitMQ
        await RabbitMQConnection.getInstance().connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672');

        app.listen(PORT, () => {
            console.log(`[TaskService] Running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

start();
