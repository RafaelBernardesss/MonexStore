/* ============================================================================
 * storageService.js — estado visual do modo administrador.
 *
 * Os dados (aplicativos e sites) vêm do back-end (veja services/apiClient.js).
 * Aqui fica apenas um sinalizador de INTERFACE (mostra/oculta o botão "Admin").
 * Quem autoriza de verdade é o servidor, pelo cookie de sessão HttpOnly.
 * ========================================================================== */

const PREFIX = 'monex:';

export const isAdminMode = () => {
  try { return sessionStorage.getItem(PREFIX + 'admin') === '1'; } catch { return false; }
};
export const setAdminMode = (on) => {
  try {
    if (on) sessionStorage.setItem(PREFIX + 'admin', '1');
    else sessionStorage.removeItem(PREFIX + 'admin');
  } catch { /* ignore */ }
};
