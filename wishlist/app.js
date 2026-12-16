import { API_BASE, readHashParam, hasHashFlag, priceLine, orderItems, itemStatus, initialOf, recentPicks, safeHref, bannerFor, reservationBanner, itemFingerprint, api } from './lib.js';
import { store, el, rock, toast, sheet, confirmSheet, shareLink, screen } from './ui.js';
import { t, pickLang, quote, itemTitle, itemNote } from './i18n.js';

const BASE = API_BASE(location.hostname);
const root = document.getElementById('app');

// Saved reservations: { [itemId]: { token, title, fp, at } } — fp is the item as the guest last saw it,
// at is when this device reserved it.
function loadMine() {
  const raw = store.json('wl.reservations', {});
  const out = {};
  for (const [id, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[id] = { token: v, title: '' };
    else if (v && typeof v.token === 'string') out[id] = { token: v.token, title: String(v.title ?? ''), fp: v.fp, at: v.at };
  }
  return out;
}
const saveMine = (mine) => store.set('wl.reservations', JSON.stringify(mine));

const state = {
  lang: 'ru',
  friends: false, // opened via #friends: also show friends-only items
  onlyFree: false, // the «Свободные» filter
  rates: null, // exchange rates from the API, for showing prices in four currencies
  items: [],
  mine: {},
  states: {}, // itemId -> reservation state for own tokens
  banners: [],
};

function reservationUrl(token) {
  const u = new URL(location.href);
  u.hash = `${state.friends ? 'friends&' : ''}r=${encodeURIComponent(token)}`;
  return u.href;
}

function showNotice(title, text, action) {
  screen(root,
    el('section', { class: 'notice' },
      rock(),
      el('h1', { text: title }),
      text && el('p', { text }),
      action,
    ),
  );
}

const L = (key, vars) => t(state.lang, key, vars);
const Q = (s) => quote(state.lang, s);
const share = (url, item) => shareLink({ title: L('shareTitle'), text: itemTitle(item, state.lang), url, copied: L('copied'), prompt: L('copyPrompt') });

const showUnavailable = () =>
  showNotice(L('unavailableTitle'), L('unavailableText'),
    el('button', { class: 'btn', text: L('retry'), onclick: () => load() }));

const TILES = ['tile-sun', 'tile-bow', 'tile-stone'];

// Square picture: the photo, or a big first letter on a coloured tile. A taken item gets a rock on top.
function thumb(item, size) {
  const status = itemStatus(item, state.mine);
  const wrap = el('div', { class: `thumb thumb-${size}` });
  const tile = () => el('span', {
    class: `tile ${TILES[item.id % TILES.length]}${item.emoji ? ' tile-emoji' : ''}`,
    'aria-hidden': 'true',
    text: item.emoji || initialOf(itemTitle(item, state.lang)),
  });
  const src = safeHref(item.imageUrl);
  if (src) {
    const img = el('img', { class: 'photo', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.replaceWith(tile()));
    wrap.append(img);
  } else {
    wrap.append(tile());
  }
  if (status === 'taken') wrap.append(rock('rock-on'));
  return wrap;
}

function statusLine(item) {
  switch (itemStatus(item, state.mine)) {
    case 'mine': return el('span', { class: 'chip chip-mine', text: L('mine') });
    case 'taken': return el('span', { class: 'chip chip-taken', text: L('taken') });
    case 'multi': return el('span', { class: 'state-quiet', text: L('multi') });
    default: return el('button', {
      class: 'btn btn-outline btn-small',
      text: L('give'),
      // Opens the details first, so nothing in the note is missed before reserving.
      onclick: (e) => { e.stopPropagation(); details(item); },
    });
  }
}

function row(item) {
  const status = itemStatus(item, state.mine);
  const price = priceLine(item, state.rates, state.lang);
  const note = itemNote(item, state.lang);
  return el('li', { class: `row is-${status}`, onclick: (e) => { if (!e.target.closest('button, a')) details(item); } },
    thumb(item, 'small'),
    el('div', { class: 'row-text' },
      el('h2', { class: 'row-title' },
        item.priority === 'high' && el('span', { class: 'want', text: L('want') }),
        el('button', { class: 'title-btn', text: itemTitle(item, state.lang), onclick: () => details(item) }),
      ),
      price && el('p', { class: 'price', text: price }),
      note && el('p', { class: 'row-note', text: note }),
      el('div', { class: 'row-status' }, statusLine(item)),
    ),
  );
}

// Bottom sheet with everything about one item and the main action.
function details(item) {
  const status = itemStatus(item, state.mine);
  const shop = safeHref(item.url);
  const price = priceLine(item, state.rates, state.lang);
  const note = itemNote(item, state.lang);
  return sheet((close) => {
    const act = (fn) => () => { close(); fn(); };
    let actions;
    if (status === 'free') {
      actions = [
        el('button', { class: 'btn btn-primary', text: L('giveLong'), onclick: act(() => reserve(item, { confirmed: true })) }),
        el('p', { class: 'hint', text: L('giveHint') }),
      ];
    } else if (status === 'mine') {
      actions = [
        el('p', { class: 'chip chip-mine', text: L('mine') }),
        el('button', { class: 'btn', text: L('resLink'), onclick: () => share(reservationUrl(state.mine[item.id].token), item) }),
        el('button', { class: 'btn btn-outline-danger', text: L('cancelRes'), onclick: act(() => cancel(item)) }),
      ];
    } else if (status === 'taken') {
      actions = [el('p', { class: 'chip chip-taken', text: L('taken') }), el('p', { class: 'state-quiet', text: L('takenLong') })];
    } else {
      actions = [el('p', { class: 'state-quiet', text: L('multiLong') })];
    }
    return el('div', { class: 'sheet-body details' },
      thumb(item, 'large'),
      item.priority === 'high' && el('span', { class: 'want', text: L('want') }),
      el('h2', { class: 'details-title', text: itemTitle(item, state.lang) }),
      price && el('p', { class: 'price', text: price }),
      note && el('p', { class: 'note', text: note }),
      shop && el('a', { class: 'shop', href: shop, target: '_blank', rel: 'noopener noreferrer', text: L('openShop', { host: new URL(shop).hostname.replace(/^www\./, '') }) }),
      el('div', { class: 'sheet-actions' }, actions),
    );
  });
}

function applyLang(lang) {
  state.lang = lang;
  document.documentElement.lang = lang;
  document.title = t(lang, 'pageTitle');
}

function setLang(lang) {
  if (lang === state.lang) return;
  store.set('wl.lang', lang);
  applyLang(lang);
  render();
  // render() replaces the whole tree; keep keyboard focus on the switch.
  root.querySelector('.segs-lang [aria-pressed="true"]')?.focus();
}

function render() {
  const ordered = orderItems(state.items, state.mine);
  const freeCount = ordered.filter((i) => ['free', 'multi'].includes(itemStatus(i, state.mine))).length;
  const shown = state.onlyFree ? ordered.filter((i) => ['free', 'multi'].includes(itemStatus(i, state.mine))) : ordered;
  const n = state.items.length;
  const tab = (label, count, only) => el('button', {
    class: `seg${state.onlyFree === only ? ' is-on' : ''}`,
    'aria-pressed': String(state.onlyFree === only),
    onclick: () => { state.onlyFree = only; render(); },
  }, label, el('span', { class: 'seg-count', text: String(count) }));
  const langTab = (lang) => el('button', {
    class: `seg${state.lang === lang ? ' is-on' : ''}`,
    lang,
    'aria-pressed': String(state.lang === lang),
    onclick: () => setLang(lang),
  }, lang.toUpperCase());

  screen(root,
    el('header', { class: 'head' },
      el('div', { class: 'head-top' },
        el('h1', { text: L('pageTitle') }),
        el('div', { class: 'segs segs-lang', role: 'group', 'aria-label': L('langLabel') }, langTab('ru'), langTab('en')),
      ),
      el('p', { text: L('intro', { count: L('count', { n }) }) }),
    ),
    state.banners.length > 0 && el('div', { class: 'banners' },
      state.banners.map((b) => el('div', { class: 'banner', role: 'alert' },
        el('p', {}, b.title && el('strong', { text: Q(b.title) }), b.text),
        el('button', { class: 'linkish', text: L('gotIt'), onclick: () => dismissBanner(b) }),
      )),
    ),
    n > 0 && el('div', { class: 'segs', role: 'group', 'aria-label': L('filterLabel') },
      tab(L('all'), n, false),
      tab(L('free'), freeCount, true),
    ),
    shown.length
      ? el('ul', { class: 'list' }, shown.map(row))
      : el('p', { class: 'empty-list', text: n ? L('emptyFree') : L('empty') }),
    el('footer', { class: 'foot' }, el('a', { href: 'https://illia.rocks/', text: 'illia.rocks' })),
  );
}

function dismissBanner(b) {
  state.banners = state.banners.filter((x) => x !== b);
  // Remember the acknowledged version so the same change doesn't nag on every visit.
  if (b.fp && state.mine[b.id]) {
    state.mine[b.id].fp = b.fp;
    saveMine(state.mine);
  }
  render();
}

async function load() {
  const { status, data } = await api(BASE, state.friends ? '/api/items?for=friends' : '/api/items');
  if (status !== 200 || !data || !Array.isArray(data.items)) return showUnavailable();
  state.items = data.items;
  state.rates = data.rates ?? null;
  await checkMine();
  render();
  loadedAt = Date.now();
}

// A tab left open for a while shows a stale list: re-read it on return, unless a sheet is open.
const STALE_MS = 2 * 60e3;
let loadedAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || Date.now() - loadedAt < STALE_MS) return;
  if (document.querySelector('dialog[open]')) return;
  load();
});

// Asks the API about each saved reservation and turns trouble into banners.
async function checkMine() {
  const mine = loadMine();
  const present = new Set(state.items.map((i) => String(i.id)));
  const banners = [];
  await Promise.all(Object.entries(mine).map(async ([id, entry]) => {
    const { status, data } = await api(BASE, `/api/reservations/${encodeURIComponent(entry.token)}`);
    if (status === 200 && data) {
      entry.title = data.item?.title ?? entry.title;
      state.states[id] = data.state;
      const text = reservationBanner(data.state, entry.fp, data.item, state.lang);
      if (text) banners.push({ id, title: entry.title, text, fp: data.state === 'changed' ? itemFingerprint(data.item) : null });
      if (data.state === 'received') delete mine[id];
    } else if (status === 404) {
      // Item deleted → warn. Item still listed → the owner cleared the reservation; just forget it.
      if (!present.has(id)) banners.push({ id, title: entry.title, text: bannerFor('gone', state.lang) });
      delete mine[id];
    }
  }));
  saveMine(mine);
  state.mine = mine;
  state.banners = banners;
}

async function reserve(item, { confirmed = false } = {}) {
  if (!confirmed) {
    const ok = await confirmSheet({
      title: L('confirmTitle'),
      text: L('confirmText', { title: Q(itemTitle(item, state.lang)) }),
      yes: L('confirmYes'),
      no: L('cancel'),
    });
    if (!ok) return;
  }
  // Asking twice is fine; picking half the list by accident is not. Only this season's picks count.
  const recent = recentPicks(state.mine, Date.now(), item.id);
  if (recent.length) {
    const names = recent.map((e) => Q(e.title)).join(', ');
    const more = await confirmSheet({
      title: L('moreTitle'),
      text: L('moreText', { names, title: Q(itemTitle(item, state.lang)) }),
      yes: L('moreYes'),
      no: L('moreNo'),
    });
    if (!more) return;
  }
  const { status, data } = await api(BASE, `/api/items/${item.id}/reserve`, { method: 'POST' });
  if (status === 201 && data?.token) {
    state.mine[item.id] = { token: data.token, title: item.title, fp: itemFingerprint(item), at: Date.now() };
    saveMine(state.mine);
    await load();
    return afterReserve(item, data.token);
  }
  if (status === 409) toast(L('racedTaken'));
  else if (status === 404) toast(L('racedGone'));
  else toast(L('failed'));
  await load();
}

function afterReserve(item, token) {
  const url = reservationUrl(token);
  return sheet((close) =>
    el('div', { class: 'sheet-body' },
      el('h2', { class: 'sheet-title', text: L('doneTitle') }),
      el('p', { text: L('doneText', { title: Q(itemTitle(item, state.lang)) }) }),
      el('input', { class: 'share-url', value: url, readOnly: true, 'aria-label': L('resLink'), onfocus: (e) => e.target.select() }),
      el('div', { class: 'sheet-actions' },
        el('button', { class: 'btn btn-primary', text: L('saveLink'), onclick: () => share(url, item) }),
        el('button', { class: 'btn', text: L('done'), onclick: () => close() }),
      ),
    ),
  );
}

async function cancel(item) {
  const entry = state.mine[item.id];
  if (!entry) return;
  const ok = await confirmSheet({
    title: L('cancelTitle'),
    text: L('cancelText', { title: Q(itemTitle(item, state.lang)) }),
    yes: L('cancelRes'),
    no: L('keep'),
    danger: true,
  });
  if (!ok) return;
  const { status } = await api(BASE, `/api/reservations/${encodeURIComponent(entry.token)}`, {
    method: 'DELETE',
  });
  if (status === 204 || status === 404) {
    delete state.mine[item.id];
    saveMine(state.mine);
    toast(status === 204 ? L('cancelled') : L('alreadyGone'));
  } else {
    toast(L('failed'));
  }
  await load();
}

// Opening a saved reservation link (#r=<token>) makes that reservation ours on this device.
async function adoptReservation(token) {
  const { status, data } = await api(BASE, `/api/reservations/${encodeURIComponent(token)}`);
  if (status === 200 && data?.item) {
    const mine = loadMine();
    mine[data.item.id] = { token, title: data.item.title, fp: itemFingerprint(data.item), at: Date.now() };
    saveMine(mine);
  } else if (status === 404) {
    toast(L('resGone'));
  }
}

async function main() {
  const hash = location.hash;
  for (const key of ['wl.code', 'wl.owner', 'wl.admin']) store.del(key); // leftovers of removed features
  applyLang(pickLang(navigator.languages, store.get('wl.lang')));

  // The friends link (#friends) is remembered on the device, so the home-screen icon keeps it.
  if (hasHashFlag(hash, 'friends')) store.set('wl.friends', '1');
  state.friends = Boolean(store.get('wl.friends'));

  const token = readHashParam(hash, 'r');
  // Clean address bar: #r= is one-shot, old #k= / #owner / #admin links just open the list; #friends stays.
  const clean = state.friends ? '#friends' : '';
  if (hash !== clean) history.replaceState(null, '', location.pathname + location.search + clean);
  if (token) await adoptReservation(token);
  await load();
}

window.addEventListener('hashchange', () => location.reload());
main();
