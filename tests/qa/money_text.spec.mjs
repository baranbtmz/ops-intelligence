import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// The amount shown on screen must be the amount the server wrote, whichever way the server grouped it.
const src = fs.readFileSync(new URL('../../ops-exp2.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('  function readAmount('), src.indexOf('  // Finer reading of the numbers behind the bundle'));
const load = (language) => new Function('lang', 'STATE', 'fmtMoney', body + '\nreturn { readAmount, humanText };')(
  () => language, { bundle: { currency: 'TRY' } }, (v, c) => `<${v} ${c}>`);

test('server amounts keep their value in every notation', () => {
  const { readAmount } = load('tr');
  for (const [text, value] of [
    ['1.724.518', 1724518], ['1,724,518', 1724518], ['1724518.0', 1724518], ['54089.45', 54089.45],
    ['168.989', 168989], ['168,989', 168989], ['1.724.518,52', 1724518.52], ['1,724,518.52', 1724518.52],
    ['3,37', 3.37], ['3.37', 3.37], ['0.500', 0.5], ['-54.089', -54089], ['500', 500],
  ]) expect(readAmount(text), text).toBe(value);
});

test('sentences show the same amount in Turkish, English and German', () => {
  expect(load('tr').humanText('Canlı mağazada 1.724.518 TRY net satış ve 732.741 TRY net kâr (marj %42,5).', true))
    .toBe('Canlı mağazada <1724518 TRY> net satış ve <732741 TRY> net kâr (marj %42,5).');
  expect(load('en').humanText('Reserved 114,900 TRY (remaining gap: 54,089 TRY).', true))
    .toBe('Reserved <114900 TRY> (remaining gap: <54089 TRY>).');
  expect(load('de').humanText('1724518.0 Nettoumsatz; Ziel 168989.45, reserviert 114900.0.', true))
    .toBe('<1724518 TRY> Nettoumsatz; Ziel 168.989,45, reserviert 114.900.');
  expect(load('tr').humanText('Canlı Net Kâr: 732740.51 (TRY) · Marj %42.5')).toBe('Canlı Net Kâr: <732740.51 TRY> · Marj %42,5');
});

test('a profit change the server cannot compute is never written as a number', () => {
  const fn = src.slice(src.indexOf('  function periodChange('), src.indexOf('  function kpiCell('));
  const change = new Function('lang', 't3', 'OD', fn + '\nreturn periodChange;')(
    () => 'tr', (tr) => tr, { num: Number, pct: (v) => '%' + String(v).replace('.', ',') });
  const unknown = change({ period_comparison_available: true, revenue_delta_pct: 4.2, profit_delta_pct: null, margin_delta_pp: null });
  expect(unknown.title).toBe('Gelir: +%4,2');
  expect(unknown.detail).toContain('bilinmiyor');
  expect(unknown.title + unknown.detail).not.toMatch(/null|undefined|NaN/);
  expect(change({ period_comparison_available: true, revenue_delta_pct: -3, profit_delta_pct: -1.5, margin_delta_pp: 0.4 }))
    .toEqual({ title: 'Gelir: −%3', detail: 'Katkı kârı: −%1,5 · Kâr marjı: +0,4 puan' });
});
