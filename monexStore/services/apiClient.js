/* ============================================================================
 * apiClient.js — cliente HTTP do back-end.
 *   - envia o cookie de sessão (credentials: 'include');
 *   - envia o token CSRF (cookie "csrf_token") no cabeçalho X-CSRF-Token em operações de escrita;
 *   - corpo FormData (uploads) é enviado como multipart; qualquer outro corpo vira JSON;
 *   - 401 (sessão expirada) limpa a interface e volta ao login.
 *
 * Exemplo:  const apps = await apiFetch('/api/applications?status=published');
 *           await apiFetch('/api/applications', { method: 'POST', body: toFormData(data) });
 * ========================================================================== */

import { AUTH_CONFIG } from './authService.js';
import { setAdminMode } from './storageService.js';

function csrfToken() {
  const m = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export async function apiFetch(path, { method = 'GET', body, headers = {} } = {}) {
  const isWrite = method !== 'GET' && method !== 'HEAD';
  const isForm = body instanceof FormData;

  // leitura (GET): nunca usa cache do navegador/CDN. O parâmetro _t muda a cada chamada,
  // então uma resposta antiga (ex.: lista vazia) guardada pela hospedagem não é reaproveitada.
  const url = isWrite ? path : `${path}${path.includes('?') ? '&' : '?'}_t=${Date.now()}`;

  const res = await fetch(`${AUTH_CONFIG.API_BASE}${url}`, {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      // FormData: o navegador define o Content-Type (com o boundary) sozinho
      ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(isWrite ? { 'X-CSRF-Token': csrfToken() } : {}),
      ...headers
    },
    body: body === undefined ? undefined : (isForm ? body : JSON.stringify(body))
  });

  if (res.status === 401) {
    setAdminMode(false);
    if (location.hash.startsWith('#/admin')) location.reload(); // volta para a tela de login
    const e = new Error('Sessão expirada.');
    e.code = 'UNAUTHORIZED';
    throw e;
  }
  if (!res.ok) {
    // o servidor responde { erro: 'mensagem' }
    const data = await res.json().catch(() => ({}));
    const e = new Error(data.erro || `Erro ${res.status}`);
    e.code = res.status === 403 ? 'FORBIDDEN' : 'HTTP_ERROR';
    e.status = res.status;
    throw e;
  }
  return res.status === 204 ? null : res.json();
}

/* ---------- Envio de formulários com imagens ---------- */

function dataURLToBlob(url) {
  const [head, b64] = url.split(',');
  const mime = /^data:([^;]+)/.exec(head)[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function filePart(fd, key, value) {
  if (typeof value === 'string' && value.startsWith('data:image/')) {
    const blob = dataURLToBlob(value);
    fd.append(key, blob, `${key}.${blob.type.split('/')[1].replace('jpeg', 'jpg')}`);
  } else {
    fd.append(key, value);
  }
}

/** Converte o objeto do formulário em multipart. Imagens (dataURL) viram arquivos;
 *  valores vazios são ignorados (o servidor mantém o que já existe). */
export function toFormData(data) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => filePart(fd, key, v));
    else filePart(fd, key, value);
  }
  return fd;
}