import crypto from 'crypto';

// Sessões do painel ficam na memória do servidor (um único administrador).
// Reiniciar o servidor encerra as sessões. Para vários servidores, troque por Redis/banco.
export const COOKIE_SID = 'monex_sid';
export const COOKIE_CSRF = 'csrf_token';
export const SESSION_MAX_MS = 8 * 60 * 60 * 1000;   // 8 h no total
const IDLE_MAX_MS = 2 * 60 * 60 * 1000;             // 2 h sem uso

const sessions = new Map();

export function createSession(email) {
    const id = crypto.randomBytes(32).toString('hex');
    const csrf = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    sessions.set(id, { email, csrf, createdAt: now, lastSeen: now });
    return { id, csrf };
}

export function getSession(id) {
    if (!id) return null;
    const s = sessions.get(id);
    if (!s) return null;
    const now = Date.now();
    if (now - s.createdAt > SESSION_MAX_MS || now - s.lastSeen > IDLE_MAX_MS) {
        sessions.delete(id);
        return null;
    }
    s.lastSeen = now;
    return s;
}

export function destroySession(id) {
    sessions.delete(id);
}

setInterval(() => {
    for (const id of [...sessions.keys()]) getSession(id);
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
