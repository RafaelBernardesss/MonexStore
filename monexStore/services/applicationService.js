/* ============================================================================
 * applicationService.js — aplicativos ANDROID, conectado ao back-end.
 *
 *   listApplications({status})   -> GET    /api/applications?status=published
 *   getApplication(id)          -> GET    /api/applications/:id        (null se não existir)
 *   createApplication(data)     -> POST   /api/applications            (multipart: imagens + campos)
 *   updateApplication(id, data) -> PUT    /api/applications/:id        (multipart)
 *   deleteApplication(id)       -> DELETE /api/applications/:id
 *   setApplicationStatus(id, s) -> PATCH  /api/applications/:id        { status }
 *
 * Escrita exige sessão de administrador (cookie) + token CSRF — feito pelo apiClient.
 * Visitantes só recebem itens com status "published".
 * ========================================================================== */

import { apiFetch, toFormData } from './apiClient.js';

const BASE = '/api/applications';

export async function listApplications({ status } = {}) {
  return apiFetch(status ? `${BASE}?status=${encodeURIComponent(status)}` : BASE);
}

export async function getApplication(id) {
  try {
    return await apiFetch(`${BASE}/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function createApplication(data) {
  return apiFetch(BASE, { method: 'POST', body: toFormData(data) });
}

export async function updateApplication(id, data) {
  return apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'PUT', body: toFormData(data) });
}

export async function deleteApplication(id) {
  await apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  return true;
}

export async function setApplicationStatus(id, status) {
  return apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } });
}
