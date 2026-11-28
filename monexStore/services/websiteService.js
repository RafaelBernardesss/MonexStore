/* ============================================================================
 * websiteService.js — sites otimizados para iPhone (web instalável / PWA), conectado ao back-end.
 *
 *   listWebsites({status})   -> GET    /api/websites?status=published
 *   getWebsite(id)          -> GET    /api/websites/:id        (null se não existir)
 *   createWebsite(data)     -> POST   /api/websites            (multipart: imagens + campos)
 *   updateWebsite(id, data) -> PUT    /api/websites/:id        (multipart)
 *   deleteWebsite(id)       -> DELETE /api/websites/:id
 *   setWebsiteStatus(id, s) -> PATCH  /api/websites/:id        { status }
 *
 * Escrita exige sessão de administrador (cookie) + token CSRF — feito pelo apiClient.
 * Visitantes só recebem itens com status "published".
 * ========================================================================== */

import { apiFetch, toFormData } from './apiClient.js';

const BASE = '/api/websites';

export async function listWebsites({ status } = {}) {
  return apiFetch(status ? `${BASE}?status=${encodeURIComponent(status)}` : BASE);
}

export async function getWebsite(id) {
  try {
    return await apiFetch(`${BASE}/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function createWebsite(data) {
  return apiFetch(BASE, { method: 'POST', body: toFormData(data) });
}

export async function updateWebsite(id, data) {
  return apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'PUT', body: toFormData(data) });
}

export async function deleteWebsite(id) {
  await apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return true;
}

export async function setWebsiteStatus(id, status) {
  return apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
}
