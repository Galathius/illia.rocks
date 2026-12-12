import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_BASE, readHashParam, hasHashFlag, formatMoney, priceLines, safeHref, bannerFor, api, itemFingerprint, reservationBanner } from './lib.js';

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
  assert.equal('X-Wishlist-Code' in opts.headers, false);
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
  const item = { title: 'A', url: '', imageUrl: '', priceAmount: 1, priceCurrency: 'PLN', note: '' };
  const fp = itemFingerprint(item);
  assert.equal(reservationBanner('changed', fp, item), null);
  assert.equal(reservationBanner('changed', itemFingerprint({ ...item, priceAmount: 2 }), item), bannerFor('changed'));
  assert.equal(reservationBanner('changed', undefined, item), bannerFor('changed'));
  assert.equal(reservationBanner('received', fp, item), bannerFor('received'));
  assert.equal(reservationBanner('active', 'x', item), null);
  assert.notEqual(itemFingerprint(item), itemFingerprint({ ...item, note: 'x' }));
});


const sp = (s) => s && s.replace(/[\u00a0\u202f]/g, ' ');
const RATES = { date: '2026-12-12', byn: { BYN: 1, USD: 3.0228, EUR: 3.2848, PLN: 0.73812 } };

test('formatMoney', () => {
  assert.equal(sp(formatMoney(42, 'USD')), '$42');
  assert.equal(sp(formatMoney(15.5, 'EUR')), '€15,5');
  assert.equal(sp(formatMoney(1299, 'PLN')), '1 299 zł');
  assert.equal(sp(formatMoney(80, 'BYN')), '80 BYN');
  assert.equal(sp(formatMoney(409.52, 'PLN', { approx: true })), '410 zł');
  assert.equal(sp(formatMoney(4.26, 'USD', { approx: true })), '$4,3');
});

test('priceLines converts to the other three currencies', () => {
  const l = priceLines({ priceAmount: 100, priceCurrency: 'USD' }, RATES);
  assert.equal(sp(l.main), '$100');
  assert.equal(sp(l.others), '≈ 410 zł · 302 BYN · €92');
  assert.equal(priceLines({ priceAmount: null, priceCurrency: '' }, RATES), null);
  assert.deepEqual(priceLines({ priceAmount: 299, priceCurrency: 'PLN' }, null).others, null);
  assert.equal(sp(priceLines({ priceAmount: 299, priceCurrency: 'PLN' }, null).main), '299 zł');
});

test('hasHashFlag', () => {
  assert.equal(hasHashFlag('#friends', 'friends'), true);
  assert.equal(hasHashFlag('#friends&r=tok', 'friends'), true);
  assert.equal(hasHashFlag('#r=tok&friends', 'friends'), true);
  assert.equal(hasHashFlag('#friendsx', 'friends'), false);
  assert.equal(hasHashFlag('#r=friends', 'friends'), false);
  assert.equal(hasHashFlag('', 'friends'), false);
});
