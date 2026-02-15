import * as amqp from 'amqplib/callback_api';
import { RabbitMQConnection } from './connection';
import { createLogger } from '@packages/logger';

const logger = createLogger('messaging:consumer');

export abstract class Consumer<T> {
    protected abstract queue: string;
    protected abstract exchange: string;
    protected abstract routingKey: string;
    protected abstract exchangeType: 'topic' | 'direct' | 'fanout';

    protected channel: amqp.Channel;
    protected maxRetries: number = 3;
    protected retryDelayMs: number = 5 * 60 * 1000; // 5 minutes

    constructor(channel: amqp.Channel) {
        this.channel = channel;
    }

    async consume(): Promise<void> {
        return new Promise((resolve, reject) => {
            // Setup main exchange
            this.channel.assertExchange(this.exchange, this.exchangeType, { durable: true }, (err1) => {
                if (err1) return reject(err1);

                // Setup Dead Letter Exchange (DLX)
                const dlxName = `${this.exchange}.dlx`;
                this.channel.assertExchange(dlxName, 'direct', { durable: true }, (err2) => {
                    if (err2) return reject(err2);

                    // Setup retry queue with TTL (messages expire after 5 minutes and go back to main queue)
                    const retryQueue = `${this.queue}.retry`;
                    this.channel.assertQueue(retryQueue, {
                        durable: true,
                        arguments: {
                            'x-message-ttl': this.retryDelayMs, // 5 minutes
                            'x-dead-letter-exchange': this.exchange, // Send back to main exchange after TTL
                            'x-dead-letter-routing-key': this.routingKey
                        }
                    }, (err3) => {
                        if (err3) return reject(err3);

                        // Bind retry queue to DLX
                        this.channel.bindQueue(retryQueue, dlxName, this.routingKey, {}, (err4) => {
                            if (err4) return reject(err4);

                            // Setup main queue with DLX
                            this.channel.assertQueue(this.queue, {
                                durable: true,
                                arguments: {
                                    'x-dead-letter-exchange': dlxName, // Failed messages go to DLX
                                    'x-dead-letter-routing-key': this.routingKey
                                }
                            }, (err5, q) => {
                                if (err5) return reject(err5);

                                // Bind main queue to main exchange
                                this.channel.bindQueue(q.queue, this.exchange, this.routingKey, {}, (err6) => {
                                    if (err6) return reject(err6);

                                    logger.info(`[Consumer] Waiting for messages in queue '${this.queue}' bound to exchange '${this.exchange}'`);
                                    logger.info(`[Consumer] DLQ enabled with ${this.maxRetries} retries and ${this.retryDelayMs / 1000}s delay`);

                                    this.channel.consume(q.queue, async (msg: amqp.Message | null) => {
                                        if (!msg) return;

                                        try {
                                            const content = JSON.parse(msg.content.toString()) as T;

                                            // Track retry count
                                            const retryCount = (msg.properties.headers?.['x-retry-count'] || 0) as number;

                                            await this.onMessage(content, msg);

                                            // Success - acknowledge the message
                                            this.channel.ack(msg);
                                        } catch (error) {
                                            logger.error(error as Error, `[Consumer] Error processing message`);

                                            const retryCount = (msg.properties.headers?.['x-retry-count'] || 0) as number;

                                            if (retryCount < this.maxRetries) {
                                                // Retry - reject and send to DLX (which routes to retry queue)
                                                logger.info(`[Consumer] Retry ${retryCount + 1}/${this.maxRetries} - message will be reprocessed in ${this.retryDelayMs / 1000}s`);

                                                // Increment retry count
                                                const headers = {
                                                    ...(msg.properties.headers || {}),
                                                    'x-retry-count': retryCount + 1
                                                };

                                                // Publish to retry queue with updated headers
                                                this.channel.publish(
                                                    dlxName,
                                                    this.routingKey,
                                                    msg.content,
                                                    {
                                                        ...msg.properties,
                                                        headers
                                                    }
                                                );

                                                // Acknowledge original message
                                                this.channel.ack(msg);
                                            } else {
                                                // Max retries exceeded - send to permanent DLQ
                                                logger.error(new Error('Max retries exceeded'), `[Consumer] Max retries (${this.maxRetries}) exceeded - moving to permanent DLQ`);

                                                const permanentDlq = `${this.queue}.dlq`;
                                                this.channel.assertQueue(permanentDlq, { durable: true }, (err) => {
                                                    if (!err) {
                                                        this.channel.sendToQueue(permanentDlq, msg.content, {
                                                            ...msg.properties,
                                                            headers: {
                                                                ...(msg.properties.headers || {}),
                                                                'x-failed-at': new Date().toISOString(),
                                                                'x-error': error instanceof Error ? error.message : String(error)
                                                            }
                                                        });
                                                    }
                                                });

                                                // Acknowledge to remove from main queue
                                                this.channel.ack(msg);
                                            }
                                        }
                                    }, {}, (err7) => {
                                        if (err7) return reject(err7);
                                        resolve();
                                    });
                                });
                            });
                        });
                    });
                });
            });
        });
    }

    abstract onMessage(data: T, msg: amqp.Message): Promise<void>;
}
