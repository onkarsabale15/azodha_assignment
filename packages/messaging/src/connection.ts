import * as amqp from 'amqplib/callback_api';
import { createLogger } from '@packages/logger';

const logger = createLogger('messaging:connection');

export class RabbitMQConnection {
    private static instance: RabbitMQConnection;
    private connection: amqp.Connection | null = null;
    private channel: amqp.Channel | null = null;
    private connected: boolean = false;

    private constructor() { }

    public static getInstance(): RabbitMQConnection {
        if (!RabbitMQConnection.instance) {
            RabbitMQConnection.instance = new RabbitMQConnection();
        }
        return RabbitMQConnection.instance;
    }

    private onCloseCallback: (() => void) | null = null;
    async connect(url: string): Promise<void> {
        if (this.connected && this.connection) return;

        return new Promise((resolve, reject) => {
            amqp.connect(url, (err, conn) => {
                if (err) {
                    logger.error(err, '[RabbitMQ] Connection failed');
                    return reject(err);
                }

                this.connection = conn;

                conn.createChannel((err2, ch) => {
                    if (err2) {
                        logger.error(err2, '[RabbitMQ] Channel creation failed');
                        conn.close();
                        return reject(err2);
                    }

                    this.channel = ch;
                    this.connected = true;
                    logger.info('[RabbitMQ] Connected successfully.');

                    conn.on('close', () => {
                        logger.error(new Error('Connection closed'), '[RabbitMQ] Connection closed.');
                        this.connected = false;
                        this.connection = null;
                        this.channel = null;
                        if (this.onCloseCallback) {
                            this.onCloseCallback();
                        }
                    });

                    conn.on('error', (err3: Error) => {
                        logger.error(err3, '[RabbitMQ] Connection error');
                    });

                    resolve();
                });
            });
        });
    }


    public onConnectionClose(callback: () => void) {
        this.onCloseCallback = callback;
    }

    getChannel(): amqp.Channel {
        if (!this.channel) {
            throw new Error('[RabbitMQ] Channel not initialized. Call connect() first.');
        }
        return this.channel;
    }
}
