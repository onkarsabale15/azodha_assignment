import * as amqp from 'amqplib/callback_api';
import { RabbitMQConnection } from './connection';

export abstract class Consumer<T> {
    protected abstract queue: string;
    protected abstract exchange: string;
    protected abstract routingKey: string;
    protected abstract exchangeType: 'topic' | 'direct' | 'fanout';

    protected channel: amqp.Channel;

    constructor(channel: amqp.Channel) {
        this.channel = channel;
    }

    async consume(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.channel.assertExchange(this.exchange, this.exchangeType, { durable: true }, (err1) => {
                if (err1) return reject(err1);

                this.channel.assertQueue(this.queue, { durable: true }, (err2, q) => {
                    if (err2) return reject(err2);

                    this.channel.bindQueue(q.queue, this.exchange, this.routingKey, {}, (err3) => {
                        if (err3) return reject(err3);

                        console.log(`[Consumer] Waiting for messages in queue '${this.queue}' bound to exchange '${this.exchange}'`);

                        this.channel.consume(q.queue, async (msg: amqp.Message | null) => {
                            if (!msg) return;

                            try {
                                const content = JSON.parse(msg.content.toString()) as T;
                                await this.onMessage(content, msg);
                                this.channel.ack(msg);
                            } catch (error) {
                                console.error(`[Consumer] Error processing message:`, error);
                                this.channel.ack(msg);
                            }
                        }, {}, (err4) => {
                            if (err4) return reject(err4);
                            resolve();
                        });
                    });
                });
            });
        });
    }

    abstract onMessage(data: T, msg: amqp.Message): Promise<void>;
}
