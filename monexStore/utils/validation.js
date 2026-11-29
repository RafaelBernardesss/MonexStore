/* Monex — validações de formulário (front-end).
 * BACK-END: repita estas regras no servidor; a validação do navegador nunca é suficiente. */

export const STATUSES = ['published', 'draft'];
export const MAX_IMAGE_MB = 10;
export const MAX_SCREENSHOTS = 8;

export function isHttpUrl(value) {
  try {
    const u = new URL(String(value).trim());
    return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.');
  } catch { return false; }
}

function base(data, errors) {
  const name = (data.name || '').trim();
  if (name.length < 2) errors.name = 'Informe um nome com pelo menos 2 caracteres.';
  else if (name.length > 50) errors.name = 'O nome pode ter no máximo 50 caracteres.';

  const desc = (data.description || '').trim();
  if (desc.length < 10) errors.description = 'Descreva com pelo menos 10 caracteres.';
  else if (desc.length > 1500) errors.description = 'A descrição pode ter no máximo 1500 caracteres.';

  if (!data.category) errors.category = 'Escolha uma categoria.';
  if (!STATUSES.includes(data.status)) errors.status = 'Escolha o status.';
}

export function validateApplication(data) {
  const errors = {};
  base(data, errors);
  if (!/^\d+(\.\d+){0,3}([-+][\w.]+)?$/.test((data.version || '').trim())) {
    errors.version = 'Use o formato 1.0 ou 1.2.3.';
  }
  // tamanho e arquivo APK: o tamanho é calculado pelo servidor; o APK é conferido em validateApkFile
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateWebsite(data) {
  const errors = {};
  base(data, errors);
  if (!isHttpUrl(data.url)) errors.url = 'Informe o link completo do site (https://...).';
  else if (!/^https:\/\//i.test(data.url.trim())) errors.url = 'Use https:// — o Safari do iPhone exige conexão segura.';
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Arquivo APK. `required`: obrigatório (novo cadastro ou app que ainda não tem APK).
 *  O servidor confere o conteúdo e o limite de tamanho de verdade. */
export function validateApkFile(files, { required = false } = {}) {
  if (!files.length) return required ? 'Envie o arquivo APK do aplicativo.' : '';
  if (files.length > 1) return 'Envie apenas um arquivo APK.';
  if (!/\.apk$/i.test(files[0].name)) return `"${files[0].name}" não é um arquivo .apk.`;
  return '';
}

/** Retorna mensagem de erro ou '' se os arquivos forem válidos. */
export function validateImageFiles(files, { max = 1 } = {}) {
  if (files.length > max) return `Envie no máximo ${max} imagem${max > 1 ? 's' : ''}.`;
  for (const f of files) {
    if (!f.type.startsWith('image/')) return `"${f.name}" não é uma imagem.`;
    if (f.size > MAX_IMAGE_MB * 1024 * 1024) return `"${f.name}" passa de ${MAX_IMAGE_MB} MB.`;
  }
  return '';
}