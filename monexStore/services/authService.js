/* ============================================================================
 * authService.js — login do painel administrativo (conectado ao back-end).
 *
 *   POST /api/auth/login   { email, password } -> 200 { user } + cookie de sessão
 *                          (HttpOnly; SameSite=Strict). 401 se inválido, 429 se excesso.
 *   GET  /api/auth/me      -> 200 { user } se a sessão for válida, 401 caso contrário.
 *   POST /api/auth/logout  -> 204 e encerra a sessão no servidor.
 *
 * O navegador nunca guarda token nem senha: a sessão fica num cookie HttpOnly.
 * O servidor da Monex entrega o site e a API juntos, então API_BASE fica vazio
 * (mesma origem). Só preencha se a API ficar em outro domínio (e inclua esse
 * domínio em connect-src no index.html e CORS_ORIGIN no .env da API).
 * ========================================================================== */

import { setAdminMode } from './storageService.js';

export const AUTH_CONFIG = {
  API_BASE: '' // '' = mesmo servidor
};

function authError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

/** Entra no painel. Lança erro com code: INVALID_CREDENTIALS | RATE_LIMITED | NETWORK. */
export async function login(email, password) {
  const mail = String(email || '').trim().toLowerCase();

  let res;
  try {
    res = await fetch(`${AUTH_CONFIG.API_BASE}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: mail, password })
    });
  } catch {
    throw authError('NETWORK', 'Sem conexão com o servidor. Tente novamente.');
  }
  if (res.status === 429) throw authError('RATE_LIMITED', 'Muitas tentativas. Aguarde alguns minutos.');
  // Mensagem genérica de propósito: não revela se o e-mail existe.
  if (!res.ok) throw authError('INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');

  setAdminMode(true); // só controla a interface; o servidor é quem autoriza de verdade
  const data = await res.json().catch(() => ({}));
  return data.user || { email: mail };
}

/** Confirma se existe sessão válida. Usado ao abrir #/admin. */
export async function checkSession() {
  try {
    const res = await fetch(`${AUTH_CONFIG.API_BASE}/api/auth/me`, { credentials: 'include' });
    setAdminMode(res.ok);
    return res.ok;
  } catch {
    setAdminMode(false);
    return false;
  }
}

export async function logout() {
  try {
    await fetch(`${AUTH_CONFIG.API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
  } catch { /* mesmo sem rede, limpamos a interface */ }
  setAdminMode(false);
}
