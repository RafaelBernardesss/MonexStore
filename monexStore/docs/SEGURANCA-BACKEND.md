# Segurança do painel Monex — o que o back-end precisa implementar

**Regra principal:** o front-end nunca protege nada sozinho. Todo código JavaScript do navegador pode ser
lido e alterado por quem visita o site. A proteção do painel só existe se o **servidor** conferir quem está
pedindo em **toda** operação de escrita. A tela de login do front-end é só a porta de entrada visual.

## Status da implementação (API-MONESTORE)

**Já feito:** login por cookie de sessão HttpOnly + SameSite=Strict (Secure em produção) · token CSRF em toda escrita ·
escrita só para administrador (`401`/`403`) · visitantes só recebem `published` · limite de 5 tentativas de login por IP
em 15 min (`429`) · mensagem de erro genérica no login · expiração de 8 h e 2 h sem uso · validação repetida no servidor ·
links só `http(s)` (sites só `https`) · uploads com tipo conferido pelo conteúdo, nome aleatório e limite de 5 MB ·
cabeçalhos `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'` e HSTS em produção ·
só as pastas públicas do front são servidas · consultas via Prisma (parametrizadas).

**Ainda não feito (decisão sua):** senha do admin está no `.env` em texto (não há hash/Argon2 nem 2FA) ·
sessões ficam na memória (reiniciar o servidor desloga) · limite de tentativas também em memória ·
log de auditoria · backups automáticos · antivírus/hash de APK (o APK é só um link) ·
proteção extra do painel (Cloudflare Access/VPN) · HTTPS (configure no servidor/proxy).

## 1. Autenticação

- `POST /api/auth/login` `{ email, password }` → `200` com cookie de sessão; `401` se inválido; `429` se excesso de tentativas.
- `GET /api/auth/me` → `200` se a sessão for válida, `401` se não. O front chama isso ao abrir `#/admin`.
- `POST /api/auth/logout` → invalida a sessão **no servidor**.
- Senhas guardadas com **Argon2id** (ou bcrypt com custo alto). Nunca em texto puro, nunca com hash simples (MD5/SHA).
- Resposta de erro **genérica** ("e-mail ou senha incorretos"), sem dizer qual dos dois errou.
- **Limite de tentativas** por IP e por conta (ex.: 5 em 15 min, depois bloqueio temporário). O bloqueio de 30 s que existe na tela é só conforto de uso.
- Recomendado: **autenticação em dois fatores (2FA)** para o administrador.
- Criar o primeiro administrador por script/variável de ambiente no servidor — nunca por cadastro aberto.

## 2. Sessão

- Cookie **HttpOnly; Secure; SameSite=Strict** (o JavaScript não consegue ler → um XSS não rouba a sessão).
- **Não** guardar token/JWT em `localStorage` ou `sessionStorage`.
- Expiração curta (ex.: 8 h) + expiração por inatividade; renovar o identificador após o login.
- **Proteção CSRF** em POST/PUT/PATCH/DELETE: token enviado no cabeçalho `X-CSRF-Token` (o `services/apiClient.js` já envia lendo o cookie `csrf_token`) ou checagem rigorosa de `Origin`.

## 3. Autorização (o ponto mais importante)

- **Todos** os endpoints de escrita exigem sessão válida **e** papel de administrador:
  `POST/PUT/PATCH/DELETE /api/applications`, `/api/websites` e qualquer upload.
- Os endpoints de leitura públicos devolvem **somente `status=published`**. Rascunhos só para administrador.
- Não confie em nada vindo do navegador (o botão "Admin" e `sessionStorage` são só interface).

## 4. Validação e dados

- Repita no servidor as regras de `utils/validation.js` (tamanhos, formatos, URLs).
- Links (`apkUrl`, `url`): aceitar só `https://`; bloquear `javascript:`, `data:` e endereços internos (proteção SSRF se o servidor buscar a URL).
- Consultas ao banco **parametrizadas** (nunca montar SQL concatenando texto).
- Texto: o front já escapa tudo antes de exibir; mantenha esse cuidado em qualquer outro cliente.

## 5. Uploads de imagem e APK

- Imagens: conferir o **tipo real** do arquivo (não só a extensão), limitar tamanho, reprocessar/redimensionar no servidor e **renomear** com ID aleatório.
- Guardar fora da pasta executável; servir com `Content-Type` correto e `X-Content-Type-Options: nosniff`.
- APK: se a Monex hospedar os arquivos, rodar **antivírus** (ex.: ClamAV), guardar o **hash SHA-256** e exibi-lo na página do app para o usuário conferir. Se só linkar, aceitar apenas domínios confiáveis.
- Impedir upload por quem não for administrador.

## 6. Cabeçalhos HTTP (configurar no servidor/CDN)

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://api.seudominio.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- Tudo em **HTTPS**, redirecionando HTTP → HTTPS.
- **CORS** liberado apenas para o domínio do site (nada de `*` com credenciais).
- O `index.html` já traz uma CSP por `<meta>`; `frame-ancestors` só funciona por cabeçalho HTTP.

## 7. Camadas extras (recomendadas)

- Colocar o painel em **subdomínio ou caminho próprio** (ex.: `admin.seudominio.com`) protegido também por
  **Cloudflare Access / VPN / lista de IPs**. Como o painel atual usa a rota `#/admin` (a parte depois do `#`
  nunca chega ao servidor), esse bloqueio só é possível se o painel for movido para um arquivo/caminho próprio
  — o front-end pode ser separado quando o back-end estiver pronto.
- **Log de auditoria**: quem criou/editou/excluiu o quê e quando; alerta para logins falhos em sequência.
- **Backups** automáticos do banco e dos arquivos enviados.
- Dependências atualizadas e segredos (chaves, senhas do banco) apenas em variáveis de ambiente.

## 8. Como o front-end está ligado ao servidor

O servidor entrega o site e a API juntos (mesma origem). `AUTH_CONFIG.API_BASE` fica vazio, os services usam
`apiFetch()` e a CSP do `index.html` (`connect-src 'self'`) já cobre a API. Se separar em outro domínio, inclua-o em
`connect-src` e em `CORS_ORIGIN`.

Teste: sem login, qualquer `POST/PUT/PATCH/DELETE` retorna `401`; com sessão mas sem o cabeçalho `X-CSRF-Token`, `403`.
