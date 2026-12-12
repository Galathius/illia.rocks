import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_BASE, readCodeFromHash, readHashParam, safeHref, bannerFor, api, itemFingerprint, reservationBanner } from './lib.js';

test('readCodeFromHash', () => {
  assert.equal(readCodeFromHash('#k=abc'), 'abc');
  assert.equal(readCodeFromHash('#k=abc&x=1'), 'abc');
  assert.equal(readCodeFromHash('#x=1&k=abc'), 'abc');
  assert.equal(readCodeFromHash('#k=%20abc%20'), 'abc');
  assert.equal(readCodeFromHash('#k='), null);
  assert.equal(readCodeFromHash('#k=%E0%A4%A'), null);
  assert.equal(readCodeFromHash('#admin'), null);
  assert.equal(readCodeFromHash(''), null);
});

test('readHashParam reads other keys', () => {
  assert.equal(readHashParam('#r=tok&k=abc', 'r'), 'tok');
  assert.equal(readHashParam('#r=tok&k=abc', 'k'), 'abc');
  assert.equal(readHashParam('#k=abc', 'r'), null);
});

test('safeHref', () => {
  assert.equal(safeHref('https://a.b/x'), 'https://a.b/x');
  assert.equal(safeHref('http://a.b/x'), 'http://a.b/x');
  assert.equal(safeHref('javascript:alert(1)'), null);
  assert.equal(safeHref(' JavaScript:alert(1)'), null);
  assert.equal(safeHref('data:x'), null);
  assert.equal(safeHref(''), null);
  assert.equal(safeHref('not a url'), null);
  assert.equal(safeHref(null), null);
  assert.equal(safeHref(undefined), null);
});

test('API_BASE', () => {
  assert.equal(API_BASE('illia.rocks'), 'https://beelink.tail71d3fe.ts.net');
  assert.equal(API_BASE('localhost'), 'http://127.0.0.1:3790');
  assert.equal(API_BASE('127.0.0.1'), 'http://127.0.0.1:3790');
});

test('bannerFor', () => {
  assert.equal(bannerFor('active'), null);
  assert.equal(bannerFor('received'), 'Илья отметил эту вещь как полученную — не покупай');
  assert.equal(bannerFor('changed'), 'Илья поменял описание — проверь, что это всё ещё то');
  assert.equal(bannerFor('gone'), 'Эту вещь убрали из списка — не покупай');
});

test('api sends headers and parses json', async () => {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push([url, opts]);
    return new Response(JSON.stringify({ ok: 1 }), { status: 201 });
  };
  const r = await api('https://x', '/api/a', { code: 'c', token: 't', method: 'POST', body: { a: 1 } });
  assert.deepEqual(r, { status: 201, data: { ok: 1 } });
  const [url, opts] = calls[0];
  assert.equal(url, 'https://x/api/a');
  assert.equal(opts.method, 'POST');
  assert.equal(opts.headers['X-Wishlist-Code'], 'c');
  assert.equal(opts.headers.Authorization, 'Bearer t');
  assert.equal(opts.headers['Content-Type'], 'application/json');
  assert.equal(opts.body, '{"a":1}');
});

test('api handles 204 and network failure', async () => {
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.deepEqual(await api('https://x', '/a', {}), { status: 204, data: null });
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  assert.deepEqual(await api('https://x', '/a', {}), { status: 0, data: null });
});

test('api times out to status 0', async () => {
  globalThis.fetch = (url, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  assert.deepEqual(await api('https://x', '/a', { timeoutMs: 30 }), { status: 0, data: null });
});

test('reservationBanner skips a change the guest already acknowledged', () => {
  const item = { title: 'A', url: '', imageUrl: '', price: '1', note: '' };
  const fp = itemFingerprint(item);
  assert.equal(reservationBanner('changed', fp, item), null);
  assert.equal(reservationBanner('changed', itemFingerprint({ ...item, price: '2' }), item), bannerFor('changed'));
  assert.equal(reservationBanner('changed', undefined, item), bannerFor('changed'));
  assert.equal(reservationBanner('received', fp, item), bannerFor('received'));
  assert.equal(reservationBanner('active', 'x', item), null);
  assert.notEqual(itemFingerprint(item), itemFingerprint({ ...item, note: 'x' }));
});
