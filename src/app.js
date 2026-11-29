import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { UPLOADS_DIR } from './lib/images.js';
import { loadSession } from './middlewares/auth.js';
import { aguardarBanco } from './lib/initDb.js';
import { MAX_APK_MB } from './middlewares/upload.js';

//parte para importar as rotas para o servidor poder usar
import authRoutes from './routes/authRoutes.js';
import applicationRoutes from './routes/applicationRoutes.js';
import websiteRoutes from './routes/websiteRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

// cabeçalhos de segurança
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
});

// Front e API no mesmo servidor => não precisa de CORS.
// Só libera se CORS_ORIGIN estiver definido (front em outro domínio).
const origins = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : false, credentials: true }));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// imagens enviadas pelo admin
app.use('/uploads', express.static(UPLOADS_DIR, {
    setHeaders: (res, filePath) => {
        // APK: tipo correto e baixado como arquivo (o Android reconhece como instalador)
        if (filePath.endsWith('.apk')) {
            res.setHeader('Content-Type', 'application/vnd.android.package-archive');
            res.setHeader('Content-Disposition', 'attachment');
        }
    },
}));

// ---------- API ----------
app.get('/api', (req, res) => {
    res.json({ mensagem: 'API Rodando!' });
});

app.use('/api', aguardarBanco);
app.use('/api', loadSession);

// a API nunca deve ser guardada em cache (navegador, CDN ou proxy da hospedagem):
// uma lista vazia em cache faria os apps publicados não aparecerem para os visitantes
app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

// ---------- Front-end (pasta monexStore, ao lado de server.js) ----------
const FRONT_DIR = process.env.FRONT_DIR
    ? path.resolve(process.env.FRONT_DIR)
    : path.resolve(__dirname, '..', 'monexStore');

if (fs.existsSync(path.join(FRONT_DIR, 'index.html'))) {
    // só as pastas públicas do site (package.json, docs e README não são servidos)
    for (const dir of ['assets', 'css', 'js', 'components', 'screens', 'services', 'utils']) {
        app.use(`/${dir}`, express.static(path.join(FRONT_DIR, dir)));
    }
    for (const file of ['manifest.webmanifest', 'sw.js']) {
        app.get(`/${file}`, (req, res) => {
            res.setHeader('Cache-Control', 'no-cache');
            res.sendFile(file, { root: FRONT_DIR });
        });
    }
    const index = (req, res) => res.sendFile('index.html', { root: FRONT_DIR });
    app.get('/', index);
    app.get('/index.html', index);
} else {
    console.warn(`Front-end não encontrado em ${FRONT_DIR} (defina FRONT_DIR no .env).`);
}

// ---------- erros ----------
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const msg = err.code === 'LIMIT_FILE_SIZE'
            ? `O arquivo é grande demais (o APK pode ter no máximo ${MAX_APK_MB} MB).`
            : `Erro no upload: ${err.message}`;
        return res.status(400).json({ erro: msg });
    }

    if (err.expose) {
        return res.status(err.status || 400).json({ erro: err.message, ...(err.campos ? { campos: err.campos } : {}) });
    }
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ erro: 'Requisição inválida.' });
    }

    console.error(err);
    res.status(500).json({ erro: 'Erro interno do servidor' });
});

export default app;