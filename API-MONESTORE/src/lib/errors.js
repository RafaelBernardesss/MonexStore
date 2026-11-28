// Erro "esperado": a mensagem pode ser mostrada ao usuário.
export function httpError(status, message, campos) {
    const e = new Error(message);
    e.status = status;
    e.expose = true;
    if (campos) e.campos = campos;
    return e;
}
