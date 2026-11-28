import './src/lib/env.js';
import fs from 'fs';
import app from './src/app.js';
import { UPLOADS_DIR } from './src/lib/images.js';
import { iniciarBanco } from './src/lib/initDb.js';

const port = process.env.PORT || 3000;

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_SENHA) {
    console.error('Defina ADMIN_EMAIL e ADMIN_SENHA no arquivo .env (ou nas variáveis de ambiente)');
    process.exit(1);
}

// pasta das imagens enviadas
try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
} catch (err) {
    console.error('Não foi possível criar a pasta de uploads:', err);
}

// tabelas do banco (criadas só se ainda não existirem); erros já são registrados no log
iniciarBanco().catch(() => {});

app.listen(port, () => {
    console.log(`Servidor rodando na porta ${port}`);
    console.log(`Loja:  http://localhost:${port}`);
    console.log(`API:   http://localhost:${port}/api`);
});
