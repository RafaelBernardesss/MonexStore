import prisma from './prisma.js';
import { httpError } from './errors.js';
import { STATUSES } from './validators.js';
import { deleteImages, discardTemp, formatSize, parseList, saveApk, saveImages } from './images.js';

// Cria os handlers de listar/buscar/criar/atualizar/publicar/excluir de um model.
//   model        nome do model no Prisma ('application' | 'website')
//   textFields   campos de texto vindos do formulário
//   validate     (dados, { hasApk }) => { campo: 'mensagem' }
//   singleImages campos com 1 imagem (nome do arquivo)
//   multiImages  campos com várias imagens (JSON com lista de arquivos)
//   apkColumn    coluna que guarda o nome do arquivo .apk enviado (só aplicativos)
//   serialize    (row) => objeto enviado ao front-end
export function makeCrud({ model, textFields, validate, singleImages = [], multiImages = [], apkColumn = null, serialize }) {
    const db = () => prisma[model];
    const isAdmin = (req) => Boolean(req.session);

    const pickText = (body = {}) => {
        const out = {};
        for (const f of textFields) if (body[f] !== undefined) out[f] = String(body[f]).trim();
        return out;
    };

    const filesOf = (row) => [
        ...singleImages.map((f) => row[f]),
        ...multiImages.flatMap((f) => parseList(row[f])),
        ...(apkColumn ? [row[apkColumn]] : []),
    ];

    // separa o APK (arquivo em disco) das imagens (memória)
    const splitFiles = (req) => {
        const { apk, ...images } = req.files || {};
        return { images, apkFile: apkColumn ? apk?.[0] : undefined };
    };

    const checkValid = (data, ctx) => {
        const campos = validate(data, ctx);
        const first = Object.values(campos)[0];
        if (first) throw httpError(400, first, campos);
    };

    return {
        async list(req, res) {
            const where = {};
            if (!isAdmin(req)) where.status = 'published';          // público só vê publicados
            else if (STATUSES.includes(req.query.status)) where.status = req.query.status;

            const rows = await db().findMany({ where, orderBy: { createdAt: 'desc' } });
            console.log(`[${model}] listagem admin=${isAdmin(req)} itens=${rows.length}`); // diagnóstico: aparece no log do servidor
            res.json(rows.map(serialize));
        },

        async get(req, res) {
            const row = await db().findUnique({ where: { id: req.params.id } });
            if (!row || (row.status !== 'published' && !isAdmin(req))) {
                throw httpError(404, 'Não encontrado');
            }
            res.json(serialize(row));
        },

        async create(req, res) {
            const { images, apkFile } = splitFiles(req);
            try {
                const data = pickText(req.body);
                if (apkFile) data.size = formatSize(apkFile.size); // tamanho vem do próprio arquivo
                checkValid(data, { hasApk: Boolean(apkFile) });

                const saved = await saveImages(images, multiImages);
                let apkName = '';
                try {
                    if (apkFile) apkName = (await saveApk(apkFile)).name;
                } catch (err) {
                    deleteImages(Object.values(saved).flat());
                    throw err;
                }

                const row = {
                    ...data,
                    ...Object.fromEntries(singleImages.map((f) => [f, saved[f] ?? ''])),
                    ...Object.fromEntries(multiImages.map((f) => [f, JSON.stringify(saved[f] ?? [])])),
                    ...(apkColumn ? { [apkColumn]: apkName } : {}),
                };

                try {
                    const created = await db().create({ data: row });
                    res.status(201).json(serialize(created));
                } catch (err) {
                    deleteImages(filesOf(row));
                    throw err;
                }
            } finally {
                await discardTemp(apkFile);
            }
        },

        async update(req, res) {
            const { images, apkFile } = splitFiles(req);
            try {
                const existing = await db().findUnique({ where: { id: req.params.id } });
                if (!existing) throw httpError(404, 'Não encontrado');

                // valida o resultado final (o que já existe + o que veio no formulário)
                const incoming = pickText(req.body);
                if (apkFile) incoming.size = formatSize(apkFile.size);
                const current = Object.fromEntries(textFields.map((f) => [f, existing[f]]));
                checkValid(
                    { ...current, ...incoming },
                    { hasApk: Boolean(apkFile) || Boolean(apkColumn && existing[apkColumn]) },
                );

                const saved = await saveImages(images, multiImages);
                const patch = { ...incoming };
                const replaced = [];

                for (const f of singleImages) {
                    if (saved[f]) { patch[f] = saved[f]; replaced.push(existing[f]); }
                }
                for (const f of multiImages) {
                    if (saved[f]) { patch[f] = JSON.stringify(saved[f]); replaced.push(...parseList(existing[f])); }
                }

                let apkName = '';
                try {
                    if (apkFile) {
                        apkName = (await saveApk(apkFile)).name;
                        patch[apkColumn] = apkName;
                        replaced.push(existing[apkColumn]); // o APK antigo é apagado (links antigos são ignorados)
                    }
                } catch (err) {
                    deleteImages(Object.values(saved).flat());
                    throw err;
                }

                try {
                    const updated = await db().update({ where: { id: existing.id }, data: patch });
                    deleteImages(replaced);
                    res.json(serialize(updated));
                } catch (err) {
                    deleteImages([...Object.values(saved).flat(), apkName]);
                    throw err;
                }
            } finally {
                await discardTemp(apkFile);
            }
        },

        async setStatus(req, res) {
            const status = req.body?.status;
            if (!STATUSES.includes(status)) throw httpError(400, 'Status inválido.');

            const existing = await db().findUnique({ where: { id: req.params.id } });
            if (!existing) throw httpError(404, 'Não encontrado');

            const updated = await db().update({ where: { id: existing.id }, data: { status } });
            res.json(serialize(updated));
        },

        async remove(req, res) {
            const existing = await db().findUnique({ where: { id: req.params.id } });
            if (!existing) throw httpError(404, 'Não encontrado');

            await db().delete({ where: { id: existing.id } });
            deleteImages(filesOf(existing));
            res.status(204).send();
        },
    };
}