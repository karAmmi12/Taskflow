import express from 'express';
import { createDocument, deleteDocument, listDocuments, openDocument, pdfOf, updateDocument, type DocumentType } from '../documents/documents.ts';
import { CV_TEMPLATES } from '../documents/html.ts';
import { demoPdfLimits } from '../demo/limits.ts';
import { handler } from '../handler.ts';
import { InputError, oneOf, optionalText, readInput, requiredText } from '../input.ts';
import { requireSession } from '../session.ts';

const router = express.Router();
router.use(requireSession);

router.get('/', handler(async (req, res) => {
    res.json({ documents: await listDocuments(req.userId) });
}));

router.post('/', handler(async (req, res) => {
    const { type, applicationId = null } = readInput(
        { type: oneOf('Type', ['cv', 'cover_letter']), applicationId: optionalText }, req.body, ['type']
    ) as { type: DocumentType; applicationId?: string | null };
    res.status(201).json(await createDocument(req.userId, type, applicationId));
}));

router.get('/:id', handler(async (req, res) => {
    res.json(await openDocument(req.userId, req.params.id));
}));

router.put('/:id', handler(async (req, res) => {
    const change = readInput({ title: requiredText('Donnez un nom au document'), template: oneOf('Modèle', CV_TEMPLATES) }, req.body);
    res.json(await updateDocument(req.userId, req.params.id, change, req.body?.content));
}));

router.get('/:id/pdf', demoPdfLimits, handler(async (req, res) => {
    const result = await pdfOf(req.userId, req.params.id, req.demo);
    if ('pdf' in result) {
        res.attachment(`${result.title}.pdf`).type('pdf').send(result.pdf);
        return;
    }
    await new Promise<void>((done, fail) => {
        res.download(result.file, `${result.title}.pdf`, (error) => {
            if (!error) done();
            else fail(res.headersSent ? error : new InputError("Le fichier de cet ancien document n'est plus sur le serveur.", 404));
        });
    });
}));

router.delete('/:id', handler(async (req, res) => {
    await deleteDocument(req.userId, req.params.id);
    res.json({ message: 'Document supprimé' });
}));

export default router;
