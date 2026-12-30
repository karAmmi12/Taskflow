import express from 'express';
import {
    generateCV,
    generateCoverLetter,
    downloadDocument,
    getDocuments,
    getTemplates,
    testAIConnection,
    deleteDocument
} from '../controllers/documentController.js';

import authMiddleware from '../middleware/auth.js';

const router = express.Router();

// Toutes les routes nécessitent une authentification
router.use(authMiddleware);

// Routes principales
router.get('/', getDocuments);
router.get('/templates', getTemplates);
router.get('/test-ai', testAIConnection);
router.get('/download/:id', downloadDocument);

router.post('/cv', generateCV);
router.post('/cover-letter', generateCoverLetter);

router.delete('/:id', deleteDocument);

export default router;
