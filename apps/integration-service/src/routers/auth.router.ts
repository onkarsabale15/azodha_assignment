import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';

const router: Router = Router();
const controller = new AuthController();

router.get('/authorize', controller.authorize);
router.get('/callback', controller.callback);

export const authRouter: Router = router;
