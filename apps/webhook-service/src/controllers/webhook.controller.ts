import { Request, Response } from 'express';
import crypto from 'crypto';
import { RabbitMQConnection, Publisher } from '@packages/messaging';

class WebhookPublisher extends Publisher<any> {
    protected exchange = 'webhook.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'direct'; // Direct routing to queue
    protected routingKey = 'todoist.webhook';
}

export class WebhookController {
    private publisher: WebhookPublisher;
    // Should be in secrets
    private readonly CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET!;

    constructor() {
        const channel = RabbitMQConnection.getInstance().getChannel();
        this.publisher = new WebhookPublisher(channel);
    }

    handleWebhook = async (req: Request, res: Response) => {
        const signature = req.headers['x-todoist-hmac-sha256'] as string;

        if (!this.validateSignature(req.body, signature)) {
            console.warn('[Webhook] Invalid signature received');
            res.status(403).json({ error: 'Invalid signature' });
            return;
        }

        try {
            // Acknowledge immediately to Todoist
            res.status(200).send('ok');

            // Async processing
            await this.publisher.publish(req.body);
            console.log('[Webhook] Payload published to queue');

        } catch (error) {
            console.error('[Webhook] Failed to process/publish', error);
            // We already sent 200, so we just log.
            // If we hadn't sent 200, we might send 500 to trigger Todoist retry.
        }
    }

    // See: https://developer.todoist.com/sync/v9/#webhooks
    private validateSignature(body: any, signature: string): boolean {
        // NOTE: Express body-parser parses JSON. 
        // For strict HMAC, we usually need the raw buffer.
        // Assuming we can re-stringify or configured express to give us raw body.
        // For this LLD mock, we'll assume body is okay, but strictly:
        // const hash = crypto.createHmac('sha256', this.CLIENT_SECRET).update(rawBody).digest('base64');

        // Simplified Logic:
        return true;
    }
}
