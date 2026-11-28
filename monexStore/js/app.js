/* Monex — ponto de entrada: splash, shell (cabeçalho/rodapé), pesquisa e PWA. */

import { $, $$, fetchHTML, sleep, debounce, escapeHTML } from '../utils/helpers.js';
import { initNavigation, getRouteName } from './navigation.js';
import { setQuery, preloadTemplates, bindInstallButton } from './catalog.js';

const SPLASH_MIN_MS = 1200; // tempo mínimo para a animação aparecer completa

async function boot() {
  const t0 = performance.now();

  try {
    $('#splash-root').innerHTML = await fetchHTML('components/splash-screen.html');
  } catch (err) {
    return showFatal(err);
  }

  try {
    const [header, footer] = await Promise.all([
      fetchHTML('components/header.html'),
      fetchHTML('components/footer.html'),
      preloadTemplates()
    ]);
    $('#header-root').innerHTML = header;
    $('#footer-root').innerHTML = footer;
    $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
    bindSearch();

    // Entrada: depois da splash o usuário cai direto no catálogo.
    if (!location.hash || location.hash === '#' || location.hash === '#/') {
      history.replaceState(null, '', '#/home');
    }
    await initNavigation();

    await sleep(Math.max(0, SPLASH_MIN_MS - (performance.now() - t0)));
    hideSplash();
    registerServiceWorker();
  } catch (err) {
    showFatal(err);
  }
}

function hideSplash() {
  const splash = $('#splash');
  if (!splash) return;
  splash.classList.add('is-hidden');
  setTimeout(() => { $('#splash-root').innerHTML = ''; }, 700);
}

function showFatal(err) {
  console.error(err);
  $('#splash-root').innerHTML = '';
  $('#view').innerHTML = `
    <div class="container" style="padding-block:48px">
      <div class="state">
        <h3>Não foi possível iniciar a Monex</h3>
        <p>${escapeHTML(err.message || String(err))}</p>
        <p>Abra a Monex pelo servidor, não pelo arquivo <strong>index.html</strong>:<br>
        rode <code>npm start</code> na pasta <code>API-MONESTORE</code> e acesse <code>http://localhost:3000</code>.</p>
      </div>
    </div>`;
}

/* ---------- Pesquisa do cabeçalho (sem recarregar a página) ---------- */
function bindSearch() {
  const form = $('#search-form');
  const input = $('#search-input');
  const clear = $('#search-clear');
  if (!form || !input) return;

  const ensureCatalogRoute = () => {
    if (!['home', 'apps', 'sites'].includes(getRouteName())) location.hash = '#/home';
  };
  const apply = (value) => {
    clear.hidden = !value;
    setQuery(value);
  };
  const applyDebounced = debounce(apply, 150);

  input.addEventListener('input', () => {
    clear.hidden = !input.value;
    setQuery(input.value); // mantém o estado já atualizado
    ensureCatalogRoute();
    applyDebounced(input.value);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    apply(input.value);
    ensureCatalogRoute();
    input.blur(); // fecha o teclado no celular
  });
  clear.addEventListener('click', () => {
    input.value = '';
    apply('');
    input.focus();
  });
}

/* ---------- PWA ---------- */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.monexDeferredPrompt = e;
  bindInstallButton();
});

function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* opcional */ });
  }
}

boot();
