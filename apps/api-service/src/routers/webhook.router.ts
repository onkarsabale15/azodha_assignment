import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';

const router: Router = Router();


let controller: WebhookController;
const getController = () => {
    if (!controller) {
        controller = new WebhookController();
    }
    return controller;
};

/**
 * @swagger
 * components:
 *   schemas:
 *     TodoistWebhookEvent:
 *       type: object
 *       required:
 *         - event_name
 *         - user_id
 *         - event_data
 *       properties:
 *         event_name:
 *           type: string
 *           description: The name of the event (e.g., item:added)
 *         user_id:
 *           type: string
 *           description: The ID of the user who triggered the event
 *         event_data:
 *           type: object
 *           description: The payload of the event
 * 
 * /webhooks/todoist:
 *   post:
 *     summary: Receive Todoist webhooks
 *     tags: [Webhooks]
 *     parameters:
 *       - in: header
 *         name: x-todoist-hmac-sha256
 *         schema:
 *           type: string
 *         required: true
 *         description: HMAC SHA256 signature for verification
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TodoistWebhookEvent'
 *     responses:
 *       200:
 *         description: Webhook received and processed successfully
 *       403:
 *         description: Invalid signature
 *       500:
 *         description: Internal processing error
 */
router.post('/todoist', (req, res, next) => getController().handleWebhook(req, res, next));

export const webhookRouter: Router = router;
