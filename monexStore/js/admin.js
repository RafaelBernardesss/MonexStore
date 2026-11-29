/* Monex — painel administrativo.
 * Cadastro, edição, publicação e exclusão passam pelos services, que falam com a API
 * (sessão por cookie + CSRF; imagens enviadas como arquivos). */

import {
  listApplications, createApplication, updateApplication, deleteApplication, setApplicationStatus
} from '../services/applicationService.js';
import {
  listWebsites, createWebsite, updateWebsite, deleteWebsite, setWebsiteStatus
} from '../services/websiteService.js';
import { login, logout } from '../services/authService.js';
import {
  $, $$, escapeHTML, toast, fileToDataURL, placeholderArt, CATEGORIES, hostOf
} from '../utils/helpers.js';
import {
  validateApplication, validateWebsite, validateImageFiles, validateApkFile, MAX_SCREENSHOTS
} from '../utils/validation.js';

const CFG = {
  apps: {
    noun: 'aplicativo', newLabel: 'Novo aplicativo', createLabel: 'Cadastrar aplicativo',
    form: '#form-app', validate: validateApplication, kind: 'app',
    fields: ['name', 'description', 'category', 'version', 'status'],
    svc: { create: createApplication, update: updateApplication, remove: deleteApplication, setStatus: setApplicationStatus }
  },
  sites: {
    noun: 'site', newLabel: 'Novo site', createLabel: 'Cadastrar site',
    form: '#form-site', validate: validateWebsite, kind: 'site',
    fields: ['name', 'description', 'category', 'url', 'status'],
    svc: { create: createWebsite, update: updateWebsite, remove: deleteWebsite, setStatus: setWebsiteStatus }
  }
};

let tab = 'apps';
let items = { apps: [], sites: [] };
let editing = null;
let lastFocus = null;
let escBound = false;

export async function initAdmin() {
  tab = 'apps';
  editing = null;

  $$('[data-categories]').forEach((sel) => {
    sel.innerHTML = '<option value="">Selecione…</option>' +
      CATEGORIES.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
  });

  $$('[data-admin-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.adminTab; renderTabs(); renderList(); }));
  $('#admin-new').addEventListener('click', () => openForm(tab));
  $('#admin-exit').addEventListener('click', async () => { await logout(); location.hash = '#/home'; });
  $('#admin-list').addEventListener('click', onListClick);

  Object.entries(CFG).forEach(([kind, cfg]) => {
    const form = $(cfg.form);
    form.addEventListener('submit', (e) => onSubmit(kind, e));
    form.addEventListener('input', (e) => clearError(form, e.target.name));
    bindPreviews(form);
  });

  $$('#admin-modal [data-close], #confirm-modal [data-close]').forEach((el) =>
    el.addEventListener('click', () => closeModal(el.closest('.modal'))));

  if (!escBound) {
    escBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = $$('.modal.is-open').pop();
      if (open) closeModal(open);
    });
  }

  await refresh();
}

/* ---------- Dados e lista ---------- */

async function refresh() {
  const list = $('#admin-list');
  if (!list) return;
  if (!items.apps.length && !items.sites.length) {
    list.innerHTML = '<div class="skeleton skeleton--card" aria-hidden="true"></div>'.repeat(3);
  }
  try {
    const [apps, sites] = await Promise.all([listApplications(), listWebsites()]);
    items = { apps, sites };
  } catch (err) {
    console.error(err);
    toast('Não foi possível carregar os cadastros.', 'error');
    return;
  }
  if (!$('#admin-list')) return;
  renderStats();
  renderTabs();
  renderList();
}

function renderStats() {
  const n = (arr, s) => arr.filter((i) => i.status === s).length;
  const cards = [
    [n(items.apps, 'published'), 'Apps publicados'],
    [n(items.apps, 'draft'), 'Apps em rascunho'],
    [n(items.sites, 'published'), 'Sites publicados'],
    [n(items.sites, 'draft'), 'Sites em rascunho']
  ];
  $('#admin-stats').innerHTML = cards.map(([v, l]) => `<div class="stat"><strong>${v}</strong><span>${l}</span></div>`).join('');
  $('#count-apps').textContent = items.apps.length;
  $('#count-sites').textContent = items.sites.length;
}

function renderTabs() {
  $$('[data-admin-tab]').forEach((b) => {
    const on = b.dataset.adminTab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $('#admin-new').textContent = '+ ' + CFG[tab].newLabel;
}

function renderList() {
  const list = $('#admin-list');
  const cfg = CFG[tab];
  const data = items[tab];
  if (!data.length) {
    list.innerHTML = `<div class="state"><h3>Nenhum ${cfg.noun} cadastrado</h3><p>Cadastre o primeiro para ele aparecer no catálogo.</p><button type="button" class="btn btn--primary" data-action="new">${cfg.createLabel}</button></div>`;
    return;
  }
  list.innerHTML = data.map((it, i) => {
    const published = it.status === 'published';
    const thumb = it.icon || placeholderArt(it.name, 'icon');
    const sub = tab === 'apps'
      ? `${escapeHTML(it.category)} · v${escapeHTML(it.version)} · ${escapeHTML(it.size)}`
      : `${escapeHTML(it.category)} · ${escapeHTML(hostOf(it.url))}`;
    return `<article class="row" data-id="${escapeHTML(it.id)}" style="--i:${Math.min(i, 10)}">
      <img class="row__thumb" src="${escapeHTML(thumb)}" alt="" width="56" height="56" loading="lazy">
      <div class="row__main"><h3>${escapeHTML(it.name)}</h3><p>${sub}</p></div>
      <span class="status status--${published ? 'published' : 'draft'}">${published ? 'Publicado' : 'Rascunho'}</span>
      <div class="row__actions">
        <a class="btn btn--sm btn--ghost" href="#/details/${cfg.kind}/${encodeURIComponent(it.id)}">Ver</a>
        <button type="button" class="btn btn--sm btn--ghost" data-action="edit">Editar</button>
        <button type="button" class="btn btn--sm btn--ghost" data-action="toggle">${published ? 'Despublicar' : 'Publicar'}</button>
        <button type="button" class="btn btn--sm btn--danger" data-action="delete">Excluir</button>
      </div>
    </article>`;
  }).join('');
}

async function onListClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'new') return openForm(tab);

  const id = btn.closest('[data-id]')?.dataset.id;
  const cfg = CFG[tab];
  const item = items[tab].find((i) => i.id === id);
  if (!item) return;

  if (btn.dataset.action === 'edit') return openForm(tab, item);

  if (btn.dataset.action === 'toggle') {
    const next = item.status === 'published' ? 'draft' : 'published';
    btn.classList.add('is-loading');
    try {
      await cfg.svc.setStatus(id, next);
      toast(next === 'published' ? `“${item.name}” publicado.` : `“${item.name}” despublicado.`);
      await refresh();
    } catch (err) { fail(err); }
    return;
  }

  if (btn.dataset.action === 'delete') {
    confirmDelete(item.name, cfg.noun, async () => {
      try {
        await cfg.svc.remove(id);
        toast('Cadastro excluído.');
        await refresh();
      } catch (err) { fail(err); }
    });
  }
}

/* ---------- Modais ---------- */

function openModal(el) {
  lastFocus = document.activeElement;
  el.hidden = false;
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => el.classList.add('is-open'));
}

function closeModal(el) {
  if (!el) return;
  el.classList.remove('is-open');
  setTimeout(() => {
    el.hidden = true;
    if (!$('.modal.is-open')) document.body.classList.remove('no-scroll');
  }, 250);
  lastFocus?.focus?.({ preventScroll: true });
}

function confirmDelete(name, noun, onConfirm) {
  const modal = $('#confirm-modal');
  $('#confirm-text').textContent = `“${name}” será removido do catálogo (${noun}). Esta ação não pode ser desfeita.`;
  const ok = $('#confirm-ok');
  ok.onclick = async () => {
    ok.classList.add('is-loading');
    await onConfirm();
    ok.classList.remove('is-loading');
    closeModal(modal);
  };
  openModal(modal);
  ok.focus({ preventScroll: true });
}

/* ---------- Formulário ---------- */

function openForm(kind, item = null) {
  const cfg = CFG[kind];
  editing = item;
  const modal = $('#admin-modal');

  $$('.form', modal).forEach((f) => { f.hidden = !f.matches(cfg.form); });
  const form = $(cfg.form);
  form.reset();
  $$('.field', form).forEach((f) => f.classList.remove('has-error'));
  $$('.field__error', form).forEach((p) => { p.textContent = ''; });
  $$('.previews', form).forEach((p) => { p.innerHTML = ''; });

  $('#modal-title').textContent = item ? `Editar ${cfg.noun}` : cfg.newLabel;
  $('[data-submit]', form).textContent = item ? 'Salvar alterações' : cfg.createLabel;

  if (item) {
    cfg.fields.forEach((name) => {
      const input = form.elements.namedItem(name);
      if (input) input.value = item[name] ?? '';
    });
    if (item.icon) showPreviews(form, 'icon', [item.icon]);
    if (item.cover) showPreviews(form, 'cover', [item.cover]);
    if (item.screenshots?.length) showPreviews(form, 'screenshots', item.screenshots);
  } else {
    form.elements.namedItem('status').value = 'published';
  }

  openModal(modal);
  form.elements.namedItem('name').focus({ preventScroll: true });
}

function bindPreviews(form) {
  $$('input[type="file"]', form).forEach((input) => {
    input.addEventListener('change', () => {
      const files = [...input.files];
      const urls = files.map((f) => URL.createObjectURL(f));
      showPreviews(form, input.name, urls);
      clearError(form, input.name);
    });
  });
}

function showPreviews(form, name, srcs) {
  const box = $(`[data-preview-for="${name}"]`, form);
  if (!box) return;
  box.innerHTML = srcs.map((s) => `<img src="${escapeHTML(s)}" alt="Pré-visualização">`).join('');
}

function setError(form, name, message) {
  const p = $(`[data-error-for="${name}"]`, form);
  if (!p) return;
  p.textContent = message;
  p.closest('.field')?.classList.add('has-error');
}
function clearError(form, name) {
  if (!name) return;
  const p = $(`[data-error-for="${name}"]`, form);
  if (!p) return;
  p.textContent = '';
  p.closest('.field')?.classList.remove('has-error');
}

async function onSubmit(kind, e) {
  e.preventDefault();
  const cfg = CFG[kind];
  const form = e.currentTarget;
  const fd = new FormData(form);

  const data = {};
  cfg.fields.forEach((f) => { data[f] = String(fd.get(f) ?? '').trim(); });

  const { errors } = cfg.validate(data);

  const real = (name) => fd.getAll(name).filter((f) => f instanceof File && f.size > 0);
  const iconFiles = real('icon');
  const coverFiles = real('cover');
  const shotFiles = real('screenshots');
  const apkFiles = real('apk');
  const fileErr = {
    ...(kind === 'apps' ? { apk: validateApkFile(apkFiles, { required: !editing?.apkUrl }) } : {}),
    icon: validateImageFiles(iconFiles, { max: 1 }),
    cover: validateImageFiles(coverFiles, { max: 1 }),
    screenshots: validateImageFiles(shotFiles, { max: MAX_SCREENSHOTS })
  };
  Object.entries(fileErr).forEach(([k, msg]) => { if (msg) errors[k] = msg; });

  $$('.field', form).forEach((f) => f.classList.remove('has-error'));
  $$('.field__error', form).forEach((p) => { p.textContent = ''; });
  const names = Object.keys(errors);
  if (names.length) {
    names.forEach((n) => setError(form, n, errors[n]));
    form.elements.namedItem(names[0])?.focus();
    toast('Revise os campos destacados.', 'error');
    return;
  }

  const submit = $('[data-submit]', form);
  submit.classList.add('is-loading');
  try {
    const payload = { ...data };
    if (iconFiles[0]) payload.icon = await fileToDataURL(iconFiles[0], { max: 256, type: 'image/png' });
    if (coverFiles[0]) payload.cover = await fileToDataURL(coverFiles[0], { max: 960, quality: 0.75 });
    if (shotFiles.length) {
      payload.screenshots = await Promise.all(shotFiles.map((f) => fileToDataURL(f, { max: 960, quality: 0.72 })));
    }

    if (kind === 'apps') {
      if (apkFiles[0]) payload.apk = apkFiles[0]; // o arquivo vai como multipart; o servidor calcula o tamanho
      if (!editing) { payload.icon ??= ''; payload.screenshots ??= []; }
    } else if (!editing) {
      payload.icon ??= ''; payload.cover ??= '';
    }

    if (editing) await cfg.svc.update(editing.id, payload);
    else await cfg.svc.create(payload);

    toast(editing ? 'Alterações salvas.' : `${cfg.noun[0].toUpperCase()}${cfg.noun.slice(1)} cadastrado com sucesso.`);
    closeModal($('#admin-modal'));
    editing = null;
    await refresh();
  } catch (err) {
    fail(err);
  } finally {
    submit.classList.remove('is-loading');
  }
}

function fail(err) {
  console.error(err);
  // 400 = o servidor recusou os dados e explica o motivo; o resto vira mensagem genérica
  toast(
    err?.status === 400 && err.message ? err.message : 'Não foi possível concluir. Tente novamente.',
    'error'
  );
}

/* ---------- Login ---------- */

const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;
let failures = 0;

/** Tela de login. O bloqueio por tentativas aqui é só conforto de uso —
 *  o limite de verdade (rate limit) precisa existir no servidor. */
export function initLogin(onSuccess) {
  const form = $('#login-form');
  if (!form) return;
  const err = $('#login-error');
  const submit = $('#login-submit');
  const pass = $('#login-password');

  const toggle = $('#toggle-password');
  toggle.addEventListener('click', () => {
    const show = pass.type === 'password';
    pass.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Ocultar' : 'Mostrar';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
  });

  const lock = () => {
    let left = LOCK_SECONDS;
    submit.disabled = true;
    const tick = () => {
      if (!submit.isConnected) return;
      if (left <= 0) { submit.disabled = false; submit.textContent = 'Entrar'; failures = 0; err.textContent = ''; return; }
      submit.textContent = `Aguarde ${left}s`;
      left -= 1;
      setTimeout(tick, 1000);
    };
    tick();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    if (!email || !password) { err.textContent = 'Informe e-mail e senha.'; return; }

    submit.classList.add('is-loading');
    try {
      await login(email, password);
      form.reset();
      await onSuccess();
    } catch (ex) {
      failures += 1;
      pass.value = '';
      err.textContent = ex.message || 'Não foi possível entrar.';
      if (failures >= MAX_ATTEMPTS || ex.code === 'RATE_LIMITED') lock();
      else pass.focus();
    } finally {
      submit.classList.remove('is-loading');
    }
  });

  form.elements.email.focus({ preventScroll: true });
}