/* Monex — navegação por hash (#/home, #/apps, #/sites, #/details/app/ID, #/admin).
 * As telas ficam em screens/*.html e são carregadas sob demanda. */

import { $, $$, fetchHTML, sleep, escapeHTML } from '../utils/helpers.js';
import { isAdminMode } from '../services/storageService.js';
import { checkSession } from '../services/authService.js';
import { initHome, initListing, initDetails } from './catalog.js';
import { initAdmin, initLogin } from './admin.js';

const ROUTES = {
  home:       { screen: 'home',         title: 'Início',              nav: 'home',       init: () => initHome() },
  categories: { screen: 'home',         title: 'Categorias',          nav: 'categories', init: async () => { await initHome(); $('#categories-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
  apps:       { screen: 'applications', title: 'Aplicativos Android', nav: 'apps',       init: () => initListing('app') },
  sites:      { screen: 'websites',     title: 'Sites para iPhone',   nav: 'sites',      init: () => initListing('site') },
  details:    { screen: 'details',      title: 'Detalhes',            nav: null,         init: (p) => initDetails(p) },
  admin:      { screen: 'admin',        title: 'Administração',       nav: null,         init: () => initAdmin() }
};

let token = 0;
let current = 'home';

export const getRouteName = () => current;

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  const name = ROUTES[parts[0]] ? parts[0] : 'home';
  return { name, params: parts.slice(1) };
}

/** Destaca o item de menu atual e mostra/oculta o botão Admin. */
export function updateChrome(name = current) {
  const route = ROUTES[name] || ROUTES.home;
  $$('[data-nav]').forEach((a) => {
    if (a.dataset.nav === route.nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const adminLink = $('#admin-link');
  if (adminLink) adminLink.hidden = !isAdminMode();
  document.body.dataset.route = name;
}

export async function renderRoute() {
  const my = ++token;
  const { name, params } = parseHash();
  const route = ROUTES[name];
  current = name;

  document.body.classList.remove('no-scroll');
  document.title = `${route.title} · Monex`;

  // Guarda do painel: sem sessão válida, mostra o login em vez do painel.
  let screen = route.screen;
  let init = route.init;
  if (name === 'admin') {
    const ok = await checkSession();
    if (my !== token) return;
    if (!ok) {
      screen = 'login';
      init = () => initLogin(renderRoute);
      document.title = 'Entrar · Monex';
    }
  }
  updateChrome(name);

  const view = $('#view');
  view.classList.remove('view--enter');
  view.classList.add('is-leaving');

  let html;
  try {
    [html] = await Promise.all([fetchHTML(`screens/${screen}.html`), sleep(110)]);
  } catch (err) {
    if (my !== token) return;
    view.classList.remove('is-leaving');
    view.innerHTML = `<div class="container"><div class="state"><h3>Não foi possível abrir esta tela</h3><p>${escapeHTML(err.message)}</p><button class="btn" type="button" id="retry-route">Tentar novamente</button></div></div>`;
    $('#retry-route')?.addEventListener('click', renderRoute);
    return;
  }
  if (my !== token) return; // outra navegação começou enquanto carregava

  view.innerHTML = html;
  view.classList.remove('is-leaving');
  void view.offsetWidth; // reinicia a animação de entrada
  view.classList.add('view--enter');
  if (name !== 'categories') window.scrollTo({ top: 0, behavior: 'instant' });
  view.focus({ preventScroll: true });

  try {
    await init(params);
  } catch (err) {
    console.error(err);
  }
}

export function initNavigation() {
  window.addEventListener('hashchange', renderRoute);
  return renderRoute();
}
