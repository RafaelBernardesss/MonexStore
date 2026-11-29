import crypto from 'crypto';

export const COOKIE_SID = 'monex_sid';
export const COOKIE_CSRF = 'csrf_token';
export const SESSION_MAX_MS = 8 * 60 * 60 * 1000; // 8 h no total

function secret() {
    return process.env.SESSION_SECRET
        || `monex|${process.env.ADMIN_EMAIL ?? ''}|${process.env.ADMIN_SENHA ?? ''}`;
}

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url');

// Token CSRF derivado do próprio token da sessão (não precisa ser guardado).
const csrfFor = (token) => crypto.createHmac('sha256', secret()).update(`csrf.${token}`).digest('hex').slice(0, 48);

// Sessões encerradas no logout (melhor esforço; some ao reiniciar, mas o token expira em 8 h).
const revoked = new Map(); // token -> expira em (ms)

export function createSession(email) {
    const payload = b64(JSON.stringify({ e: email, iat: Date.now(), n: crypto.randomBytes(8).toString('hex') }));
    const token = `${payload}.${sign(payload)}`;
    return { id: token, csrf: csrfFor(token) };
}

export function getSession(token) {
    if (!token || typeof token !== 'string') return null;
    const [payload, sig, extra] = token.split('.');
    if (!payload || !sig || extra !== undefined) return null;

    const expected = sign(payload);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    let data;
    try { data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')); } catch { return null; }
    if (!data || typeof data.iat !== 'number' || Date.now() - data.iat > SESSION_MAX_MS) return null;
    if (revoked.has(token)) return null;

    return { email: data.e, csrf: csrfFor(token), createdAt: data.iat };
}

export function destroySession(token) {
    if (token) revoked.set(token, Date.now() + SESSION_MAX_MS);
}

setInterval(() => {
    const now = Date.now();
    for (const [t, exp] of revoked) if (exp < now) revoked.delete(t);
}, 10 * 60 * 1000).unref();

export function parseCookies(header = '') {
    const out = {};
    for (const part of header.split(';')) {
        const i = part.indexOf('=');
        if (i < 0) continue;
        const k = part.slice(0, i).trim();
        const v = part.slice(i + 1).trim();
        try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
    }
    return out;
}

export function safeEqual(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest();
    const hb = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}