import { COOKIE_SID, getSession, parseCookies, safeEqual } from '../lib/sessions.js';

// Lê o cookie de sessão (se houver) e deixa em req.session.
export function loadSession(req, res, next) {
    const cookies = parseCookies(req.headers.cookie);
    req.sessionId = cookies[COOKIE_SID];
    req.session = getSession(req.sessionId);
    next();
}

// Exige administrador logado. Em POST/PUT/PATCH/DELETE exige também o token CSRF.
export function requireAdmin(req, res, next) {
    if (!req.session) {
        return res.status(401).json({ erro: 'Sessão inválida ou expirada' });
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const token = req.get('x-csrf-token');
        if (!token || !safeEqual(token, req.session.csrf)) {
            return res.status(403).json({ erro: 'Token CSRF inválido' });
        }
    }

    next();
}
