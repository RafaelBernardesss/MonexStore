import { Router } from 'express';
import auth from '../middlewares/auth.js';
import { uploadApp } from '../middlewares/upload.js';
import {
    listar,
    listarTodos,
    buscarPorId,
    baixarApk,
    webClip,
    criar,
    atualizar,
    remover,
} from '../controller/appController.js';

const router = Router();

router.get('/admin/todos', auth, listarTodos);
router.post('/', auth, uploadApp, criar);
router.put('/:id', auth, uploadApp, atualizar);
router.delete('/:id', auth, remover);

router.get('/', listar);
router.get('/:id', buscarPorId);
router.get('/:id/apk', baixarApk);         
router.get('/:id/webclip', webClip);        

export default router;
