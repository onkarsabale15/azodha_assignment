import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authMiddleware, authMiddlewareFlexible } from '../middleware/auth.middleware';

const router: Router = Router();
const controller = new AuthController();

/**
 * @swagger
 * /auth/authorize:
 *   get:
 *     summary: Initiate Todoist OAuth flow
 *     tags: [Auth]
 *     parameters:
 *       - in: query
 *         name: token
 *         schema:
 *           type: string
 *         required: true
 *         description: JWT token for authentication
 *     responses:
 *       302:
 *         description: Redirects to Todoist authorization page
 */
router.get('/authorize', authMiddlewareFlexible, controller.authorize);

/**
 * @swagger
 * /auth/callback:
 *   get:
 *     summary: Handle Todoist OAuth callback
 *     tags: [Auth]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: code
 *         schema:
 *           type: string
 *         required: true
 *         description: The authorization code
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         required: true
 *         description: The state parameter (validated against stored secure tokens)
 *     responses:
 *       200:
 *         description: Authorization successful
 *       400:
 *         description: Invalid state or missing code
 *       500:
 *         description: Authorization failed
 */
router.get('/callback', controller.callback);

/**
 * @swagger
 * /auth/revoke:
 *   post:
 *     summary: Revoke Todoist integration
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: Integration revoked successfully
 *       500:
 *         description: Failed to revoke
 */
router.post('/revoke', authMiddleware, controller.revoke);

export const authRouter: Router = router;
