/* Monex — catálogo (início, aplicativos, sites), pesquisa, filtros e detalhes. */

import { listApplications, getApplication } from '../services/applicationService.js';
import { listWebsites, getWebsite } from '../services/websiteService.js';
import { isAdminMode } from '../services/storageService.js';
import {
  $, $$, escapeHTML, normalizeText, fetchHTML, fillTemplate,
  placeholderArt, safeUrl, hostOf, toast
} from '../utils/helpers.js';

const state = {
  mode: null,        // 'home' | 'app' | 'site'
  type: 'all',       // 'all' | 'app' | 'site'
  category: 'all',
  query: '',
  apps: [],
  sites: []
};

let templates = null;

/** Carrega os modelos de cartão (components/app-card.html). */
export async function preloadTemplates() {
  if (templates) return templates;
  const html = await fetchHTML('components/app-card.html');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  templates = {
    app: doc.querySelector('#tpl-app-card').innerHTML.trim(),
    site: doc.querySelector('#tpl-site-card').innerHTML.trim()
  };
  return templates;
}

/** Chamado pela barra de pesquisa do cabeçalho — sem recarregar a página. */
export function setQuery(q) {
  state.query = q;
  if (state.mode) render();
}
export const getQuery = () => state.query;

/* ------------------------------------------------------------------ */
/* Listagens                                                          */
/* ------------------------------------------------------------------ */

export const initHome = () => mount('home');
export const initListing = (type) => mount(type);

async function mount(mode) {
  state.mode = mode;
  state.type = mode === 'home' ? 'all' : mode;
  state.category = 'all';

  const results = $('#catalog-results');
  if (!results) return;
  renderSkeleton(results);

  // Filtros por tipo (apenas na página inicial)
  $$('[data-filter-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.type = btn.dataset.filterType;
      state.category = 'all';
      $$('[data-filter-type]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderCategoryChips();
      render();
    });
  });

  // Filtro por categoria (delegado)
  $('#category-chips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-category]');
    if (!btn) return;
    state.category = btn.dataset.category;
    renderCategoryChips();
    render();
  });

  try {
    const [apps, sites] = await Promise.all([
      listApplications({ status: 'published' }),
      listWebsites({ status: 'published' }),
      preloadTemplates()
    ]);
    if (state.mode !== mode || !results.isConnected) return; // usuário já saiu da tela
    state.apps = apps;
    state.sites = sites;
  } catch (err) {
    console.error(err);
    if (results.isConnected) {
      results.innerHTML = stateBlock('Não foi possível carregar o catálogo', 'Verifique sua conexão e tente novamente.', '<button class="btn" id="retry-catalog" type="button">Tentar novamente</button>');
      $('#retry-catalog')?.addEventListener('click', () => mount(mode));
    }
    return;
  }

  renderCategoryChips();
  render();

  const guide = $('#install-guide');
  if (guide) {
    guide.innerHTML = installGuideHTML();
    bindInstallButton();
  }
}

function visibleItems() {
  const apps = state.type === 'site' ? [] : state.apps;
  const sites = state.type === 'app' ? [] : state.sites;
  return { apps, sites };
}

function renderCategoryChips() {
  const el = $('#category-chips');
  if (!el) return;
  const { apps, sites } = visibleItems();
  const cats = [...new Set([...apps, ...sites].map((i) => i.category))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (state.category !== 'all' && !cats.includes(state.category)) state.category = 'all';
  const chip = (value, label) =>
    `<button type="button" class="chip${state.category === value ? ' is-active' : ''}" data-category="${escapeHTML(value)}" aria-pressed="${state.category === value}">${escapeHTML(label)}</button>`;
  el.innerHTML = chip('all', 'Todas') + cats.map((c) => chip(c, c)).join('');
}

function matches(item, kind) {
  if (state.category !== 'all' && item.category !== state.category) return false;
  const q = normalizeText(state.query).trim();
  if (!q) return true;
  const typeWords = kind === 'app' ? 'aplicativo aplicativos app android' : 'site sites web iphone safari';
  const hay = normalizeText([item.name, item.category, item.description, typeWords].join(' '));
  return q.split(/\s+/).every((t) => hay.includes(t));
}

function render() {
  const results = $('#catalog-results');
  if (!results || !templates) return;

  const { apps: allApps, sites: allSites } = visibleItems();
  const apps = allApps.filter((a) => matches(a, 'app'));
  const sites = allSites.filter((s) => matches(s, 'site'));

  if (!apps.length && !sites.length) {
    const noContent = !allApps.length && !allSites.length;
    results.innerHTML = noContent
      ? stateBlock('Ainda não há conteúdo publicado', 'Volte em breve para ver aplicativos e sites da Monex.')
      : stateBlock('Nada encontrado', 'Tente outro termo de pesquisa ou limpe os filtros.', '<button class="btn" id="clear-filters" type="button">Limpar filtros</button>');
    $('#clear-filters')?.addEventListener('click', clearFilters);
    return;
  }

  const showHead = state.mode === 'home';
  const section = (title, count, link, gridClass, cards) => `
    <section class="section">
      ${showHead ? `<div class="section__head"><h2>${title} <span class="count">${count}</span></h2>${state.type === 'all' ? `<a href="${link}">Ver todos</a>` : ''}</div>` : ''}
      <div class="grid ${gridClass}">${cards}</div>
    </section>`;

  const appCards = apps.map((a) => fillTemplate(templates.app, {
    id: a.id, name: a.name, description: a.description, category: a.category,
    version: a.version, size: a.size, icon: a.icon || placeholderArt(a.name, 'icon')
  })).join('');
  const siteCards = sites.map((s) => fillTemplate(templates.site, {
    id: s.id, name: s.name, description: s.description, category: s.category,
    cover: s.cover || placeholderArt(s.name, 'cover'), icon: s.icon || placeholderArt(s.name, 'icon')
  })).join('');

  results.innerHTML =
    (apps.length ? section('Aplicativos Android', apps.length, '#/apps', 'grid--apps', appCards) : '') +
    (sites.length ? section('Sites para iPhone', sites.length, '#/sites', 'grid--sites', siteCards) : '');

  $$('.app-card, .site-card', results).forEach((el, i) => el.style.setProperty('--i', Math.min(i, 12)));
}

function clearFilters() {
  state.query = '';
  state.category = 'all';
  const input = $('#search-input');
  if (input) { input.value = ''; $('#search-clear')?.setAttribute('hidden', ''); }
  renderCategoryChips();
  render();
}

function renderSkeleton(el) {
  el.innerHTML = `<section class="section"><div class="grid grid--apps" aria-hidden="true">${'<div class="skeleton skeleton--card"></div>'.repeat(6)}</div></section>`;
}

function stateBlock(title, text, action = '') {
  return `<div class="state" role="status">
    <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/></svg>
    <h3>${escapeHTML(title)}</h3><p>${escapeHTML(text)}</p>${action}</div>`;
}

/* ------------------------------------------------------------------ */
/* Guia "Adicionar à Tela de Início" (iPhone) + instalar a Monex       */
/* ------------------------------------------------------------------ */

const SHARE_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="ícone de compartilhar"><path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>`;

export function installGuideHTML({ withInstallButton = true } = {}) {
  return `<div class="install">
    <div class="install__head">
      <h2>Tenha este site na tela inicial do seu iPhone.</h2>
      <p>Abra como um aplicativo, em tela cheia, sem passar pela App Store.</p>
    </div>
    <ol class="steps">
      <li><span class="steps__n">1</span><div><strong>Abra o site pelo Safari.</strong><p>Use o Safari — outros navegadores no iPhone não oferecem esta opção.</p></div></li>
      <li><span class="steps__n">2</span><div><strong>Toque no botão de compartilhar.</strong><p>É o ícone ${SHARE_ICON} na barra inferior do Safari.</p></div></li>
      <li><span class="steps__n">3</span><div><strong>Selecione “Adicionar à Tela de Início”.</strong><p>Role a lista de opções, se não aparecer de imediato.</p></div></li>
      <li><span class="steps__n">4</span><div><strong>Confirme a instalação.</strong><p>Toque em “Adicionar”. O ícone aparece na sua tela inicial.</p></div></li>
    </ol>
    <p class="install__note">São sites instaláveis (web apps), não aplicativos nativos do iOS nem do Android.</p>
    ${withInstallButton ? '<div class="install__actions"><button type="button" class="btn btn--primary" id="install-monex" hidden>Instalar a Monex neste aparelho</button></div>' : ''}
  </div>`;
}

/** Mostra o botão de instalação quando o navegador oferece o prompt (Chrome/Android/desktop). */
export function bindInstallButton() {
  const btn = $('#install-monex');
  if (!btn || !window.monexDeferredPrompt) return;
  btn.hidden = false;
  btn.onclick = async () => {
    const prompt = window.monexDeferredPrompt;
    if (!prompt) return;
    prompt.prompt();
    try { await prompt.userChoice; } catch { /* ignore */ }
    window.monexDeferredPrompt = null;
    btn.hidden = true;
  };
}

/* ------------------------------------------------------------------ */
/* Detalhes                                                           */
/* ------------------------------------------------------------------ */

export async function initDetails(params = []) {
  state.mode = null; // sem listagem ativa: a busca do cabeçalho redireciona para o início
  const [type, id] = params;
  const root = $('#details-root');
  if (!root) return;

  let item = null;
  try {
    if (type === 'app') item = await getApplication(id);
    else if (type === 'site') item = await getWebsite(id);
  } catch (err) { console.error(err); }

  if (!root.isConnected) return;

  if (!item || (item.status !== 'published' && !isAdminMode())) {
    root.innerHTML = `<a class="back-link" href="#/home">← Voltar ao início</a>` +
      stateBlock('Conteúdo não encontrado', 'Este item não existe ou não está disponível no momento.', '<a class="btn" href="#/home">Ir para o início</a>');
    document.title = 'Não encontrado · Monex';
    return;
  }

  document.title = `${item.name} · Monex`;
  root.innerHTML = type === 'app' ? appDetailsHTML(item) : siteDetailsHTML(item);
  bindDetails(root);
}

function draftBanner(item) {
  return item.status === 'draft'
    ? '<div class="notice" role="note" style="margin-top:8px"><strong>Rascunho.</strong> Você só vê esta página porque está no modo administrador.</div>'
    : '';
}

/** O APK enviado pelo painel vem como caminho do próprio site (/uploads/xxx.apk). */
function apkHref(u) {
  try { return u ? safeUrl(new URL(u, location.origin).href) : '#'; } catch { return '#'; }
}

function appDetailsHTML(a) {
  const icon = a.icon || placeholderArt(a.name, 'icon');
  const shots = (a.screenshots || []).map((src, i) =>
    `<img src="${escapeHTML(src)}" alt="Captura de tela ${i + 1} de ${escapeHTML(a.name)}" loading="lazy" decoding="async">`).join('');
  const href = apkHref(a.apkUrl);
  return `
    <a class="back-link" href="#/apps">← Aplicativos Android</a>
    ${draftBanner(a)}
    <header class="details__hero">
      <img class="details__icon" src="${escapeHTML(icon)}" alt="" width="128" height="128">
      <div>
        <div class="details__badges"><span class="badge badge--android">Android</span></div>
        <h1 class="details__title">${escapeHTML(a.name)}</h1>
        <p class="details__sub">${escapeHTML(a.category)}</p>
      </div>
    </header>
    <div class="stats">
      <div><strong>${escapeHTML(a.version)}</strong><span>Versão</span></div>
      <div><strong>${escapeHTML(a.size)}</strong><span>Tamanho</span></div>
      <div><strong>Android</strong><span>Plataforma</span></div>
    </div>
    <div class="details__actions">
      <a class="btn btn--primary btn--lg" id="download-btn" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer"${href === '#' ? ' aria-disabled="true"' : ''}>Baixar aplicativo</a>
    </div>
    <p class="details__note">Para instalar um APK, o Android pode pedir que você permita a instalação de apps de fontes desconhecidas nas configurações do aparelho.</p>
    ${shots ? `<section class="details__section"><h2>Capturas de tela</h2><div class="shots">${shots}</div></section>` : ''}
    <section class="details__section"><h2>Sobre este aplicativo</h2><p class="details__text">${escapeHTML(a.description)}</p></section>`;
}

function siteDetailsHTML(s) {
  const cover = s.cover || placeholderArt(s.name, 'cover');
  const icon = s.icon || placeholderArt(s.name, 'icon');
  const href = safeUrl(s.url);
  return `
    <a class="back-link" href="#/sites">← Sites para iPhone</a>
    ${draftBanner(s)}
    <div class="details__cover"><img src="${escapeHTML(cover)}" alt="Imagem de apresentação de ${escapeHTML(s.name)}" width="1280" height="720"></div>
    <header class="details__hero" style="margin-top:20px">
      <img class="details__icon" src="${escapeHTML(icon)}" alt="" width="128" height="128">
      <div>
        <div class="details__badges"><span class="badge badge--iphone">Compatível com iPhone</span></div>
        <h1 class="details__title">${escapeHTML(s.name)}</h1>
        <p class="details__sub">${escapeHTML(s.category)} · ${escapeHTML(hostOf(s.url))}</p>
      </div>
    </header>
    <div class="details__actions" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
      <a class="btn btn--primary btn--lg" id="open-site-btn" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer"${href === '#' ? ' aria-disabled="true"' : ''}>Acessar site</a>
      ${s.webClipUrl ? `<a class="btn btn--ghost btn--lg" id="webclip-btn" href="${escapeHTML(s.webClipUrl)}">Adicionar à tela inicial</a>` : ''}
    </div>
    ${s.webClipUrl ? '<p class="details__note">No iPhone, abra esta página no Safari e toque em “Adicionar à tela inicial”. Depois vá em Ajustes → Perfil baixado → Instalar. O site aparece na tela inicial como um aplicativo. O iPhone pode avisar “Não assinado”: é normal.</p>' : ''}
    <section class="details__section"><h2>Sobre este site</h2><p class="details__text">${escapeHTML(s.description)}</p></section>
    <section class="details__section">${installGuideHTML({ withInstallButton: false })}</section>`;
}

function bindDetails(root) {
  $('#download-btn', root)?.addEventListener('click', (e) => {
    if (e.currentTarget.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      toast('Link de download indisponível.', 'error');
      return;
    }
    toast('Abrindo o download…');
  });
  $('#open-site-btn', root)?.addEventListener('click', (e) => {
    if (e.currentTarget.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      toast('Link do site indisponível.', 'error');
    }
  });
}