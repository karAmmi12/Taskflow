import express from 'express';
import {
    changeEvent, createApplication, createEvent, deleteApplication, getApplication, getApplications,
    getApplicationStats, removeEvent, updateApplication
} from '../controllers/applicationController.ts';
import authMiddleware from '../middleware/auth.js';

const router = express.Router();

router.use(authMiddleware);

router.get('/', getApplications);
router.get('/stats', getApplicationStats);
router.get('/:id', getApplication);
router.post('/', createApplication);
router.put('/:id', updateApplication);
router.delete('/:id', deleteApplication);
router.post('/:id/events', createEvent);
router.put('/:id/events/:eventId', changeEvent);
router.delete('/:id/events/:eventId', removeEvent);

export default router;
