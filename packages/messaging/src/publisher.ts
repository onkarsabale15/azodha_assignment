import * as amqp from 'amqplib/callback_api';
import { RabbitMQConnection } from './connection';
import { createLogger } from '@packages/logger';

const logger = createLogger('messaging:publisher');

export abstract class Publisher<T> {
    protected abstract exchange: string;
    protected abstract type: 'topic' | 'direct' | 'fanout';
    protected abstract routingKey: string;

    protected channel: amqp.Channel;

    constructor(channel: amqp.Channel) {
        this.channel = channel;
    }
    async publish(data: T, routingKey?: string): Promise<void> {
        return new Promise((resolve, reject) => {
            this.channel.assertExchange(this.exchange, this.type, { durable: true }, (err) => {
                if (err) return reject(err);

                const rKey = routingKey || this.routingKey;

                const sent = this.channel.publish(
                    this.exchange,
                    rKey,
                    Buffer.from(JSON.stringify(data)),
                    { persistent: true }
                );

                if (!sent) {
                    logger.warn(`[Publisher] Message not sent (buffer full)`);
                }

                logger.info(`[Publisher] Event published to exchange '${this.exchange}' with key '${rKey}'`);
                resolve();
            });
        });
    }
}
