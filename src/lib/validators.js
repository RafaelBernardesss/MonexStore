// Mesmas regras de monexStore/utils/validation.js (o servidor nunca confia só no navegador).

export const STATUSES = ['published', 'draft'];

export function isHttpUrl(value) {
    try {
        const u = new URL(String(value).trim());
        return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.');
    } catch {
        return false;
    }
}

function base(data, errors) {
    const name = (data.name || '').trim();
    if (name.length < 2) errors.name = 'Informe um nome com pelo menos 2 caracteres.';
    else if (name.length > 50) errors.name = 'O nome pode ter no máximo 50 caracteres.';

    const desc = (data.description || '').trim();
    if (desc.length < 10) errors.description = 'Descreva com pelo menos 10 caracteres.';
    else if (desc.length > 1500) errors.description = 'A descrição pode ter no máximo 1500 caracteres.';

    const cat = (data.category || '').trim();
    if (!cat) errors.category = 'Escolha uma categoria.';
    else if (cat.length > 40) errors.category = 'Categoria muito longa.';

    if (!STATUSES.includes(data.status)) errors.status = 'Escolha o status.';
}

// ctx.hasApk: já existe um APK (enviado agora ou guardado antes).
export function validateApplication(data, ctx = {}) {
    const errors = {};
    base(data, errors);
    if (!/^\d+(\.\d+){0,3}([-+][\w.]+)?$/.test((data.version || '').trim())) {
        errors.version = 'Use o formato 1.0 ou 1.2.3.';
    }
    if (!/^\d+([.,]\d+)?\s?(KB|MB|GB)$/i.test((data.size || '').trim())) {
        errors.size = 'Use o formato 24 MB (KB, MB ou GB).';
    }
    if (!ctx.hasApk) errors.apk = 'Envie o arquivo APK do aplicativo.';
    return errors;
}

export function validateWebsite(data) {
    const errors = {};
    base(data, errors);
    if (!isHttpUrl(data.url)) errors.url = 'Informe o link completo do site (https://...).';
    else if (!/^https:\/\//i.test(String(data.url).trim())) {
        errors.url = 'Use https:// — o Safari do iPhone exige conexão segura.';
    }
    return errors;
}