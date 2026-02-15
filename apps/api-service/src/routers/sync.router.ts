import { Router } from 'express';
import { SyncController } from '../controllers/sync.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router: Router = Router();

let controller: SyncController;
const getController = () => {
    if (!controller) {
        controller = new SyncController();
    }
    return controller;
};

/**
 * @swagger
 * /sync/trigger:
 *   post:
 *     summary: Manually trigger a full sync with Todoist
 *     tags: [Sync]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       202:
 *         description: Sync triggered successfully
 *       500:
 *         description: Server error
 */
router.post('/trigger', authMiddleware, (req, res, next) => getController().trigger(req, res, next));

/**
 * @swagger
 * /sync/status:
 *   get:
 *     summary: Get current sync status
 *     tags: [Sync]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sync status retrieved
 *       500:
 *         description: Server error
 */
router.get('/status', authMiddleware, (req, res, next) => getController().status(req, res, next));

export const syncRouter: Router = router;
