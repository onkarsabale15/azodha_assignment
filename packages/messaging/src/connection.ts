import * as amqp from 'amqplib/callback_api';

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
                    console.error('[RabbitMQ] Connection failed', err);
                    return reject(err);
                }

                this.connection = conn;

                conn.createChannel((err2, ch) => {
                    if (err2) {
                        console.error('[RabbitMQ] Channel creation failed', err2);
                        conn.close();
                        return reject(err2);
                    }

                    this.channel = ch;
                    this.connected = true;
                    console.log('[RabbitMQ] Connected successfully.');

                    conn.on('close', () => {
                        console.error('[RabbitMQ] Connection closed.');
                        this.connected = false;
                        this.connection = null;
                        this.channel = null;
                        if (this.onCloseCallback) {
                            this.onCloseCallback();
                        }
                    });

                    conn.on('error', (err3: Error) => {
                        console.error('[RabbitMQ] Connection error', err3);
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
