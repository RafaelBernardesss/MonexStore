# Monex — loja de aplicativos Android e sites para iPhone

Projeto único: **front-end** (`monexStore/`, HTML/CSS/JS puro) + **API** (`API-MONESTORE/`, Express + Prisma + SQLite).
O servidor da API entrega o site e a API juntos, então tudo roda em **um só endereço** (sem CORS, cookies simples).

## Primeira vez

```bash
cd API-MONESTORE
npm install
npx prisma migrate dev --name init     # cria o banco SQLite em prisma/dev.db
```

Abra o `.env` e troque `ADMIN_EMAIL` e `ADMIN_SENHA` (login do painel).

## Rodar

```bash
cd API-MONESTORE
npm start            # ou: npm run dev (reinicia ao salvar)
```

- Loja: http://localhost:3000
- Painel: http://localhost:3000/#/admin (entre com o e-mail e a senha do `.env`)
- API: http://localhost:3000/api

## O que está ligado

| Front-end | API |
|---|---|
| Catálogo (início, aplicativos, sites, detalhes) | `GET /api/applications` e `GET /api/websites` (só itens **publicados** para visitantes) |
| Login do painel | `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` (cookie HttpOnly + CSRF) |
| Cadastrar / editar aplicativo e site (com imagens) | `POST` / `PUT /api/applications`, `/api/websites` (multipart) |
| Publicar / despublicar | `PATCH /api/applications/:id` · `PATCH /api/websites/:id` `{ status }` |
| Excluir | `DELETE /api/applications/:id` · `DELETE /api/websites/:id` |
| Botão **Adicionar à tela inicial** (página do site) | `GET /api/websites/:id/webclip` (perfil `.mobileconfig` para iPhone) |

Escrita exige login de administrador **e** o token CSRF (o front envia sozinho). Imagens ficam em `API-MONESTORE/src/Uploads`.

## Botão "Adicionar à tela inicial" (iPhone)

Na página de cada site aparece, ao lado de **Acessar site**, o botão **Adicionar à tela inicial**.
No Safari do iPhone ele baixa um perfil; o usuário vai em *Ajustes → Perfil baixado → Instalar* e o site
aparece na tela inicial como um aplicativo (tela cheia, com o ícone cadastrado). O iPhone mostra "Não assinado": é normal.
O ícone do site precisa ser PNG (o painel já converte para PNG ao enviar).

## Colocar no ar

- Use **HTTPS** e defina `NODE_ENV=production` no `.env` (cookies passam a ser Secure).
- Atrás de Nginx/Cloudflare, defina `TRUST_PROXY=1`.
- Faça backup de `API-MONESTORE/prisma/dev.db` e de `API-MONESTORE/src/Uploads/`.
- Leia `monexStore/docs/SEGURANCA-BACKEND.md` (diz o que já está feito e o que falta).

## APK sem avisos

O link do APK é cadastrado no painel (campo "Link para download do APK"). Para reduzir os avisos do Android,
assine com keystore de release e registre o app no Android Developer Console (obrigatório no Brasil desde 30/09/2026).
