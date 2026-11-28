import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.js';
import { uploadApplication } from '../middlewares/upload.js';
import controller from '../controller/applicationController.js';

const router = Router();

// públicas (visitantes só recebem apps publicados)
router.get('/', controller.list);
router.get('/:id', controller.get);

// administrador (sessão + token CSRF). requireAdmin vem ANTES do upload.
router.post('/', requireAdmin, uploadApplication, controller.create);
router.put('/:id', requireAdmin, uploadApplication, controller.update);
router.patch('/:id', requireAdmin, controller.setStatus);
router.delete('/:id', requireAdmin, controller.remove);

export default router;
