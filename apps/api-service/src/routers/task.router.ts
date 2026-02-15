import { Router } from 'express';
import { TaskController } from '../controllers/task.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router: Router = Router();

let controller: TaskController;
const getController = () => {
    if (!controller) {
        controller = new TaskController();
    }
    return controller;
};

/**
 * @swagger
 * components:
 *   schemas:
 *     Task:
 *       type: object
 *       required:
 *         - content
 *         - user_id
 *       properties:
 *         id:
 *           type: string
 *           description: The auto-generated id of the task
 *         content:
 *           type: string
 *           description: The task content
 *         description:
 *           type: string
 *           description: The task description
 *         user_id:
 *           type: string
 *           description: The user id
 *         project_id:
 *           type: string
 *           description: The project id
 *         isCompleted:
 *           type: boolean
 *           description: Whether the task is completed
 *     CreateTaskRequest:
 *       type: object
 *       required:
 *         - content
 *       properties:
 *         content:
 *           type: string
 *           description: The task content
 *         description:
 *           type: string
 *           description: The task description
 *         project_id:
 *           type: string
 *           description: The project id
 */

/**
 * @swagger
 * /tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateTaskRequest'
 *     responses:
 *       201:
 *         description: The task was successfully created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Task'
 *       500:
 *         description: Some server error
 */
router.post('/', authMiddleware, (req, res, next) => getController().create(req, res, next));

/**
 * @swagger
 * /tasks:
 *   get:
 *     summary: Returns the list of all tasks for a user
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The list of tasks
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Task'
 */
router.get('/', authMiddleware, (req, res, next) => getController().list(req, res, next));

/**
 * @swagger
 * /tasks/{id}:
 *   get:
 *     summary: Get a single task by ID
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The task id
 *     responses:
 *       200:
 *         description: Task details
 *       404:
 *         description: Task not found
 *       500:
 *         description: Server error
 */
router.get('/:id', authMiddleware, (req, res, next) => getController().getById(req, res, next));

/**
 * @swagger
 * /tasks/{id}:
 *   patch:
 *     summary: Update a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The task id
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Task'
 *     responses:
 *       200:
 *         description: The task was updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Task'
 *       404:
 *         description: The task was not found
 *       500:
 *         description: Some server error
 */
router.patch('/:id', authMiddleware, (req, res, next) => getController().update(req, res, next));

/**
 * @swagger
 * /tasks/{id}:
 *   delete:
 *     summary: Delete a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The task id
 *     responses:
 *       204:
 *         description: Task deleted successfully
 *       404:
 *         description: Task not found
 *       500:
 *         description: Some server error
 */
router.delete('/:id', authMiddleware, (req, res, next) => getController().delete(req, res, next));

export const taskRouter: Router = router;
