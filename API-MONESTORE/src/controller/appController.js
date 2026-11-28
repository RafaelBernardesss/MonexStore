import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import prisma from '../lib/prisma.js';
import { UPLOADS_DIR } from '../middlewares/upload.js';


function baseUrl(req) {
    return process.env.BASE_URL || `${req.protocol}://${req.get('host')}`;
}

function urlValida(valor) {
    try {
        const u = new URL(valor);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

function apagarArquivo(nome) {
    if (!nome) return;
    fs.unlink(path.join(UPLOADS_DIR, nome), () => {});
}

function apagarArquivosEnviados(files) {
    Object.values(files || {}).flat().forEach((f) => apagarArquivo(f.filename));
}

function paraBool(valor, padrao) {
    if (valor === undefined) return padrao;
    return valor === true || valor === 'true' || valor === '1';
}

function formatar(app, req) {
    const base = baseUrl(req);

    return {
        id: app.id,
        nome: app.nome,
        descricao: app.descricao,
        categoria: app.categoria,
        ativo: app.ativo,
        iconeUrl: app.icone ? `${base}/uploads/${app.icone}` : null,
        ios: {
            linkSite: app.linkSite,
            // botão "Adicionar à tela inicial" (instala um Web Clip no iPhone)
            webClipUrl: app.linkSite ? `${base}/apps/${app.id}/webclip` : null,
        },
        android: {
            apkUrl: app.apk ? `${base}/apps/${app.id}/apk` : null,
            linkAndroid: app.linkAndroid,
        },
        createdAt: app.createdAt,
        updatedAt: app.updatedAt,
    };
}

function uuidEstavel(texto) {
    const h = crypto.createHash('sha1').update(texto).digest('hex').toUpperCase();
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function escapeXml(txt = '') {
    return String(txt)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function validarCampos({ linkSite, linkAndroid }) {
    if (linkSite && !urlValida(linkSite)) return 'linkSite precisa ser uma URL http(s) válida';
    if (linkAndroid && !urlValida(linkAndroid)) return 'linkAndroid precisa ser uma URL http(s) válida';
    return null;
}


export async function listar(req, res) {
    const { categoria, busca } = req.query;

    const apps = await prisma.app.findMany({
        where: {
            ativo: true,
            ...(categoria ? { categoria: String(categoria) } : {}),
            ...(busca ? { nome: { contains: String(busca) } } : {}),
        },
        orderBy: { createdAt: 'desc' },
    });

    res.json(apps.map((a) => formatar(a, req)));
}

export async function buscarPorId(req, res) {
    const app = await prisma.app.findUnique({ where: { id: Number(req.params.id) } });

    if (!app || !app.ativo) return res.status(404).json({ erro: 'App não encontrado' });

    res.json(formatar(app, req));
}

export async function baixarApk(req, res) {
    const app = await prisma.app.findUnique({ where: { id: Number(req.params.id) } });

    if (!app || !app.ativo || !app.apk) {
        return res.status(404).json({ erro: 'APK não encontrado' });
    }

    const nomeArquivo = `${app.nome.replace(/[^\w\-]+/g, '_')}.apk`;
    res.download(path.join(UPLOADS_DIR, app.apk), nomeArquivo);
}

export async function webClip(req, res) {
    const app = await prisma.app.findUnique({ where: { id: Number(req.params.id) } });

    if (!app || !app.ativo || !app.linkSite) {
        return res.status(404).json({ erro: 'Este app não tem link de site' });
    }

    let iconeXml = '';
    if (app.icone && app.icone.toLowerCase().endsWith('.png')) {
        try {
            const png = fs.readFileSync(path.join(UPLOADS_DIR, app.icone));
            iconeXml = `<key>Icon</key>\n\t\t\t<data>${png.toString('base64')}</data>`;
        } catch {
            
        }
    }

    const nome = escapeXml(app.nome);
    const idPerfil = `com.monestore.webclip.${app.id}`;

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>PayloadContent</key>
	<array>
		<dict>
			<key>FullScreen</key>
			<true/>
			<key>IsRemovable</key>
			<true/>
			${iconeXml}
			<key>Label</key>
			<string>${nome}</string>
			<key>PayloadDisplayName</key>
			<string>${nome}</string>
			<key>PayloadIdentifier</key>
			<string>${idPerfil}.clip</string>
			<key>PayloadType</key>
			<string>com.apple.webClip.managed</string>
			<key>PayloadUUID</key>
			<string>${uuidEstavel(`clip-${app.id}`)}</string>
			<key>PayloadVersion</key>
			<integer>1</integer>
			<key>Precomposed</key>
			<true/>
			<key>URL</key>
			<string>${escapeXml(app.linkSite)}</string>
		</dict>
	</array>
	<key>PayloadDisplayName</key>
	<string>${nome}</string>
	<key>PayloadDescription</key>
	<string>Adiciona ${nome} na tela inicial</string>
	<key>PayloadIdentifier</key>
	<string>${idPerfil}</string>
	<key>PayloadOrganization</key>
	<string>MoneStore</string>
	<key>PayloadRemovalDisallowed</key>
	<false/>
	<key>PayloadType</key>
	<string>Configuration</string>
	<key>PayloadUUID</key>
	<string>${uuidEstavel(`perfil-${app.id}`)}</string>
	<key>PayloadVersion</key>
	<integer>1</integer>
</dict>
</plist>
`;

    res.setHeader('Content-Type', 'application/x-apple-aspen-config');
    res.setHeader('Content-Disposition', `attachment; filename="app-${app.id}.mobileconfig"`);
    res.send(xml);
}

export async function listarTodos(req, res) {
    const apps = await prisma.app.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(apps.map((a) => formatar(a, req)));
}

export async function criar(req, res) {
    const { nome, descricao, categoria, linkSite, linkAndroid, ativo } = req.body || {};

    const erro = !nome ? 'O campo nome é obrigatório' : validarCampos({ linkSite, linkAndroid });
    if (erro) {
        apagarArquivosEnviados(req.files);
        return res.status(400).json({ erro });
    }

    if (!linkSite && !req.files?.apk && !linkAndroid) {
        apagarArquivosEnviados(req.files);
        return res.status(400).json({
            erro: 'Informe ao menos um: linkSite (iOS), apk ou linkAndroid (Android)',
        });
    }

    const app = await prisma.app.create({
        data: {
            nome,
            descricao: descricao || null,
            categoria: categoria || null,
            linkSite: linkSite || null,
            linkAndroid: linkAndroid || null,
            icone: req.files?.icone?.[0]?.filename ?? null,
            apk: req.files?.apk?.[0]?.filename ?? null,
            ativo: paraBool(ativo, true),
        },
    });

    res.status(201).json(formatar(app, req));
}

export async function atualizar(req, res) {
    const id = Number(req.params.id);
    const existente = await prisma.app.findUnique({ where: { id } });

    if (!existente) {
        apagarArquivosEnviados(req.files);
        return res.status(404).json({ erro: 'App não encontrado' });
    }

    const { nome, descricao, categoria, linkSite, linkAndroid, ativo } = req.body || {};

    const erro = validarCampos({ linkSite, linkAndroid });
    if (erro) {
        apagarArquivosEnviados(req.files);
        return res.status(400).json({ erro });
    }

    const novoIcone = req.files?.icone?.[0]?.filename;
    const novoApk = req.files?.apk?.[0]?.filename;

    const texto = (valor, atual) => (valor === undefined ? atual : valor || null);

    const app = await prisma.app.update({
        where: { id },
        data: {
            nome: nome || existente.nome,
            descricao: texto(descricao, existente.descricao),
            categoria: texto(categoria, existente.categoria),
            linkSite: texto(linkSite, existente.linkSite),
            linkAndroid: texto(linkAndroid, existente.linkAndroid),
            icone: novoIcone ?? existente.icone,
            apk: novoApk ?? existente.apk,
            ativo: paraBool(ativo, existente.ativo),
        },
    });

    if (novoIcone) apagarArquivo(existente.icone);
    if (novoApk) apagarArquivo(existente.apk);

    res.json(formatar(app, req));
}

export async function remover(req, res) {
    const id = Number(req.params.id);
    const existente = await prisma.app.findUnique({ where: { id } });

    if (!existente) return res.status(404).json({ erro: 'App não encontrado' });

    await prisma.app.delete({ where: { id } });
    apagarArquivo(existente.icone);
    apagarArquivo(existente.apk);

    res.status(204).send();
}
