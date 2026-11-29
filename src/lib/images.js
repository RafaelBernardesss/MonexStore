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

const SAFE_NAME = /^[a-f0-9]{32}\.(png|jpg|webp|apk)$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB por imagem

// ---------- APK ----------

// "24.3 MB" no formato que o painel e a validação esperam (KB, MB ou GB).
export function formatSize(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    if (mb >= 1) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Um APK é um ZIP que contém AndroidManifest.xml. Confere o conteúdo real (não a extensão):
// assinatura "PK" no início e o nome do manifesto no diretório central do ZIP.
export async function isValidApk(filePath) {
    const fh = await fs.promises.open(filePath, 'r');
    try {
        const { size } = await fh.stat();
        if (size < 22) return false;

        const head = Buffer.alloc(4);
        await fh.read(head, 0, 4, 0);
        if (!head.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return false;

        const tailLen = Math.min(size, 65557);
        const tail = Buffer.alloc(tailLen);
        await fh.read(tail, 0, tailLen, size - tailLen);
        const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
        if (eocd < 0 || eocd + 22 > tail.length) return false;

        const cdSize = tail.readUInt32LE(eocd + 12);
        const cdOffset = tail.readUInt32LE(eocd + 16);
        if (cdSize === 0 || cdSize > 32 * 1024 * 1024 || cdOffset + cdSize > size) return false;

        const cd = Buffer.alloc(cdSize);
        await fh.read(cd, 0, cdSize, cdOffset);
        return cd.includes('AndroidManifest.xml');
    } finally {
        await fh.close();
    }
}

// Recebe o arquivo temporário do multer (disco), confere e move para a pasta de uploads.
export async function saveApk(file) {
    if (!(await isValidApk(file.path))) {
        throw httpError(400, `"${file.originalname}" não é um APK válido.`);
    }
    const name = `${crypto.randomBytes(16).toString('hex')}.apk`;
    await fs.promises.rename(file.path, path.join(UPLOADS_DIR, name));
    return { name, size: file.size };
}

// Apaga o arquivo temporário do upload (se ainda existir). Seguro chamar sempre.
export async function discardTemp(file) {
    if (file?.path) await fs.promises.unlink(file.path).catch(() => {});
}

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
        if (f.buffer.length > MAX_IMAGE_BYTES) {
            throw httpError(400, `"${f.originalname}" passa de 5 MB.`);
        }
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