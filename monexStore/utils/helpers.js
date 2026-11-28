/* Monex — utilitários de interface (sem dependência de back-end). */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Categorias de exemplo. BACK-END: pode vir de GET /api/categories. */
export const CATEGORIES = [
  'Produtividade', 'Finanças', 'Educação', 'Ferramentas', 'Entretenimento',
  'Compras', 'Saúde', 'Social', 'Notícias', 'Utilidades'
];

export function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/** Minúsculas e sem acentos — usado na pesquisa. */
export function normalizeText(s = '') {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Só aceita http(s). Qualquer outra coisa vira '#'. */
export function safeUrl(u) {
  try {
    const x = new URL(String(u));
    return ['http:', 'https:'].includes(x.protocol) ? x.href : '#';
  } catch { return '#'; }
}

export function hostOf(u) {
  try { return new URL(u).host.replace(/^www\./, ''); } catch { return ''; }
}

/** Substitui {{chave}} escapando o valor. */
export function fillTemplate(html, data) {
  return html.replace(/\{\{(\w+)\}\}/g, (_, k) => escapeHTML(data[k] ?? ''));
}

/* ---------- Carregamento de HTML parcial (com cache) ---------- */
const htmlCache = new Map();
export async function fetchHTML(path) {
  if (htmlCache.has(path)) return htmlCache.get(path);
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Falha ao carregar ${path} (${res.status})`);
  const text = await res.text();
  htmlCache.set(path, text);
  return text;
}

/* ---------- Imagens de reserva (SVG gerado, preto e branco) ---------- */
function hashStr(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}
const toURI = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const FONT = "-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

export function initials(name) {
  const p = String(name || '?').trim().split(/\s+/).filter(Boolean);
  const a = (p[0] || '?')[0];
  const b = p.length > 1 ? p[p.length - 1][0] : '';
  return (a + b).toUpperCase();
}

/** kind: 'icon' | 'cover' | 'shot' */
export function placeholderArt(name = '', kind = 'icon', variant = 0) {
  const ang = hashStr(name) % 360;
  const ini = escapeHTML(initials(name));
  if (kind === 'cover') {
    const label = escapeHTML(String(name).slice(0, 28));
    return toURI(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'>
<defs><linearGradient id='g' gradientTransform='rotate(${ang} .5 .5)'><stop offset='0' stop-color='#232327'/><stop offset='1' stop-color='#09090b'/></linearGradient>
<radialGradient id='r'><stop offset='0' stop-color='#fff' stop-opacity='.16'/><stop offset='1' stop-color='#fff' stop-opacity='0'/></radialGradient>
<pattern id='p' width='40' height='40' patternUnits='userSpaceOnUse'><path d='M40 0H0V40' fill='none' stroke='#fff' stroke-opacity='.05'/></pattern></defs>
<rect width='800' height='450' fill='url(#g)'/><rect width='800' height='450' fill='url(#p)'/>
<ellipse cx='400' cy='225' rx='360' ry='220' fill='url(#r)'/>
<rect x='340' y='125' width='120' height='120' rx='30' fill='#000' fill-opacity='.55' stroke='#fff' stroke-opacity='.2' stroke-width='2'/>
<text x='400' y='185' dy='.35em' text-anchor='middle' font-family="${FONT}" font-size='52' font-weight='700' fill='#fff'>${ini}</text>
<text x='400' y='292' text-anchor='middle' font-family="${FONT}" font-size='26' font-weight='600' fill='#fff' fill-opacity='.7'>${label}</text></svg>`);
  }
  if (kind === 'shot') {
    const h1 = [170, 120, 210][variant % 3];
    const rows = [0, 1, 2, 3].map((i) => {
      const y = 120 + h1 + 24 + i * 74;
      return `<rect x='24' y='${y}' width='312' height='60' rx='16' fill='#fff' fill-opacity='.05'/>
<circle cx='56' cy='${y + 30}' r='15' fill='#fff' fill-opacity='.14'/>
<rect x='84' y='${y + 17}' width='${130 + ((i + variant) % 3) * 30}' height='9' rx='4' fill='#fff' fill-opacity='.35'/>
<rect x='84' y='${y + 34}' width='${90 + ((i * 2 + variant) % 3) * 24}' height='7' rx='3' fill='#fff' fill-opacity='.16'/>`;
    }).join('');
    return toURI(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 720'>
<defs><linearGradient id='g' gradientTransform='rotate(${(ang + variant * 40) % 360} .5 .5)'><stop offset='0' stop-color='#1d1d21'/><stop offset='1' stop-color='#060607'/></linearGradient></defs>
<rect width='360' height='720' rx='34' fill='url(#g)'/><rect x='1' y='1' width='358' height='718' rx='33' fill='none' stroke='#fff' stroke-opacity='.14' stroke-width='2'/>
<rect x='140' y='14' width='80' height='20' rx='10' fill='#000'/>
<text x='24' y='86' font-family="${FONT}" font-size='22' font-weight='700' fill='#fff'>${escapeHTML(String(name).slice(0, 16))}</text>
<rect x='24' y='108' width='312' height='${h1}' rx='22' fill='#fff' fill-opacity='.08'/>
<rect x='44' y='${128 + h1 - 56}' width='140' height='12' rx='6' fill='#fff' fill-opacity='.55'/>
<rect x='44' y='${128 + h1 - 34}' width='96' height='9' rx='4' fill='#fff' fill-opacity='.25'/>${rows}</svg>`);
  }
  return toURI(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'>
<defs><linearGradient id='g' gradientTransform='rotate(${ang} .5 .5)'><stop offset='0' stop-color='#2c2c31'/><stop offset='1' stop-color='#0b0b0d'/></linearGradient></defs>
<rect width='256' height='256' rx='58' fill='url(#g)'/><rect x='1' y='1' width='254' height='254' rx='57' fill='none' stroke='#fff' stroke-opacity='.16' stroke-width='2'/>
<text x='128' y='128' dy='.35em' text-anchor='middle' font-family="${FONT}" font-size='92' font-weight='700' fill='#fff'>${ini}</text></svg>`);
}

/* ---------- Upload simulado: reduz a imagem e devolve dataURL ----------
 * BACK-END: substituir por upload real (multipart) e guardar apenas a URL. */
export function fileToDataURL(file, { max = 800, type = 'image/jpeg', quality = 0.8 } = {}) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * ratio));
      const h = Math.max(1, Math.round(img.naturalHeight * ratio));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (type === 'image/jpeg') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(type, quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Imagem inválida')); };
    img.src = url;
  });
}

/* ---------- Mensagens (toast) ---------- */
export function toast(message, type = 'success', ms = 3200) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  while (root.children.length >= 3) root.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = message;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  setTimeout(() => {
    el.classList.remove('is-in');
    setTimeout(() => el.remove(), 300);
  }, ms);
}
