# Monex — loja de aplicativos Android e sites para iPhone

Projeto único: **front-end** (`monexStore/`, HTML/CSS/JS puro) + **API** (Express + Prisma + SQLite, arquivos na raiz:
`server.js`, `src/`, `prisma/`). O servidor entrega o site e a API juntos, então tudo roda em **um só endereço**
(sem CORS, cookies simples).

## Rodar no seu computador

```bash
npm install
cp .env.example .env     # abra o .env e troque ADMIN_EMAIL e ADMIN_SENHA
npm start                # ou: npm run dev (reinicia ao salvar)
```

O banco SQLite (`prisma/dev.db`) é criado sozinho na primeira execução.

- Loja: http://localhost:3000
- Painel: http://localhost:3000/#/admin (e-mail e senha do `.env`)
- API: http://localhost:3000/api

> O `.env` que vai neste pacote é o de **produção** (`NODE_ENV=production` = cookies Secure, só funcionam em HTTPS).
> Para testar no computador, use o `.env.example` como mostrado acima.

## Publicar na Hostinger (Node.js Web App)

1. hPanel → **Websites → Add Website → Node.js Web App → Upload your website files** e envie o `.zip` deste projeto
   (o `package.json` precisa estar na raiz do zip).
2. Configurações de build: **Framework** Express.js (ou Other) · **Node** 22.x · **Root directory** `./` ·
   **Package manager** npm · **Entry file** `server.js` · Build command: deixe vazio (o `postinstall` já gera o Prisma).
3. **Deploy**. Abra o endereço do site e entre em `/#/admin`.

Variáveis: o `.env` do pacote já traz tudo. Se preferir, cadastre as mesmas variáveis no painel da Hostinger
(**Environment variables**) e apague o `.env` — o que está no painel tem prioridade.

## Depois de publicar

- Troque `ADMIN_EMAIL`/`ADMIN_SENHA` por valores só seus.
- Faça backup de `prisma/dev.db` (banco) e de `src/Uploads/` (imagens) **antes de cada novo deploy** e envie esses
  arquivos de volta se o deploy os apagar. Para guardar as imagens fora da pasta do app, defina `UPLOADS_DIR`.
- A sessão do painel fica na memória: se o servidor reiniciar (a Hostinger pausa o app sem tráfego), é preciso entrar de novo.
- Leia `monexStore/docs/SEGURANCA-BACKEND.md` (o que já está feito e o que falta). Rotas da API em `docs/API.md`.

## O que está ligado

| Front-end | API |
|---|---|
| Catálogo (início, aplicativos, sites, detalhes) | `GET /api/applications` e `GET /api/websites` (só itens **publicados** para visitantes) |
| Login do painel | `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` (cookie HttpOnly + CSRF) |
| Cadastrar / editar aplicativo e site (com imagens) | `POST` / `PUT /api/applications`, `/api/websites` (multipart) |
| Publicar / despublicar | `PATCH /api/applications/:id` · `PATCH /api/websites/:id` `{ status }` |
| Excluir | `DELETE /api/applications/:id` · `DELETE /api/websites/:id` |
| Botão **Adicionar à tela inicial** (página do site) | `GET /api/websites/:id/webclip` (perfil `.mobileconfig` para iPhone) |

Escrita exige login de administrador **e** o token CSRF (o front envia sozinho). Imagens ficam em `src/Uploads`.

## Botão "Adicionar à tela inicial" (iPhone)

Na página de cada site aparece, ao lado de **Acessar site**, o botão **Adicionar à tela inicial**.
No Safari do iPhone ele baixa um perfil; o usuário vai em *Ajustes → Perfil baixado → Instalar* e o site
aparece na tela inicial como um aplicativo (tela cheia, com o ícone cadastrado). O iPhone mostra "Não assinado": é normal.
O ícone do site precisa ser PNG (o painel já converte para PNG ao enviar).

## APK sem avisos

O link do APK é cadastrado no painel (campo "Link para download do APK"). Para reduzir os avisos do Android,
assine com keystore de release e registre o app no Android Developer Console (obrigatório no Brasil desde 30/09/2026).
