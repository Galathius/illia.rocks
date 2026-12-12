// Pure helpers for the wishlist page (also imported by node tests).

export const PROD_API = 'https://beelink.tail71d3fe.ts.net';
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

// `#owner` (or `owner=1`) marks this device as the owner's, `owner=off` unmarks it.
export function readOwnerFlag(hash) {
  const parts = String(hash || '').replace(/^#/, '').split('&');
  for (const part of parts) {
    if (part === 'owner' || part === 'owner=1' || part === 'owner=on') return 'on';
    if (part === 'owner=off' || part === 'owner=0') return 'off';
  }
  return null;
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

const BANNERS = {
  received: 'Илья отметил эту вещь как полученную — не покупай',
  changed: 'Илья поменял описание — проверь, что это всё ещё то',
  gone: 'Эту вещь убрали из списка — не покупай',
};

export function bannerFor(state) {
  return BANNERS[state] ?? null;
}

// What a guest saw when reserving; used to tell an acknowledged change from a new one.
export function itemFingerprint(item) {
  return JSON.stringify([item.title, item.url, item.imageUrl, item.price, item.note].map((v) => v ?? ''));
}

export function reservationBanner(state, seenFingerprint, item) {
  if (state === 'changed' && seenFingerprint && seenFingerprint === itemFingerprint(item)) return null;
  return bannerFor(state);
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
