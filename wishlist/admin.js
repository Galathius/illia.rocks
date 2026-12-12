import { API_BASE, safeHref, api } from './lib.js';
import { store, el, rock, toast, sheet, confirmSheet, shareLink, screen } from './ui.js';

const BASE = API_BASE(location.hostname);
let root;
let token = null;
let items = [];
let guestCode = '';

// Every admin call goes through here: 401 → forget the token and ask again.
async function call(path, opts = {}) {
  const r = await api(BASE, path, { ...opts, token });
  if (r.status === 401) {
    store.del('wl.admin');
    token = null;
    askToken('Токен не подошёл. Введи ещё раз.');
    return null;
  }
  if (r.status === 0) {
    toast('Сервер недоступен, попробуй позже');
    return null;
  }
  return r;
}

function askToken(error) {
  const input = el('input', {
    class: 'field-input',
    type: 'password',
    name: 'token',
    autocomplete: 'current-password',
    autocapitalize: 'off',
    spellcheck: 'false',
    placeholder: 'Токен',
    'aria-label': 'Токен админа',
  });
  const msg = el('p', { class: 'form-error', text: error || '' });
  const form = el('form', { class: 'login', onsubmit: async (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) return;
    const r = await api(BASE, '/api/admin/items', { token: value });
    if (r.status === 200) {
      token = value;
      store.set('wl.admin', value);
      return show(r.data);
    }
    msg.textContent = r.status === 401 ? 'Неверный токен.' : 'Сервер недоступен, попробуй позже.';
  } },
    rock(),
    el('h1', { text: 'Вход для Ильи' }),
    input,
    el('button', { class: 'btn btn-primary', type: 'submit', text: 'Войти' }),
    msg,
    el('p', { class: 'hint', text: 'На iPhone Safari и иконка на главном экране хранят данные отдельно — введи токен в обоих.' }),
    el('a', { class: 'linkish', href: './', text: 'Открыть как гость' }),
  );
  screen(root, form);
  input.focus();
}

function guestLink() {
  const u = new URL('./', location.href);
  u.hash = `k=${encodeURIComponent(guestCode)}`;
  return u.href;
}

async function reload() {
  const r = await api(BASE, '/api/admin/items', { token });
  if (r.status === 200) return show(r.data);
  if (r.status === 401) {
    store.del('wl.admin');
    token = null;
    return askToken('Токен не подошёл. Введи ещё раз.');
  }
  screen(root,
    el('section', { class: 'notice' },
      rock(),
      el('h1', { text: 'Сервер недоступен' }),
      el('p', { text: 'Загляни позже.' }),
      el('button', { class: 'btn', text: 'Попробовать ещё раз', onclick: () => reload() }),
    ),
  );
}

function show(data) {
  store.set('wl.owner', '1');
  items = data.items;
  guestCode = data.guestCode;
  render();
}

function itemCard(item) {
  const img = safeHref(item.imageUrl);
  const pic = img
    ? el('div', { class: 'pic' }, el('img', { class: 'photo', src: img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer',
        onerror: (e) => e.target.replaceWith(rock()) }))
    : el('div', { class: 'pic empty' }, rock());
  const shop = safeHref(item.url);
  const received = item.status === 'received';
  return el('li', { class: `card${received ? ' is-received' : ''}` },
    pic,
    el('div', { class: 'card-body' },
      el('div', { class: 'badges' },
        received && el('span', { class: 'badge', text: 'получено' }),
        item.priority === 'high' && el('span', { class: 'badge badge-high', text: 'очень хочу' }),
        item.multi && el('span', { class: 'badge', text: 'бронировать не нужно' }),
      ),
      el('h2', { text: item.title }),
      item.price && el('p', { class: 'price', text: item.price }),
      item.note && el('p', { class: 'note', text: item.note }),
      shop && el('a', { class: 'shop', href: shop, target: '_blank', rel: 'noopener noreferrer', text: 'В магазин ↗' }),
      el('div', { class: 'actions admin-actions' },
        el('button', { class: 'btn btn-small', text: 'Изменить', onclick: () => editItem(item) }),
        el('button', {
          class: 'btn btn-small',
          text: received ? 'Вернуть в список' : 'Получил',
          onclick: () => setStatus(item, received ? 'active' : 'received'),
        }),
        !item.multi && !received && el('button', { class: 'btn btn-small', text: 'Снять бронь', onclick: () => clearReservation(item) }),
        el('button', { class: 'btn btn-small btn-danger', text: 'Удалить', onclick: () => removeItem(item) }),
      ),
    ),
  );
}

function render() {
  const active = items.filter((i) => i.status === 'active');
  const received = items.filter((i) => i.status === 'received');
  screen(root,
    el('header', { class: 'head' },
      el('h1', { text: 'Мой вишлист' }),
      el('p', { text: 'Брони здесь не видны — сюрприз не испортится.' }),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-primary', text: '+ Добавить', onclick: () => editItem(null) }),
        el('button', {
          class: 'btn',
          text: 'Поделиться ссылкой для гостей',
          onclick: () => shareLink({ title: 'Вишлист Ильи', text: 'Мой вишлист', url: guestLink() }),
        }),
      ),
    ),
    active.length
      ? el('ul', { class: 'grid' }, active.map(itemCard))
      : el('p', { class: 'empty-list', text: 'Пока пусто. Нажми «Добавить».' }),
    received.length > 0 && el('h2', { class: 'section-title', text: 'Получено' }),
    received.length > 0 && el('ul', { class: 'grid' }, received.map(itemCard)),
    el('footer', { class: 'foot admin-foot' },
      el('a', { class: 'linkish', href: guestLink(), text: 'Открыть как гость' }),
      el('button', { class: 'linkish', text: 'Сменить код', onclick: rotateCode }),
      el('button', { class: 'linkish', text: 'Выйти на этом устройстве', onclick: logout }),
    ),
  );
}

function field(label, input, extra) {
  return el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), input, extra);
}

async function editItem(item) {
  const v = item ?? { title: '', url: '', imageUrl: '', price: '', note: '', priority: 'normal', multi: false };
  const input = (name, value, attrs = {}) =>
    el('input', { class: 'field-input', name, value: value ?? '', autocomplete: 'off', ...attrs });
  const f = {
    url: input('url', v.url, { type: 'url', inputmode: 'url', placeholder: 'https://…', autocapitalize: 'off' }),
    title: input('title', v.title, { maxlength: '200', required: true }),
    price: input('price', v.price, { maxlength: '50', placeholder: 'например, 3 000 ₽' }),
    note: el('textarea', { class: 'field-input', name: 'note', rows: '3', maxlength: '1000', placeholder: 'Размер, цвет, что важно' }),
    imageUrl: input('imageUrl', v.imageUrl, { type: 'url', inputmode: 'url', placeholder: 'https://…/photo.jpg', autocapitalize: 'off' }),
    high: el('input', { type: 'checkbox', name: 'high', checked: v.priority === 'high' }),
    multi: el('input', { type: 'checkbox', name: 'multi', checked: Boolean(v.multi) }),
  };
  f.note.value = v.note ?? '';

  const preview = el('div', { class: 'img-preview' });
  const updatePreview = () => {
    const src = safeHref(f.imageUrl.value);
    preview.replaceChildren(
      src ? el('img', { src, alt: '', referrerpolicy: 'no-referrer', onerror: (e) => e.target.replaceWith(el('span', { text: 'Картинка не грузится' })) }) : rock(),
    );
  };
  f.imageUrl.addEventListener('input', updatePreview);
  updatePreview();

  const msg = el('p', { class: 'form-error' });
  const fetchBtn = el('button', { class: 'btn btn-small', type: 'button', text: 'Подтянуть' });
  fetchBtn.addEventListener('click', async () => {
    const url = f.url.value.trim();
    if (!safeHref(url)) {
      msg.textContent = 'Вставь ссылку, начинающуюся с https://';
      return;
    }
    fetchBtn.disabled = true;
    fetchBtn.textContent = 'Ищу…';
    const r = await call('/api/admin/preview', { method: 'POST', body: { url } });
    fetchBtn.disabled = false;
    fetchBtn.textContent = 'Подтянуть';
    if (!r) return;
    const { title, image } = r.status === 200 && r.data ? r.data : {};
    if (title) f.title.value = title.slice(0, 200);
    if (image) {
      f.imageUrl.value = image;
      updatePreview();
    }
    msg.textContent = title || image ? '' : 'Магазин не отдал данные — заполни руками';
  });

  const FIELD_NAMES = { title: 'название', url: 'ссылку', imageUrl: 'ссылку на картинку', price: 'цену', note: 'заметку' };

  await sheet((close) => {
    const form = el('form', { class: 'sheet-body item-form', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const body = {
        title: f.title.value.trim(),
        url: f.url.value.trim(),
        imageUrl: f.imageUrl.value.trim(),
        price: f.price.value.trim(),
        note: f.note.value.trim(),
        priority: f.high.checked ? 'high' : 'normal',
        multi: f.multi.checked,
      };
      if (!body.title) {
        msg.textContent = 'Нужно название';
        return f.title.focus();
      }
      const r = item
        ? await call(`/api/admin/items/${item.id}`, { method: 'PATCH', body })
        : await call('/api/admin/items', { method: 'POST', body });
      if (!r) return close();
      if (r.status === 200 || r.status === 201) {
        close();
        toast(item ? 'Сохранено' : 'Добавлено');
        return reload();
      }
      if (r.status === 400 && r.data?.field) {
        msg.textContent = `Проверь ${FIELD_NAMES[r.data.field] ?? r.data.field}`;
        f[r.data.field]?.focus();
      } else if (r.status === 404) {
        close();
        toast('Эту вещь уже удалили');
        reload();
      } else {
        msg.textContent = 'Не получилось сохранить';
      }
    } },
      el('h2', { class: 'sheet-title', text: item ? 'Изменить' : 'Новая вещь' }),
      field('Ссылка на товар', el('div', { class: 'field-row' }, f.url, fetchBtn)),
      field('Название', f.title),
      field('Цена', f.price),
      field('Заметка', f.note),
      field('Картинка (ссылка)', f.imageUrl, preview),
      el('label', { class: 'check' }, f.high, el('span', { text: 'Очень хочу' })),
      el('label', { class: 'check' }, f.multi, el('span', { text: 'Бронировать не нужно (можно дарить многим)' })),
      msg,
      el('div', { class: 'sheet-actions' },
        el('button', { class: 'btn btn-primary', type: 'submit', text: item ? 'Сохранить' : 'Добавить' }),
        el('button', { class: 'btn', type: 'button', text: 'Отмена', onclick: () => close() }),
      ),
    );
    return form;
  });
}

async function setStatus(item, status) {
  const r = await call(`/api/admin/items/${item.id}`, { method: 'PATCH', body: { status } });
  if (r) {
    toast(status === 'received' ? 'Отмечено как полученное' : 'Вернул в список');
    reload();
  }
}

async function removeItem(item) {
  const ok = await confirmSheet({ title: 'Удалить?', text: `«${item.title}» исчезнет из списка насовсем.`, yes: 'Удалить', danger: true });
  if (!ok) return;
  const r = await call(`/api/admin/items/${item.id}`, { method: 'DELETE' });
  if (r) {
    toast('Удалено');
    reload();
  }
}

async function clearReservation(item) {
  const ok = await confirmSheet({
    title: 'Снять бронь?',
    text: 'Если вещь кто-то бронировал, бронь снимется. Ты не узнаешь, была ли она',
    yes: 'Снять бронь',
  });
  if (!ok) return;
  const r = await call(`/api/admin/items/${item.id}/clear-reservation`, { method: 'POST' });
  if (r) toast('Готово');
}

async function rotateCode() {
  const ok = await confirmSheet({
    title: 'Сменить код?',
    text: 'Старые ссылки перестанут работать. Брони останутся. Новую ссылку нужно будет разослать заново.',
    yes: 'Сменить код',
    danger: true,
  });
  if (!ok) return;
  const r = await call('/api/admin/guest-code', { method: 'POST' });
  if (r && r.status === 200) {
    guestCode = r.data.guestCode;
    render();
    toast('Код сменён — поделись новой ссылкой');
  }
}

function logout() {
  store.del('wl.admin');
  store.del('wl.owner');
  token = null;
  askToken();
}

export function startAdmin(rootEl) {
  root = rootEl;
  token = store.get('wl.admin');
  if (!token) return askToken();
  reload();
}
