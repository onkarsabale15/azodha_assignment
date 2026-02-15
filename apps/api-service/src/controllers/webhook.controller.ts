import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { RabbitMQConnection, Publisher } from '@packages/messaging';
import { prisma } from '@packages/database';
import { ValidationError, UnauthorizedError } from '../errors/app-error';
import { setSuccessMessage } from '../middleware/response.middleware';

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

    handleWebhook = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const signature = req.headers['x-todoist-hmac-sha256'] as string;
            const { event_name, user_id, event_data } = req.body;

            if (!this.validateSignature(req.body, signature)) {
                console.warn('[Webhook] Invalid signature received');
                throw new UnauthorizedError('Invalid webhook signature');
            }

            const integration = await prisma.integration.findFirst({
                where: {
                    provider: 'TODOIST',
                    externalUserId: user_id.toString()
                }
            });

            if (!integration) {
                console.warn(`[Webhook] No integration found for Todoist user ${user_id}`);
                // Return 200 to acknowledge receipt even if no integration
                setSuccessMessage(res, 'Webhook received');
                res.status(200).send('ok');
                return;
            }

            // Acknowledge webhook immediately
            setSuccessMessage(res, 'Webhook received');
            res.status(200).send('ok');

            // Process webhook asynchronously
            await this.getPublisher().publish({
                user_id: user_id,
                event_name: event_name,
                event_data: event_data,
                internal_user_id: integration.userId,
                timestamp: new Date()
            }, 'todoist.webhook');

            console.log(`[Webhook] Published event ${event_name} for user ${user_id}`);

        } catch (error) {
            next(error);
        }
    }

    private validateSignature(payload: any, signature: string): boolean {
        if (!signature) return false;

        const hmac = crypto.createHmac('sha256', this.CLIENT_SECRET);
        hmac.update(JSON.stringify(payload));
        const computedSignature = hmac.digest('base64');

        return computedSignature === signature;
    }
}
