// Carrega o .env que fica na raiz do projeto, não importa de onde o servidor foi iniciado.
// Variáveis já definidas no ambiente (ex.: painel da Hostinger) têm prioridade sobre o .env.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(raiz, '.env') });
