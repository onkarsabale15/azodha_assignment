import { Router } from 'express';
import { TaskController } from '../controllers/task.controller';

const router: Router = Router();

// Lazy controller initialization
let controller: TaskController;
const getController = () => {
    if (!controller) {
        controller = new TaskController();
    }
    return controller;
};

router.post('/', (req, res) => getController().create(req, res));
router.get('/', (req, res) => getController().list(req, res));
router.patch('/:id', (req, res) => getController().update(req, res));

export const taskRouter: Router = router;
