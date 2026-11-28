import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.js';
import { uploadWebsite } from '../middlewares/upload.js';
import controller, { webClip } from '../controller/websiteController.js';

const router = Router();

// públicas (visitantes só recebem sites publicados)
router.get('/', controller.list);
router.get('/:id', controller.get);
router.get('/:id/webclip', webClip); // iPhone: adiciona o site na tela inicial

// administrador (sessão + token CSRF). requireAdmin vem ANTES do upload.
router.post('/', requireAdmin, uploadWebsite, controller.create);
router.put('/:id', requireAdmin, uploadWebsite, controller.update);
router.patch('/:id', requireAdmin, controller.setStatus);
router.delete('/:id', requireAdmin, controller.remove);

export default router;
