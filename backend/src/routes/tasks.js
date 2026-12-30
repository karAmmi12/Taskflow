import express from 'express';
import {
    getTasks,
        getTaskById,
        createTask,
        updateTask,
        deleteTask,
        getTaskStats
} from '../controllers/taskController.js';

import { requireSession } from '../session.ts';

const router = express.Router();

// toutes les routes necessitent une authentification
router.use(requireSession);


router.get('/', getTasks);
router.get('/stats', getTaskStats);
router.get('/:id', getTaskById);
router.post('/', createTask);
router.put('/:id', updateTask);
router.delete('/:id', deleteTask);

export default router;
