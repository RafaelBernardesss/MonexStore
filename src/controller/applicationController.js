import fs from 'fs';
import path from 'path';
import prisma from '../lib/prisma.js';
import { httpError } from '../lib/errors.js';
import { makeCrud } from '../lib/crud.js';
import { validateApplication } from '../lib/validators.js';
import { UPLOADS_DIR, fileUrl, parseList } from '../lib/images.js';

// Formato exato que o front-end espera (veja monexStore/services/applicationService.js)
function serialize(a) {
    return {
        id: a.id,
        name: a.name,
        description: a.description,
        category: a.category,
        version: a.version,
        size: a.size,
        icon: fileUrl(a.icon),
        screenshots: parseList(a.screenshots).map(fileUrl),
        // APK enviado pelo painel: o download passa por /api/applications/:id/download,
        // que entrega o arquivo com o NOME DO APLICATIVO. Cadastros antigos com link continuam funcionando.
        apkUrl: /^https?:\/\//i.test(a.apkUrl)
            ? a.apkUrl
            : (a.apkUrl ? `/api/applications/${a.id}/download` : ''),
        status: a.status,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
    };
}

const crud = makeCrud({
    model: 'application',
    textFields: ['name', 'description', 'category', 'version', 'size', 'status'], // size é calculado do APK
    validate: validateApplication,
    singleImages: ['icon'],
    multiImages: ['screenshots'],
    apkColumn: 'apkUrl', // guarda o nome do arquivo .apk enviado
    serialize,
});

// "Bela Donzela" -> "Bela_Donzela.apk" (sem acentos nem caracteres que o sistema de arquivos não aceita)
function apkFileName(name) {
    const base = String(name || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9 ._-]/g, '')
        .trim()
        .replace(/\s+/g, '_');
    return `${base || 'aplicativo'}.apk`;
}

// GET /api/applications/:id/download  -> baixa o APK com o nome dado ao aplicativo no painel
async function download(req, res) {
    const app = await prisma.application.findUnique({ where: { id: req.params.id } });
    if (!app || (app.status !== 'published' && !req.session)) throw httpError(404, 'Não encontrado');
    if (!/^[a-f0-9]{32}\.apk$/.test(app.apkUrl)) throw httpError(404, 'APK não disponível');

    const file = path.join(UPLOADS_DIR, app.apkUrl);
    if (!fs.existsSync(file)) throw httpError(404, 'Arquivo APK não encontrado no servidor');

    res.type('application/vnd.android.package-archive');
    res.download(file, apkFileName(app.name));
}

export default { ...crud, download };