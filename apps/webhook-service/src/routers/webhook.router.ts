import { Router } from 'express';
import { WebhookController } from '../controllers/webhook.controller';

const router: Router = Router();

let controller: WebhookController;
const getController = () => {
    if (!controller) controller = new WebhookController();
    return controller;
};

router.post('/todoist', (req, res) => getController().handleWebhook(req, res));

export const webhookRouter: Router = router;
