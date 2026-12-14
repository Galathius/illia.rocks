// Pure helpers for the wishlist page (also imported by node tests).
import { t } from './i18n.js';

export const PROD_API = 'https://beelink.tail71d3fe.ts.net:8443';
export const DEV_API = 'http://127.0.0.1:3790';

export function API_BASE(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' ? DEV_API : PROD_API;
}

export function readHashParam(hash, key) {
  const raw = String(hash || '').replace(/^#/, '');
  for (const part of raw.split('&')) {
    const i = part.indexOf('=');
    if (i < 0 || part.slice(0, i) !== key) continue;
    try {
      const v = decodeURIComponent(part.slice(i + 1)).trim();
      return v || null;
    } catch {
      return null;
    }
  }
  return null;
}

// True when the hash has a bare `name` part, e.g. `#friends` or `#friends&r=…`.
export function hasHashFlag(hash, name) {
  return String(hash || '').replace(/^#/, '').split('&').includes(name);
}

export function safeHref(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

const BANNER_KEYS = { received: 'bannerReceived', changed: 'bannerChanged', gone: 'bannerGone' };

export function bannerFor(state, lang = 'ru') {
  return BANNER_KEYS[state] ? t(lang, BANNER_KEYS[state]) : null;
}

// What a guest saw when reserving; used to tell an acknowledged change from a new one.
export function itemFingerprint(item) {
  return JSON.stringify([item.title, item.url, item.imageUrl, item.priceAmount, item.priceCurrency, item.note].map((v) => v ?? ''));
}

export function reservationBanner(state, seenFingerprint, item, lang = 'ru') {
  if (state === 'changed' && seenFingerprint && seenFingerprint === itemFingerprint(item)) return null;
  return bannerFor(state, lang);
}

export async function api(base, path, { token, method = 'GET', body, timeoutMs = 10000 } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    const res = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

const CURRENCY_ORDER = ['PLN', 'BYN', 'USD', 'EUR'];

// "$42", "€15,5", "1 299 zł", "80 BYN". approx rounds converted values: 1 decimal under 10, whole above.
export function formatMoney(amount, currency, { approx = false, lang = 'ru' } = {}) {
  const digits = approx ? (amount < 10 ? 1 : 0) : 2;
  const n = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: digits }).format(amount);
  if (currency === 'USD') return `$${n}`;
  if (currency === 'EUR') return `€${n}`;
  if (currency === 'PLN') return `${n} zł`;
  return `${n} ${currency}`;
}

// "299 zł · 221 BYN · $73 · €67": the price in its own currency, then the other three by the API's rates.
export function priceLine(item, rates, lang = 'ru') {
  if (item.priceAmount == null || !item.priceCurrency) return null;
  const parts = [formatMoney(item.priceAmount, item.priceCurrency, { lang })];
  const byn = rates?.byn;
  if (byn?.[item.priceCurrency]) {
    for (const c of CURRENCY_ORDER) {
      if (c === item.priceCurrency || !byn[c]) continue;
      parts.push(formatMoney((item.priceAmount * byn[item.priceCurrency]) / byn[c], c, { approx: true, lang }));
    }
  }
  return parts.join(' · ');
}

// 'mine' (this guest reserved it), 'taken' (someone else did), 'multi' (no reservation needed) or 'free'.
export function itemStatus(item, mine) {
  if (item.multi) return 'multi';
  if (item.reserved) return mine[item.id] ? 'mine' : 'taken';
  return 'free';
}

// What the guest picked first, then what is still free ("очень хочу" on top), taken ones last.
export function orderItems(items, mine) {
  const rank = (it) => {
    const s = itemStatus(it, mine);
    if (s === 'mine') return 0;
    if (s === 'taken') return 3;
    return it.priority === 'high' ? 1 : 2;
  };
  return items.map((it, i) => [it, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([it]) => it);
}

export function initialOf(title) {
  const m = /[\p{L}\p{N}]/u.exec(String(title));
  return m ? m[0].toUpperCase() : '?';
}

// A guest is asked before a second gift only within this window, so next year's list starts fresh.
export const PICK_WINDOW_MS = 60 * 86400e3;

export function recentPicks(mine, now, exceptId) {
  return Object.entries(mine)
    .filter(([id, e]) => String(id) !== String(exceptId) && (e.at == null || now - e.at < PICK_WINDOW_MS))
    .map(([, e]) => e);
}
