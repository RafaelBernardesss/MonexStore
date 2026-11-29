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

  const data = await res.json().catch(() => ({}));

  // Confirma que o navegador guardou o cookie de sessão. Se não guardou (ex.: cookie
  // Secure em site http://), avisa em vez de voltar ao login sem explicação.
  // checkSession() também liga o modo admin da interface (o servidor é quem autoriza de verdade).
  if (!(await checkSession())) {
    throw authError(
      'SESSION_NOT_STORED',
      'Login aceito, mas a sessão não foi confirmada. Verifique se os cookies estão bloqueados, acesse por HTTPS e tente de novo.'
    );
  }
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