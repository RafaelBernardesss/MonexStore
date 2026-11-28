# Monex — front-end

Loja digital com **aplicativos Android** e **sites para iPhone** (web instalável / PWA).
HTML5, CSS3 e JavaScript puro (módulos ES), sem frameworks. Conectado à API da pasta `../API-MONESTORE`.

## Como rodar

O front é entregue pelo servidor da API (mesma origem, sem CORS). Veja o `README.md` da pasta acima:

```bash
cd ../API-MONESTORE
npm install && npx prisma migrate dev --name init
npm start        # http://localhost:3000
```

Abrir o `index.html` direto do arquivo não funciona (as telas são carregadas com `fetch()`).

## Estrutura

```
monexStore/
├── index.html                 shell da página (CSP por <meta>)
├── manifest.webmanifest       PWA (nome, ícones, standalone)
├── sw.js                      service worker (rede primeiro; /api e /uploads nunca vão para o cache)
├── assets/{images,icons,logo}
├── css/        style.css · responsive.css · splash.css
├── js/         app.js (boot/splash/pesquisa) · navigation.js (rotas por hash)
│               catalog.js (catálogo, filtros, detalhes) · admin.js (painel)
├── components/ header · footer · app-card (modelos de cartão) · splash-screen
├── screens/    home · applications · websites · details · admin · login
├── services/   applicationService · websiteService · authService · apiClient · storageService
├── docs/       SEGURANCA-BACKEND.md
└── utils/      helpers.js · validation.js
```

Rotas (hash): `#/home` · `#/apps` · `#/sites` · `#/categories` · `#/details/app/ID` · `#/details/site/ID` · `#/admin`

## Trocar o símbolo (logo)

O símbolo atual é **provisório**. Substitua `assets/logo/monex-symbol.svg` pelo oficial
(mantendo o nome do arquivo) e gere novamente os ícones do PWA em `assets/icons/`:
`icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (símbolo dentro de ~60% da área)
e `apple-touch-icon.png` (180×180, fundo preto, sem transparência).

## Painel administrativo

Acesse `#/admin` e entre com o e-mail e a senha definidos no `.env` da API. A sessão fica em cookie HttpOnly
(o navegador não guarda senha nem token). Permite cadastrar, editar, publicar/despublicar e excluir aplicativos
Android e sites para iPhone. Imagens são reduzidas no navegador e enviadas como arquivos.

## Como o front fala com a API

Toda leitura e escrita de dados passa por `services/` → `apiClient.js` (`apiFetch`), que envia o cookie de sessão
e o token CSRF. Para colocar a API em outro domínio: defina `AUTH_CONFIG.API_BASE` em `services/authService.js`,
inclua o domínio em `connect-src` no `index.html` e defina `CORS_ORIGIN` no `.env` da API
(as imagens e o botão de Web Clip também passam a precisar do endereço completo).

**Modelos de dados**

```
Application { id, name, description, category, version, size,
              icon, screenshots[], apkUrl, status: 'published'|'draft', createdAt, updatedAt }
Website     { id, name, description, category,
              cover, icon, url, webClipUrl, status: 'published'|'draft', createdAt, updatedAt }
```

Categorias: lista fixa em `utils/helpers.js → CATEGORIES`.

## PWA e instalação

- iPhone: na página do site, botão **Adicionar à tela inicial** (perfil Web Clip) ou, manualmente,
  Safari → Compartilhar → **Adicionar à Tela de Início** (instruções na tela).
- Android/desktop (Chrome): botão **Instalar a Monex neste aparelho** aparece quando o navegador oferece a instalação.
