import crypto from 'crypto';
import {
    COOKIE_CSRF, COOKIE_SID, SESSION_MAX_MS,
    createSession, destroySession, safeEqual,
} from '../lib/sessions.js';

// Limite de tentativas por IP: 5 erros a cada 15 min.
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map(); // ip -> { count, resetAt }

function blocked(ip) {
    const f = fails.get(ip);
    if (!f) return false;
    if (Date.now() > f.resetAt) { fails.delete(ip); return false; }
    return f.count >= MAX_FAILS;
}

function registerFail(ip) {
    const f = fails.get(ip);
    if (!f || Date.now() > f.resetAt) fails.set(ip, { count: 1, resetAt: Date.now() + WINDOW_MS });
    else f.count += 1;
}

// "Secure" só quando a requisição realmente chegou por HTTPS (req.secure).
// Antes dependia de NODE_ENV=production: acessando por http://, o navegador
// descartava o cookie e o painel voltava para a tela de login.
// Atrás de proxy (Hostinger, Nginx, Cloudflare) defina TRUST_PROXY=1 no .env
// para que req.secure reflita o HTTPS do proxy.
const cookieBase = (req) => ({
    sameSite: 'strict',
    secure: req.secure,
    path: '/',
    maxAge: SESSION_MAX_MS,
});

// POST /api/auth/login  { email, password }
export function login(req, res) {
    const ip = req.ip;
    if (blocked(ip)) {
        return res.status(429).json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' });
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const adminEmail = String(process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
    const adminPass = String(process.env.ADMIN_SENHA ?? '');

    // compara os dois sempre (sem curto-circuito) para não revelar qual errou
    const okEmail = safeEqual(email, adminEmail);
    const okPass = safeEqual(password, adminPass);

    if (!adminEmail || !adminPass || !okEmail || !okPass) {
        registerFail(ip);
        return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    fails.delete(ip);
    if (req.sessionId) destroySession(req.sessionId); // renova o identificador

    const { id, csrf } = createSession(adminEmail);
    res.cookie(COOKIE_SID, id, { ...cookieBase(req), httpOnly: true });
    res.cookie(COOKIE_CSRF, csrf, { ...cookieBase(req), httpOnly: false }); // o front lê e manda em X-CSRF-Token
    res.json({ user: { email: adminEmail } });
}

// GET /api/auth/me
export function me(req, res) {
    if (!req.session) return res.status(401).json({ erro: 'Sem sessão' });
    res.json({ user: { email: req.session.email } });
}

// POST /api/auth/logout
export function logout(req, res) {
    if (req.sessionId) destroySession(req.sessionId);
    res.clearCookie(COOKIE_SID, { path: '/' });
    res.clearCookie(COOKIE_CSRF, { path: '/' });
    res.status(204).send();
}