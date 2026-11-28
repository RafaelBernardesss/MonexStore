import fs from 'fs';
import path from 'path';
import prisma from '../lib/prisma.js';
import { makeCrud } from '../lib/crud.js';
import { httpError } from '../lib/errors.js';
import { validateWebsite } from '../lib/validators.js';
import { fileUrl, UPLOADS_DIR } from '../lib/images.js';
import { buildWebClip } from '../lib/webclip.js';

// Formato exato que o front-end espera (veja monexStore/services/websiteService.js)
function serialize(s) {
    return {
        id: s.id,
        name: s.name,
        description: s.description,
        category: s.category,
        cover: fileUrl(s.cover),
        icon: fileUrl(s.icon),
        url: s.url,
        // botão "Adicionar à tela inicial" (iPhone): baixa o perfil Web Clip
        webClipUrl: `/api/websites/${s.id}/webclip`,
        status: s.status,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
    };
}

export default makeCrud({
    model: 'website',
    textFields: ['name', 'description', 'category', 'url', 'status'],
    validate: validateWebsite,
    singleImages: ['icon', 'cover'],
    serialize,
});

// GET /api/websites/:id/webclip  (público, só sites publicados)
export async function webClip(req, res) {
    const site = await prisma.website.findUnique({ where: { id: req.params.id } });
    if (!site || site.status !== 'published') throw httpError(404, 'Site não encontrado');

    // o Web Clip só aceita PNG no ícone
    let iconPng;
    if (site.icon.endsWith('.png')) {
        try {
            iconPng = await fs.promises.readFile(path.join(UPLOADS_DIR, site.icon));
        } catch {
            // sem ícone: o iPhone usa uma miniatura do site
        }
    }

    const xml = buildWebClip({ id: site.id, name: site.name, url: site.url, iconPng });

    res.setHeader('Content-Type', 'application/x-apple-aspen-config');
    res.setHeader('Content-Disposition', `attachment; filename="monex-${site.id}.mobileconfig"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(xml);
}
