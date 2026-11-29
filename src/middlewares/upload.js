import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { httpError } from '../lib/errors.js';
import { UPLOADS_DIR } from '../lib/images.js';

// Tamanho máximo do APK (padrão 200 MB). Para mudar, defina MAX_APK_MB no .env.
// Atenção: a hospedagem/proxy também pode ter um limite de envio próprio.
export const MAX_APK_MB = Number(process.env.MAX_APK_MB) > 0 ? Number(process.env.MAX_APK_MB) : 200;

// Imagens ficam na memória (são validadas e só depois gravadas, lib/images.js; limite de 5 MB
// conferido lá). O APK é grande demais para a memória: vai direto para um arquivo temporário
// em src/Uploads/.tmp (pasta oculta, não é servida) e só é movido depois de validado.
const TMP_DIR = path.join(UPLOADS_DIR, '.tmp');
const memory = multer.memoryStorage();
const disk = multer.diskStorage({
    destination: (req, file, cb) => {
        try {
            fs.mkdirSync(TMP_DIR, { recursive: true });
            cb(null, TMP_DIR);
        } catch (err) {
            cb(err);
        }
    },
    filename: (req, file, cb) => cb(null, `${crypto.randomBytes(16).toString('hex')}.part`),
});
const pick = (file) => (file.fieldname === 'apk' ? disk : memory);
const storage = {
    _handleFile: (req, file, cb) => pick(file)._handleFile(req, file, cb),
    _removeFile: (req, file, cb) => pick(file)._removeFile(req, file, cb),
};

const upload = multer({
    storage,
    limits: { fileSize: MAX_APK_MB * 1024 * 1024, files: 12, fields: 20 },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === 'apk') {
            if (/\.apk$/i.test(file.originalname)) return cb(null, true);
            return cb(httpError(400, 'Envie um arquivo .apk.'));
        }
        if (/^image\/(png|jpeg|webp)$/.test(file.mimetype)) return cb(null, true);
        cb(httpError(400, 'Envie imagens PNG, JPG ou WEBP.'));
    },
});

// Aplicativo: arquivo APK + ícone + capturas de tela (até 8)
export const uploadApplication = upload.fields([
    { name: 'apk', maxCount: 1 },
    { name: 'icon', maxCount: 1 },
    { name: 'screenshots', maxCount: 8 },
]);

// Site (iPhone): só link — ícone + imagem de apresentação, sem arquivo para baixar
export const uploadWebsite = upload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
]);