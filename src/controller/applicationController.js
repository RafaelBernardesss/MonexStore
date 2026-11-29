import { makeCrud } from '../lib/crud.js';
import { validateApplication } from '../lib/validators.js';
import { fileUrl, parseList } from '../lib/images.js';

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
        // arquivo enviado pelo painel (/uploads/xxx.apk); cadastros antigos com link continuam funcionando
        apkUrl: /^https?:\/\//i.test(a.apkUrl) ? a.apkUrl : fileUrl(a.apkUrl),
        status: a.status,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
    };
}

export default makeCrud({
    model: 'application',
    textFields: ['name', 'description', 'category', 'version', 'size', 'status'], // size é calculado do APK
    validate: validateApplication,
    singleImages: ['icon'],
    multiImages: ['screenshots'],
    apkColumn: 'apkUrl', // guarda o nome do arquivo .apk enviado
    serialize,
});