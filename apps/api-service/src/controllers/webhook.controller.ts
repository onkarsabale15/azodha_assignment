import { Request, Response } from 'express';
import crypto from 'crypto';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { prisma } from '@packages/database';

class WebhookPublisher extends Publisher<any> {
    protected exchange = 'webhook.events';
    protected type: 'topic' | 'direct' | 'fanout' = 'direct';
    protected routingKey = 'todoist.webhook';
}

export class WebhookController {
    private publisher?: WebhookPublisher;
    private readonly CLIENT_SECRET = process.env.TODOIST_CLIENT_SECRET!;

    private getPublisher() {
        if (!this.publisher) {
            const channel = RabbitMQConnection.getInstance().getChannel();
            this.publisher = new WebhookPublisher(channel);
        }
        return this.publisher;
    }

    handleWebhook = async (req: Request, res: Response) => {
        const signature = req.headers['x-todoist-hmac-sha256'] as string;
        const { event_name, user_id, event_data } = req.body;

        if (!this.validateSignature(req.body, signature)) {
            console.warn('[Webhook] Invalid signature received');
            res.status(403).json({ error: 'Invalid signature' });
            return;
        }

        try {
            const integration = await prisma.integration.findFirst({
                where: {
                    provider: 'TODOIST',
                    externalUserId: user_id.toString()
                }
            });

            if (!integration) {
                console.warn(`[Webhook] No integration found for Todoist user ${user_id}`);
                res.status(200).send('ok');
                return;
            }
            res.status(200).send('ok');

            await this.getPublisher().publish({
                user_id: user_id,
                event_name: event_name,
                event_data: event_data,
                internal_user_id: integration.userId,
                timestamp: new Date()
            }, 'todoist.webhook');

            console.log(`[Webhook] Event ${event_name} for user ${integration.userId} published`);

        } catch (error) {
            console.error('[Webhook] Failed to process webhook', error);
        }
    }

    private validateSignature(body: any, signature: string): boolean {
        if (!signature) {
            return false;
        }

        try {
            const hmac = crypto.createHmac('sha256', this.CLIENT_SECRET);
            hmac.update(JSON.stringify(body));
            const calculatedSignature = hmac.digest('base64');

            return calculatedSignature === signature;
        } catch (error) {
            console.error('[Webhook] Signature validation error:', error);
            console.error('[Webhook] Debug Info:', {
                hasClientSecret: !!this.CLIENT_SECRET,
                clientSecretLength: this.CLIENT_SECRET?.length,
                signatureReceived: signature
            });
            return false;
        }
    }
}
