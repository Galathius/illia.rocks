import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, t, pickLang, quote, itemTitle, itemNote } from './i18n.js';

test('both languages have the same keys', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.ru).sort());
});

test('pickLang: saved choice wins, then the browser languages', () => {
  assert.equal(pickLang(['pl-PL', 'en'], null), 'en');
  assert.equal(pickLang(['ru-RU'], null), 'ru');
  assert.equal(pickLang(['be-BY'], null), 'ru');
  assert.equal(pickLang(['uk'], null), 'ru');
  assert.equal(pickLang(['ru'], 'en'), 'en');
  assert.equal(pickLang([], null), 'ru');
  assert.equal(pickLang(['de'], 'xx'), 'en');
});

test('t fills variables and plural counts', () => {
  assert.equal(t('ru', 'count', { n: 1 }), '1 желание');
  assert.equal(t('ru', 'count', { n: 3 }), '3 желания');
  assert.equal(t('ru', 'count', { n: 17 }), '17 желаний');
  assert.equal(t('en', 'count', { n: 1 }), '1 wish');
  assert.equal(t('en', 'count', { n: 17 }), '17 wishes');
  assert.equal(t('en', 'openShop', { host: 'a.b' }), 'Open in shop · a.b');
  assert.equal(t('ru', 'unavailableText'), 'Напиши Илье.');
});

test('quote and item texts per language', () => {
  assert.equal(quote('ru', 'X'), '«X»');
  assert.equal(quote('en', 'X'), '“X”');
  const it = { title: 'Тапки', titleEn: 'Slippers', note: 'Размер 46', noteEn: '' };
  assert.equal(itemTitle(it, 'en'), 'Slippers');
  assert.equal(itemTitle(it, 'ru'), 'Тапки');
  assert.equal(itemNote(it, 'en'), 'Размер 46'); // no translation: show the original
});
