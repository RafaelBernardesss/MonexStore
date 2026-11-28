/* Monex — Service Worker simples (rede primeiro, cache como reserva).
 * Permite abrir o shell da loja mesmo sem conexão após a primeira visita.
 * Ao publicar uma nova versão, altere CACHE para limpar caches antigos. */
const CACHE = 'monex-shell-v3';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css', 'css/responsive.css', 'css/splash.css',
  'js/app.js', 'js/navigation.js', 'js/catalog.js', 'js/admin.js',
  'services/applicationService.js', 'services/websiteService.js', 'services/storageService.js', 'services/authService.js', 'services/apiClient.js',
  'utils/helpers.js', 'utils/validation.js',
  'components/header.html', 'components/footer.html', 'components/app-card.html', 'components/splash-screen.html',
  'screens/home.html', 'screens/applications.html', 'screens/websites.html', 'screens/details.html', 'screens/admin.html', 'screens/login.html',
  'assets/logo/monex-symbol.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // API (catálogo, login, Web Clip) e imagens enviadas: sempre da rede, nunca do cache do shell
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html')))
  );
});
