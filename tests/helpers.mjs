// Shared bits for the browser suites. The app is served by `wrangler dev` (see run-all.sh).
import { chromium } from 'playwright-core';
export const BASE = 'http://127.0.0.1:8787/';
export const API = BASE + 'api/state';
export const launch = () => chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge', headless: true });
export function report() {
  const out = [], errors = [];
  const ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? ' — ' + x : ''}`);
  const watch = (p, t) => {
    p.on('pageerror', e => errors.push(`[${t}] ${e.message}`));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`[${t}] ${m.text()}`); });
  };
  const print = () => {
    console.log(out.join('\n'));
    console.log('\nPASS', out.filter(x => x.startsWith('PASS')).length, 'FAIL', out.filter(x => x.startsWith('FAIL')).length);
    console.log('JS errors:', errors.length ? '\n' + [...new Set(errors)].join('\n') : 'none');
  };
  return { ok, watch, print };
}
export const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return key(d); };
export const THEMES = ['purple', 'pink', 'cyan', 'sunset', 'arctic', 'lavender', 'sage', 'sand', 'clay', 'dawn', 'beige', 'cream', 'ivory', 'mint', 'sky', 'mist', 'blush', 'peach', 'lilac', 'pearl', 'linen', 'oat', 'stone', 'ice', 'seafoam', 'butter', 'rosequartz', 'chalk', 'porcelain', 'honeydew'];
// Start a page's clock at a given local time and let it run normally (timestamps keep moving).
export async function clockAt(page, time) { await page.clock.install({ time: new Date(time) }); await page.clock.resume(); }
