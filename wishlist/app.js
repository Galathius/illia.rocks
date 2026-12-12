import { API_BASE, readCodeFromHash, readHashParam, safeHref, bannerFor, reservationBanner, itemFingerprint, api } from './lib.js';
import { store, el, rock, toast, sheet, confirmSheet, shareLink, screen } from './ui.js';

const BASE = API_BASE(location.hostname);
const root = document.getElementById('app');

// Saved reservations: { [itemId]: { token, title, fp } } — fp is the item as the guest last saw it.
function loadMine() {
  const raw = store.json('wl.reservations', {});
  const out = {};
  for (const [id, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[id] = { token: v, title: '' };
    else if (v && typeof v.token === 'string') out[id] = { token: v.token, title: String(v.title ?? ''), fp: v.fp };
  }
  return out;
}
const saveMine = (mine) => store.set('wl.reservations', JSON.stringify(mine));

const state = {
  code: null,
  admin: false, // owner's device: never show reservations
  items: [],
  mine: {},
  states: {}, // itemId -> reservation state for own tokens
  banners: [],
};

function reservationUrl(token) {
  const u = new URL(location.href);
  u.hash = `r=${encodeURIComponent(token)}&k=${encodeURIComponent(state.code)}`;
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

const showLocked = () =>
  showNotice('Это закрытый вишлист', 'Попроси у Ильи правильную ссылку.');

const showUnavailable = () =>
  showNotice('Список сейчас недоступен', 'Загляни позже.',
    el('button', { class: 'btn', text: 'Попробовать ещё раз', onclick: () => load() }));

function picture(item) {
  const src = safeHref(item.imageUrl);
  if (!src) return el('div', { class: 'pic empty' }, rock());
  const wrap = el('div', { class: 'pic' });
  const img = el('img', {
    class: 'photo',
    src,
    alt: '',
    loading: 'lazy',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
  });
  img.addEventListener('error', () => {
    wrap.classList.add('empty');
    wrap.replaceChildren(rock());
  });
  wrap.append(img);
  return wrap;
}

function actionsFor(item) {
  const shop = safeHref(item.url);
  const shopLink = shop && el('a', { class: 'shop', href: shop, target: '_blank', rel: 'noopener noreferrer', text: 'В магазин ↗' });

  let main;
  if (item.multi) {
    main = el('span', { class: 'state state-quiet', text: 'можно дарить многим' });
  } else if (state.admin) {
    main = el('span', { class: 'state state-quiet', text: 'это видят только гости' });
  } else if (state.mine[item.id] && item.reserved) {
    main = el('span', { class: 'actions-mine' },
      el('span', { class: 'state state-mine', text: 'Ты даришь · ' }),
      el('button', { class: 'linkish', text: 'отменить', onclick: () => cancel(item) }),
    );
  } else if (item.reserved) {
    main = el('span', { class: 'state state-taken', text: 'уже дарят' });
  } else {
    main = el('button', { class: 'btn btn-primary btn-give', text: 'Подарю это', onclick: () => reserve(item) });
  }
  return el('div', { class: 'actions' }, main, shopLink);
}

function card(item) {
  return el('li', { class: 'card' },
    picture(item),
    el('div', { class: 'card-body' },
      item.priority === 'high' && el('div', { class: 'badges' }, el('span', { class: 'badge badge-high', text: 'очень хочу' })),
      el('h2', { text: item.title }),
      item.price && el('p', { class: 'price', text: item.price }),
      item.note && el('p', { class: 'note', text: item.note }),
      actionsFor(item),
    ),
  );
}

function render() {
  const items = [...state.items].sort(
    (a, b) => (b.priority === 'high') - (a.priority === 'high'),
  );
  const intro = state.admin
    ? 'Это твой список. Брони тут не видны — чтобы не испортить сюрприз.'
    : 'Нажми «Подарю это», чтобы никто не купил то же самое. Другие гости увидят, что вещь уже дарят. Илья не увидит.';
  screen(root,
    el('header', { class: 'head' },
      el('h1', { text: 'Вишлист Ильи' }),
      el('p', { text: intro }),
      state.admin && el('div', { class: 'row' }, el('a', { class: 'btn btn-small', href: '#admin', text: 'Управлять списком' })),
    ),
    state.banners.length > 0 && el('div', { class: 'banners' },
      state.banners.map((b) => el('div', { class: 'banner', role: 'alert' },
        el('p', {}, b.title && el('strong', { text: `«${b.title}»` }), b.text),
        el('button', { class: 'linkish', text: 'Понятно', onclick: () => dismissBanner(b) }),
      )),
    ),
    items.length
      ? el('ul', { class: 'grid' }, items.map(card))
      : el('p', { class: 'empty-list', text: 'Список пока пуст. Загляни позже.' }),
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
  const { status, data } = await api(BASE, '/api/items', { code: state.code });
  if (status === 403) return showLocked();
  if (status !== 200 || !data || !Array.isArray(data.items)) return showUnavailable();
  state.items = data.items;
  if (!state.admin) await checkMine();
  render();
}

// Asks the API about each saved reservation and turns trouble into banners.
async function checkMine() {
  const mine = loadMine();
  const present = new Set(state.items.map((i) => String(i.id)));
  const banners = [];
  await Promise.all(Object.entries(mine).map(async ([id, entry]) => {
    const { status, data } = await api(BASE, `/api/reservations/${encodeURIComponent(entry.token)}`, { code: state.code });
    if (status === 200 && data) {
      entry.title = data.item?.title ?? entry.title;
      state.states[id] = data.state;
      const text = reservationBanner(data.state, entry.fp, data.item);
      if (text) banners.push({ id, title: entry.title, text, fp: data.state === 'changed' ? itemFingerprint(data.item) : null });
      if (data.state === 'received') delete mine[id];
    } else if (status === 404) {
      // Item deleted → warn. Item still listed → the owner cleared the reservation; just forget it.
      if (!present.has(id)) banners.push({ id, title: entry.title, text: bannerFor('gone') });
      delete mine[id];
    }
  }));
  saveMine(mine);
  state.mine = mine;
  state.banners = banners;
}

async function reserve(item) {
  const ok = await confirmSheet({
    title: 'Забронировать?',
    text: `«${item.title}». Другие увидят, что вещь уже дарят. Илья не увидит.`,
    yes: 'Да, я дарю',
  });
  if (!ok) return;
  const { status, data } = await api(BASE, `/api/items/${item.id}/reserve`, { method: 'POST', code: state.code });
  if (status === 201 && data?.token) {
    state.mine[item.id] = { token: data.token, title: item.title, fp: itemFingerprint(item) };
    saveMine(state.mine);
    await load();
    return afterReserve(item, data.token);
  }
  if (status === 409) toast('Кто-то только что забронировал');
  else if (status === 404) toast('Эту вещь только что убрали');
  else if (status === 403) return showLocked();
  else toast('Не получилось, попробуй ещё раз');
  await load();
}

function afterReserve(item, token) {
  const url = reservationUrl(token);
  return sheet((close) =>
    el('div', { class: 'sheet-body' },
      el('h2', { class: 'sheet-title', text: 'Готово, ты даришь' }),
      el('p', { text: `«${item.title}». Сохрани ссылку на бронь: по ней можно проверить или отменить бронь с любого устройства, даже если браузер всё забудет.` }),
      el('input', { class: 'share-url', value: url, readOnly: true, 'aria-label': 'Ссылка на бронь', onfocus: (e) => e.target.select() }),
      el('div', { class: 'sheet-actions' },
        el('button', {
          class: 'btn btn-primary',
          text: 'Сохранить ссылку на бронь',
          onclick: () => shareLink({ title: 'Моя бронь в вишлисте Ильи', text: item.title, url }),
        }),
        el('button', { class: 'btn', text: 'Готово', onclick: () => close() }),
      ),
    ),
  );
}

async function cancel(item) {
  const entry = state.mine[item.id];
  if (!entry) return;
  const ok = await confirmSheet({
    title: 'Отменить бронь?',
    text: `«${item.title}» снова станет свободной.`,
    yes: 'Отменить бронь',
    no: 'Оставить',
    danger: true,
  });
  if (!ok) return;
  const { status } = await api(BASE, `/api/reservations/${encodeURIComponent(entry.token)}`, {
    method: 'DELETE',
    code: state.code,
  });
  if (status === 204 || status === 404) {
    delete state.mine[item.id];
    saveMine(state.mine);
    toast(status === 204 ? 'Бронь снята' : 'Брони уже нет');
  } else if (status === 403) {
    return showLocked();
  } else {
    toast('Не получилось, попробуй ещё раз');
  }
  await load();
}

// Opening a saved reservation link (#r=<token>&k=<code>) makes that reservation ours on this device.
async function adoptReservation(token) {
  const { status, data } = await api(BASE, `/api/reservations/${encodeURIComponent(token)}`, { code: state.code });
  if (status === 200 && data?.item) {
    const mine = loadMine();
    mine[data.item.id] = { token, title: data.item.title, fp: itemFingerprint(data.item) };
    saveMine(mine);
  } else if (status === 404) {
    toast('Этой брони больше нет');
  }
}

async function main() {
  const hash = location.hash;
  if (/^#admin\b/.test(hash)) {
    const { startAdmin } = await import('./admin.js');
    return startAdmin(root);
  }

  const fromHash = readCodeFromHash(hash);
  if (fromHash) store.set('wl.code', fromHash);
  state.code = fromHash || store.get('wl.code');
  // wl.owner survives a rejected token, so a 401 never turns reservations back on.
  state.admin = Boolean(store.get('wl.admin') || store.get('wl.owner'));

  if (!state.code) return showLocked();
  // Keep the code in the address bar so "Add to Home Screen" and copied links carry it.
  const clean = `#k=${encodeURIComponent(state.code)}`;
  if (hash !== clean) history.replaceState(null, '', location.pathname + location.search + clean);

  const token = readHashParam(hash, 'r');
  if (token && !state.admin) await adoptReservation(token);
  await load();
}

window.addEventListener('hashchange', () => location.reload());
main();
