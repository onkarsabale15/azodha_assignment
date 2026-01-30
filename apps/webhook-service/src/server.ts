import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { webhookRouter } from './routers/webhook.router';
import { RabbitMQConnection } from '@packages/messaging';

const app = express();
const PORT = process.env.PORT || 3003;

app.use(helmet());
app.use(cors());
app.use(express.json()); // Need raw body for real HMAC, keeping json for now

app.use('/webhooks', webhookRouter);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

const start = async () => {
    try {
        await RabbitMQConnection.getInstance().connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672');

        app.listen(PORT, () => {
            console.log(`[WebhookService] Running on port ${PORT}`);
        });
    } catch (error) {
        process.exit(1);
    }
};

start();
