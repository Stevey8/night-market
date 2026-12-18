'use strict';

/*
 * Steven's Night Market
 * Loads dishes.json and the three files in tools/ (bamboo.md, bamboo-names.md,
 * toggle.md) and renders every view from them.
 * No build step: edit the JSON, refresh, done.
 */

// Small copy, blank for V1. Fill a line in here and it appears on the site;
// an empty string shows nothing.
const COPY = {
  intro: '',     // line under the title on the cart
  footer: '',    // bottom band, every view
  menu: '',      // note under the Menu heading
  gallery: '',   // note under the Gallery heading
  request: '',   // note under the Request heading
  sections: {},  // a note under a cuisine heading, e.g. { taiwanese: '...' }
};

const WEB3FORMS_URL = 'https://api.web3forms.com/submit';
const VIEWS = ['cart', 'menu', 'gallery', 'request'];
const VIEW_TITLES = { menu: 'Menu', gallery: 'Gallery', request: 'Request a dish' };
const NOT_ON_MENU = 'Something not on the menu';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const state = {
  site: 'Steven’s Night Market',
  data: null,
  bambooIds: [],        // ids on the cart, from tools/bamboo.md
  bambooNames: new Map(), // id -> Chinese or Japanese name, from tools/bamboo-names.md
  hiddenIds: new Set(), // ids switched off, from tools/toggle.md
  dishes: [],          // visible dishes only, in dishes.json order
  byId: new Map(),     // visible dishes by id
  groups: [],          // menu groups: { id, label, dishes, photos }
  photosOf: new Map(), // dish id -> photo paths that actually load
  menuPhotosStarted: false,
  firstRoute: true,
};

/* ---------- helpers ---------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

async function getJSON(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function getText(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

// Resolves true if the image file loads, false if not. Cached per path.
const photoChecks = new Map();
function loadable(src) {
  if (!src) return Promise.resolve(false);
  if (!photoChecks.has(src)) {
    photoChecks.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    }));
  }
  return photoChecks.get(src);
}

async function loadablePhotos(paths) {
  const list = Array.isArray(paths) ? paths : [];
  const ok = await Promise.all(list.map(loadable));
  return list.filter((_, i) => ok[i]);
}

// An <img> that hides itself if the file ever fails to load.
function photo(src, alt, className) {
  const img = el('img', { src, alt, class: className, loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => { img.hidden = true; });
  return img;
}

const menuHref = (id) => `#menu/${encodeURIComponent(id)}`;
const requestHref = (id) => `#request/${encodeURIComponent(id)}`;
// Language of a bamboo name, so the browser picks the right font shapes:
// any kana means Japanese; otherwise Japanese dishes are Japanese, the rest Chinese.
const altLang = (dish, name) =>
  (/[\u3040-\u30ff]/.test(name) || dish.cuisine === 'japanese' ? 'ja' : 'zh-Hant');

/* ---------- data ---------- */

// The ids listed under a "## <title>" heading in one of the tools/*.md files,
// in line order, up to the next "## " heading. Each "- id" or "1. id" line
// gives one id; ### subheadings and other text are ignored.
function idsUnder(markdown, title) {
  const ids = [];
  let inside = false;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = line.match(/^##(?!#)\s*(.*?)\s*#*$/);
    if (heading) {
      inside = heading[1].toLowerCase() === title.toLowerCase();
      continue;
    }
    const item = inside && line.match(/^(?:[-*+]|\d+[.)])\s+`?([A-Za-z0-9-]+)/);
    if (item) ids.push(item[1].toLowerCase());
  }
  return ids;
}

// Every "| id | bamboo name |" table row in tools/bamboo-names.md, whatever
// section it sits in. Header and divider rows, and blank or "?" names, are skipped.
function readBambooNames(markdown) {
  const names = new Map();
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('|')) continue;
    const [first = '', second = ''] = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const id = first.replace(/`/g, '').toLowerCase();
    if (id === 'id' || !/^[a-z0-9-]+$/.test(id) || /^-+$/.test(id)) continue;
    if (second && second !== '?' && !/^:?-+:?$/.test(second)) names.set(id, second);
  }
  return names;
}

function checkIds(ids, file) {
  const known = new Set(state.data.dishes.map((d) => d.id));
  for (const id of ids) {
    if (!known.has(id)) console.warn(`${file} lists "${id}", which is not in dishes.json.`);
  }
}

// The dishes on the cart's bamboos, in the order of tools/bamboo.md. Shown or
// hidden doesn't matter here; drinks never get a bamboo; the cap trims the rest.
function bambooDishes() {
  const limit = Number.isFinite(state.data.bamboo_limit) ? state.data.bamboo_limit : 7;
  const all = new Map(state.data.dishes.map((d) => [d.id, d]));
  const picked = [];
  for (const id of new Set(state.bambooIds)) {
    const dish = all.get(id);
    if (!dish) continue;
    if (dish.category === 'drink') console.warn(`"${id}" is a drink, and drinks never get a bamboo.`);
    else picked.push(dish);
  }
  if (picked.length > limit) console.warn(`tools/bamboo.md has ${picked.length} bamboos; only the first ${limit} show.`);
  return picked.slice(0, limit);
}

function buildGroups() {
  const cuisines = Array.isArray(state.data.cuisines) ? state.data.cuisines : [];
  const categories = Array.isArray(state.data.categories) ? state.data.categories : [];
  const courseRank = new Map(categories.map((c, i) => [c.id, i]));
  const rank = (dish) => (courseRank.has(dish.category) ? courseRank.get(dish.category) : categories.length);

  const groups = cuisines.map((c) => ({ id: c.id, label: c.label, dishes: [], photos: [] }));
  const byId = new Map(groups.map((g) => [g.id, g]));
  const more = { id: 'more', label: 'More', dishes: [], photos: [] };

  for (const dish of state.dishes) {
    const group = dish.cuisine != null ? byId.get(dish.cuisine) : null;
    if (dish.cuisine != null && !group) {
      console.warn(`"${dish.id}" has cuisine "${dish.cuisine}", which is not in the cuisines list. Showing it under More.`);
    }
    (group || more).dishes.push(dish);
  }

  return [...groups, more]
    .filter((g) => g.dishes.length)
    .map((g) => ({ ...g, dishes: g.dishes.slice().sort((a, b) => rank(a) - rank(b)) }));
}

/* ---------- small copy ---------- */

function fillCopy() {
  for (const node of $$('[data-site-title]')) node.textContent = state.site;
  for (const node of $$('[data-copy]')) node.textContent = COPY[node.dataset.copy] || '';
}

/* ---------- cart ---------- */

function renderCart() {
  $('#bamboos').replaceChildren(...bambooDishes().map((dish) => {
    const name = state.bambooNames.get(dish.id);
    const face = name
      ? el('span', { class: 'bamboo-label', lang: altLang(dish, name) }, name)
      : el('span', { class: 'bamboo-placeholder' }, el('span'), el('span'), el('span'));
    // A hidden dish keeps its bamboo, but there is no menu entry to link to.
    const shown = state.byId.has(dish.id);

    return el('li', { class: 'bamboo' },
      el(shown ? 'a' : 'span', { class: 'bamboo-link', href: shown ? menuHref(dish.id) : null, 'aria-label': shown ? dish.name : null },
        el('span', { class: 'bamboo-hook', 'aria-hidden': 'true' }),
        el('span', { class: 'plaque', 'aria-hidden': 'true' }, face),
        // English tag: a separate element, easy to drop once Chinese labels are in.
        el('span', { class: 'bamboo-tag' }, dish.name)));
  }));
}

/* ---------- menu ---------- */

function renderMenu() {
  $('#menu-list').replaceChildren(...state.groups.map((group) =>
    el('section', { class: 'menu-section', 'data-cuisine': group.id, 'aria-labelledby': `cuisine-${group.id}` },
      el('h2', { class: 'course-heading', id: `cuisine-${group.id}` }, group.label),
      el('p', { class: 'copy-slot', 'data-copy-section': group.id }, COPY.sections[group.id] || ''),
      el('div', { class: 'photo-strip', hidden: true }),
      el('ul', { class: 'dish-list', role: 'list' }, group.dishes.map(dishItem)))));
}

function dishItem(dish) {
  return el('li', { class: 'dish', id: `dish-${dish.id}`, 'data-id': dish.id, tabindex: '-1' },
    el('h3', { class: 'dish-name' },
      dish.name,
      state.bambooNames.has(dish.id)
        ? el('span', { class: 'dish-alt', lang: altLang(dish, state.bambooNames.get(dish.id)) }, state.bambooNames.get(dish.id))
        : null,
      el('span', { class: 'photo-mark', hidden: true }, el('span', { class: 'sr-only' }, ' (has a photo)'))),
    dish.description ? el('p', { class: 'dish-desc' }, dish.description) : null,
    el('a', { class: 'dish-request', href: requestHref(dish.id), 'aria-label': `Request ${dish.name}` }, 'Request this'));
}

// Runs the first time the menu opens, so the landing page never asks for
// photo files that may not exist yet.
async function startMenuPhotos() {
  if (state.menuPhotosStarted) return;
  state.menuPhotosStarted = true;

  await Promise.all(state.dishes.map(async (dish) => {
    const ok = await loadablePhotos(dish.photos);
    if (ok.length) state.photosOf.set(dish.id, ok);
  }));
  if (!state.photosOf.size) return; // stays a single centred column

  for (const id of state.photosOf.keys()) {
    const mark = $('.photo-mark', document.getElementById(`dish-${id}`));
    if (mark) mark.hidden = false;
  }

  for (const group of state.groups) {
    group.photos = group.dishes.flatMap((dish) =>
      (state.photosOf.get(dish.id) || []).map((src) => ({ src, dish })));
    const section = $(`.menu-section[data-cuisine="${group.id}"]`);
    const strip = $('.photo-strip', section);
    if (group.photos.length) {
      strip.replaceChildren(...group.photos.map((p) => photo(p.src, p.dish.name, 'strip-photo')));
      strip.hidden = false;
    }
  }

  $('#menu-grid').classList.remove('menu--no-photos');
  setupPanel();
}

function setupPanel() {
  const img = $('#panel-img');
  const caption = $('#panel-caption');
  const thumbs = $('#panel-thumbs');
  let sectionSet = [];
  let shownKey = null;

  img.addEventListener('error', () => { img.hidden = true; });

  const show = (set) => {
    const key = set.map((p) => p.src).join('|');
    if (key === shownKey) return;
    shownKey = key;
    if (!set.length) {
      img.hidden = true;
      img.removeAttribute('src');
      caption.textContent = '';
      thumbs.replaceChildren();
      return;
    }
    img.src = set[0].src;
    img.alt = '';
    img.hidden = false;
    caption.textContent = set[0].dish.name;
    thumbs.replaceChildren(...set.slice(1, 5).map((p) => photo(p.src, '', '')));
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const group = state.groups.find((g) => g.id === entry.target.dataset.cuisine);
      sectionSet = group ? group.photos : [];
      show(sectionSet);
    }
  }, { rootMargin: '-35% 0px -60% 0px' });
  for (const section of $$('.menu-section')) observer.observe(section);

  const list = $('#menu-list');
  const onDish = (event) => {
    const item = event.target.closest('.dish');
    if (!item) return;
    const paths = state.photosOf.get(item.dataset.id);
    if (paths) show(paths.map((src) => ({ src, dish: state.byId.get(item.dataset.id) })));
  };
  list.addEventListener('mouseover', onDish);
  list.addEventListener('focusin', onDish);
  list.addEventListener('mouseleave', () => show(sectionSet));
}

function focusDish(id) {
  const item = document.getElementById(`dish-${id}`);
  if (!item) return;
  requestAnimationFrame(() => {
    item.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    item.focus({ preventScroll: true });
    item.classList.add('is-highlight');
    clearTimeout(item.highlightTimer);
    item.highlightTimer = setTimeout(() => item.classList.remove('is-highlight'), 2200);
  });
}

/* ---------- gallery ---------- */

async function renderGallery() {
  const allIds = new Set(state.data.dishes.map((d) => d.id));
  const entries = (Array.isArray(state.data.gallery) ? state.data.gallery : []).filter((entry) => {
    if (!allIds.has(entry.dish)) {
      console.warn(`Gallery entry ${entry.src} points to "${entry.dish}", which is not in dishes.json.`);
      return false;
    }
    return state.byId.has(entry.dish); // skip photos of hidden dishes
  });

  const ok = await Promise.all(entries.map((entry) => loadable(entry.src)));
  const items = entries.filter((_, i) => ok[i]);
  const grid = $('#gallery-grid');

  grid.replaceChildren(...items.map((entry) => {
    const dish = state.byId.get(entry.dish);
    return el('figure', { class: 'gallery-item' },
      el('button', {
        class: 'gallery-open',
        type: 'button',
        'aria-label': `Enlarge photo of ${dish.name}`,
        onclick: () => openLightbox(entry.src, dish),
      }, photo(entry.src, dish.name, '')),
      el('figcaption', {}, el('a', { href: menuHref(dish.id) }, dish.name)));
  }));
  grid.hidden = items.length === 0;
}

function openLightbox(src, dish) {
  const dialog = $('#lightbox');
  const img = $('#lightbox-img');
  img.src = src;
  img.alt = dish.name;
  const link = $('#lightbox-link');
  link.textContent = dish.name;
  link.href = menuHref(dish.id);
  dialog.showModal();
}

function setupLightbox() {
  const dialog = $('#lightbox');
  // Click on the dark backdrop closes it. Escape is built into <dialog>.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/* ---------- request form ---------- */

function renderRequest() {
  const select = $('#f-dish');
  select.replaceChildren(
    el('option', { value: '' }, 'No particular dish'),
    ...state.groups.map((group) =>
      el('optgroup', { label: group.label },
        group.dishes.map((dish) => el('option', { value: dish.name, 'data-id': dish.id }, dish.name)))),
    el('option', { value: NOT_ON_MENU, 'data-id': 'other' }, NOT_ON_MENU));

  const form = $('#request-form');
  const status = $('#form-status');
  const submit = $('#f-submit');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const payload = {};
    for (const [key, value] of new FormData(form).entries()) {
      if (key === 'botcheck') continue;
      const text = typeof value === 'string' ? value.trim() : value;
      if (text !== '') payload[key] = text;
    }
    payload.botcheck = form.elements.botcheck.checked;

    submit.disabled = true;
    submit.textContent = 'Sending…';
    status.textContent = '';
    delete status.dataset.state;

    try {
      const res = await fetch(WEB3FORMS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) throw new Error(result.message || `HTTP ${res.status}`);
      form.reset();
      status.dataset.state = 'success';
      status.textContent = 'Thank you. Your request is in.';
    } catch (err) {
      console.warn('Request form:', err.message);
      status.dataset.state = 'error';
      status.textContent = 'That didn’t go through. Please check your connection and try again.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Send request';
    }
  });
}

function preselectDish(id) {
  const option = $$('#f-dish option').find((o) => o.dataset.id === id);
  if (option) option.selected = true;
}

/* ---------- routing ---------- */

function parseHash() {
  const [view, ...rest] = location.hash.replace(/^#/, '').split('/');
  let arg = rest.join('/');
  try { arg = decodeURIComponent(arg); } catch { arg = ''; }
  return { view, arg };
}

function route() {
  let { view, arg } = parseHash();
  if (!VIEWS.includes(view)) {
    history.replaceState(null, '', `${location.pathname}${location.search}#cart`);
    view = 'cart';
    arg = '';
  }

  const dialog = $('#lightbox');
  if (dialog.open) dialog.close();

  for (const section of $$('[data-view]', $('main'))) section.hidden = section.dataset.view !== view;
  document.body.dataset.view = view;
  for (const link of $$('[data-nav]')) {
    if (link.dataset.nav === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = VIEW_TITLES[view] ? `${VIEW_TITLES[view]} · ${state.site}` : state.site;

  if (view === 'menu') startMenuPhotos();
  if (view === 'request' && arg) preselectDish(arg);

  if (view === 'menu' && arg && state.byId.has(arg)) {
    focusDish(arg);
  } else {
    window.scrollTo(0, 0);
    if (!state.firstRoute) {
      const heading = $(`[data-view="${view}"] h1`);
      if (heading) heading.focus({ preventScroll: true });
    }
  }
  state.firstRoute = false;
}

/* ---------- start ---------- */

async function init() {
  try {
    state.data = await getJSON('dishes.json');
  } catch (err) {
    console.error('Could not load the menu data.', err);
    for (const section of $$('[data-view]', $('main'))) section.hidden = true;
    const box = $('#load-error');
    box.textContent = 'The menu didn’t load. Please refresh the page in a moment.';
    box.hidden = false;
    return;
  }

  // Each file is optional: without bamboo.md there are no bamboos, without
  // bamboo-names.md no Chinese or Japanese names, without toggle.md every dish shows.
  const [bamboos, names, toggle] = await Promise.allSettled(
    ['tools/bamboo.md', 'tools/bamboo-names.md', 'tools/toggle.md'].map(getText));
  if (bamboos.status === 'fulfilled') state.bambooIds = idsUnder(bamboos.value, 'On the bamboos');
  else console.warn('Could not load tools/bamboo.md, so the cart has no bamboos.', bamboos.reason);
  if (names.status === 'fulfilled') state.bambooNames = readBambooNames(names.value);
  else console.warn('Could not load tools/bamboo-names.md, so no bamboo names show.', names.reason);
  if (toggle.status === 'fulfilled') state.hiddenIds = new Set(idsUnder(toggle.value, 'Off'));
  else console.warn('Could not load tools/toggle.md, so every dish is shown.', toggle.reason);
  checkIds(state.bambooIds, 'tools/bamboo.md');
  checkIds(state.bambooNames.keys(), 'tools/bamboo-names.md');
  checkIds(state.hiddenIds, 'tools/toggle.md');

  if (state.data.site) state.site = state.data.site;
  state.dishes = state.data.dishes.filter((dish) => !state.hiddenIds.has(dish.id));
  state.byId = new Map(state.dishes.map((d) => [d.id, d]));
  state.groups = buildGroups();

  fillCopy();
  renderCart();
  renderMenu();
  renderRequest();
  setupLightbox();
  renderGallery();

  window.addEventListener('hashchange', route);
  route();
}

init();
