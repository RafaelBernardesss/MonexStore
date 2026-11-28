import 'dotenv/config';
import app from './src/app.js';

const port = process.env.PORT || 3000;

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_SENHA) {
    console.error('Defina ADMIN_EMAIL e ADMIN_SENHA no arquivo .env');
    process.exit(1);
}

app.listen(port ,() => {
    console.log(`Servidor rodando na porta ${port}`)
    console.log(`Loja:  http://localhost:${port}`)
    console.log(`API:   http://localhost:${port}/api`)
});
