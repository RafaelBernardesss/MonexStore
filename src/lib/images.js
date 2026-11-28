import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { httpError } from './errors.js';

// Padrão: src/Uploads. Para guardar em outro lugar, defina UPLOADS_DIR no .env.
export const UPLOADS_DIR = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'Uploads');

// Descobre o tipo REAL da imagem pelo conteúdo (não confia na extensão nem no mimetype).
export function detectImage(buf) {
    if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return { ext: 'png' };
    }
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return { ext: 'jpg' };
    }
    if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
        return { ext: 'webp' };
    }
    return null;
}

export const fileUrl = (name) => (name ? `/uploads/${name}` : '');

export function parseList(json) {
    try {
        const v = JSON.parse(json);
        return Array.isArray(v) ? v : [];
    } catch {
        return [];
    }
}

const SAFE_NAME = /^[a-f0-9]{32}\.(png|jpg|webp)$/;

export function deleteImages(names = []) {
    for (const name of names) {
        if (typeof name === 'string' && SAFE_NAME.test(name)) {
            fs.unlink(path.join(UPLOADS_DIR, name), () => {});
        }
    }
}

// Recebe req.files do multer (memória). Valida tudo e só então grava em disco.
// Devolve { campo: 'arquivo.png' | ['a.jpg', ...] } (só os campos enviados).
export async function saveImages(files = {}, multiFields = []) {
    const entries = Object.entries(files).flatMap(([field, list]) => list.map((f) => [field, f]));

    for (const [, f] of entries) {
        if (!detectImage(f.buffer)) {
            throw httpError(400, `"${f.originalname}" não é uma imagem PNG, JPG ou WEBP válida.`);
        }
    }

    const saved = {};
    const written = [];
    try {
        for (const [field, f] of entries) {
            const name = `${crypto.randomBytes(16).toString('hex')}.${detectImage(f.buffer).ext}`;
            await fs.promises.writeFile(path.join(UPLOADS_DIR, name), f.buffer, { flag: 'wx' });
            written.push(name);
            if (multiFields.includes(field)) (saved[field] ??= []).push(name);
            else saved[field] = name;
        }
    } catch (err) {
        deleteImages(written);
        throw err;
    }
    return saved;
}
