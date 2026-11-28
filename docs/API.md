# API Monex

Express 5 + Prisma (SQLite). Também entrega o front-end da pasta `monexStore`.
Veja o `README.md` da raiz para instalar e rodar.

## Rotas

Públicas (visitantes só recebem itens `published`):

- `GET /api/applications` · `GET /api/applications/:id`
- `GET /api/websites` · `GET /api/websites/:id`
- `GET /api/websites/:id/webclip` — perfil `.mobileconfig` (Adicionar à tela inicial, iPhone)

Sessão do administrador:

- `POST /api/auth/login` `{ email, password }` · `GET /api/auth/me` · `POST /api/auth/logout`

Administrador (cookie de sessão + cabeçalho `X-CSRF-Token`, que é o valor do cookie `csrf_token`):

- `POST /api/applications` · `PUT /api/applications/:id` · `PATCH /api/applications/:id` `{ status }` · `DELETE /api/applications/:id`
- `POST /api/websites` · `PUT /api/websites/:id` · `PATCH /api/websites/:id` `{ status }` · `DELETE /api/websites/:id`
- Admin também recebe rascunhos nas listagens (`?status=draft|published` filtra).

POST e PUT são `multipart/form-data`:

- Aplicativo: `name, description, category, version, size, apkUrl, status` + arquivos `icon`, `screenshots` (até 8)
- Site: `name, description, category, url (https), status` + arquivos `icon`, `cover`

Imagens: PNG/JPG/WEBP, até 5 MB cada; o tipo é conferido pelo conteúdo do arquivo.

## .env

`PORT`, `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_SENHA`; opcionais: `NODE_ENV=production`, `TRUST_PROXY=1`, `CORS_ORIGIN`, `FRONT_DIR`, `UPLOADS_DIR`.
