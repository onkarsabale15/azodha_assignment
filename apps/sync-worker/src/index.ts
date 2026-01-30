import { RabbitMQConnection } from '@packages/messaging';
import { PushSyncConsumer } from './consumers/push.consumer';
import { PullSyncConsumer } from './consumers/pull.consumer';

const start = async () => {
    try {
        const conn = RabbitMQConnection.getInstance();
        await conn.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672');
        const channel = conn.getChannel();

        // Start Consumers
        const pushConsumer = new PushSyncConsumer(channel);
        await pushConsumer.consume();

        const pullConsumer = new PullSyncConsumer(channel);
        await pullConsumer.consume();

        console.log('[SyncWorker] Started successfully.');
    } catch (error) {
        console.error('[SyncWorker] Startup failed', error);
        process.exit(1);
    }
};

start();
