import { initNodeInstrumentation } from '@packages/tracer/dist/node';
initNodeInstrumentation('sync-worker');
import { createLogger } from '@packages/logger';
const logger = createLogger('sync-worker');

import 'dotenv/config';
import { RabbitMQConnection } from '@packages/messaging';
import { PushSyncConsumer } from './consumers/push.consumer';
import { ProjectPushConsumer } from './consumers/project.push.consumer';
import { PullSyncConsumer } from './consumers/pull.consumer';

const start = async () => {
    try {
        const conn = RabbitMQConnection.getInstance();
        await conn.connect(process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672');
        conn.onConnectionClose(() => {
            logger.error(new Error('RabbitMQ connection lost'), '[SyncWorker] RabbitMQ connection lost. Exiting...');
            process.exit(1);
        });
        const channel = conn.getChannel();

        const pushConsumer = new PushSyncConsumer(channel);
        await pushConsumer.consume();

        const projectPushConsumer = new ProjectPushConsumer(channel);
        await projectPushConsumer.consume();

        const pullConsumer = new PullSyncConsumer(channel);

        await pullConsumer.consume();

        logger.info('[SyncWorker] Started successfully');
    } catch (error) {
        logger.error(error as Error, '[SyncWorker] Failed to start:');
        process.exit(1);
    }
};

start();
