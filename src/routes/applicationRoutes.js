import { Router } from 'express';
import { requireAdmin } from '../middlewares/auth.js';
import { uploadApplication } from '../middlewares/upload.js';
import controller from '../controller/applicationController.js';

const router = Router();

router.get('/', controller.list);
router.get('/:id', controller.get);
router.get('/:id/download', controller.download); 

router.post('/', requireAdmin, uploadApplication, controller.create);
router.put('/:id', requireAdmin, uploadApplication, controller.update);
router.patch('/:id', requireAdmin, controller.setStatus);
router.delete('/:id', requireAdmin, controller.remove);

export default router;