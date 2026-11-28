import prisma from './prisma.js';

// Cria as tabelas do SQLite na primeira execução (não precisa de terminal nem de "prisma migrate").
// É idempotente: se as tabelas já existem, não mexe em nada.
// ATENÇÃO: se você alterar prisma/schema.prisma, atualize também estes comandos.
const TABELAS = [
    `CREATE TABLE IF NOT EXISTS "Application" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "version" TEXT NOT NULL,
        "size" TEXT NOT NULL,
        "icon" TEXT NOT NULL DEFAULT '',
        "screenshots" TEXT NOT NULL DEFAULT '[]',
        "apkUrl" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'published',
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS "Website" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "name" TEXT NOT NULL,
        "description" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "cover" TEXT NOT NULL DEFAULT '',
        "icon" TEXT NOT NULL DEFAULT '',
        "url" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'published',
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME NOT NULL
    )`,
];

async function ensureSchema() {
    for (const sql of TABELAS) {
        await prisma.$executeRawUnsafe(sql);
    }
}

// Roda uma única vez (as próximas chamadas reaproveitam o resultado).
let pronto;
export function iniciarBanco() {
    pronto ??= ensureSchema().catch((err) => {
        console.error('Não foi possível preparar o banco de dados:', err);
        throw err;
    });
    return pronto;
}

// Middleware: a API só atende depois que as tabelas existirem.
export function aguardarBanco(req, res, next) {
    iniciarBanco().then(() => next(), next);
}
