import multer from 'multer';
import { httpError } from '../lib/errors.js';

// Imagens ficam na memória, são validadas e só depois gravadas (lib/images.js).
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 10, fields: 20 }, // 5 MB por imagem
    fileFilter: (req, file, cb) => {
        if (/^image\/(png|jpeg|webp)$/.test(file.mimetype)) return cb(null, true);
        cb(httpError(400, 'Envie imagens PNG, JPG ou WEBP.'));
    },
});

// Aplicativo: ícone + capturas de tela (até 8)
export const uploadApplication = upload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'screenshots', maxCount: 8 },
]);

// Site: ícone + imagem de apresentação
export const uploadWebsite = upload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
]);
