// Regression smoke for everything outside nutrition: training logs + weekly lock, run, recovery, rest day,
// check-in, undo, delete from Logs, theme picker, phone menu + dock, every page. Sync blocked (local only).
import { BASE, launch, report, clockAt } from './helpers.mjs';
const { ok, watch, print } = report();
const NOW = '2026-12-23T12:00:00'; // a day after the program start
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.route('**/api/**', r => r.abort());
const p = await ctx.newPage(); watch(p, 'desktop'); await clockAt(p, NOW);
p.on('dialog', d => d.accept());
await p.goto(BASE); await p.waitForSelector('#focusCard .kpi'); await p.waitForTimeout(400);
const nav = id => p.evaluate(i => document.querySelector(`#nav button[data-page="${i}"]`).click(), id);
const n = type => p.evaluate(t => EZ.state.activities.filter(a => a.type === t).length, type);
await nav('sessions'); await p.click('#card-gym-A summary'); await p.click('#card-gym-A [data-action="select-all"]'); await p.click('#card-gym-A [data-action="log-prog"]'); await p.waitForTimeout(120);
ok('gym session logs + locks for the week', await p.$eval('#card-gym-A', e => e.classList.contains('locked')) && (await n('gym')) === 1);
await p.click('#toastUndo'); await p.waitForTimeout(120);
ok('undo unlocks', !(await p.$eval('#card-gym-A', e => e.classList.contains('locked'))) && (await n('gym')) === 0);
await p.click('#card-gym-A [data-action="select-all"]'); await p.click('#card-gym-A [data-action="log-prog"]'); await p.waitForTimeout(120);
for (const [pg, k, c] of [['core', 'core', 'C1'], ['plyo', 'plyo', 'P1'], ['basketball', 'basketball', 'BB1']]) { await nav(pg); await p.click(`#card-${k}-${c} summary`); await p.click(`#card-${k}-${c} [data-action="select-all"]`); await p.click(`#card-${k}-${c} [data-action="log-prog"]`); await p.waitForTimeout(100); }
ok('core / plyo / basketball log', (await n('core')) === 1 && (await n('plyo')) === 1 && (await n('basketball')) === 1);
await nav('running'); await p.fill('#runDistance', '3.2'); await p.fill('#runTime', '18.7'); await p.click('form[data-form="run"] button[type=submit]'); await p.waitForTimeout(120);
ok('run logs', (await n('running')) === 1);
await nav('recovery'); await p.click('[data-action="log-recovery"]'); await p.waitForTimeout(120);
ok('recovery routine logs', (await n('recovery')) === 1);
await nav('dashboard'); await p.fill('#ciWeightIn', '82.4'); await p.fill('#ciSleepIn', '8.2'); await p.click('form[data-form="checkin"] button'); await p.waitForTimeout(150);
ok('check-in saves weight + sleep; sleep auto-ticks checklist', (await n('weight')) === 1 && (await n('sleep')) === 1 && await p.$eval('#checklist input[data-task="sleep"]', e => e.checked));
ok('gym / core / plyo / sport auto-ticked', await p.evaluate(() => ['gym', 'core', 'plyo', 'sport'].every(k => document.querySelector(`#checklist input[data-task="${k}"]`).checked)));
ok('This week + streak count today', (await p.$$eval('#weekCard .score-row', r => r.find(x => x.querySelector('.lbl').textContent === 'Gym').querySelector('.val').textContent)) === '1 / 4' && (await p.textContent('#focusCard')).replace(/\s+/g, ' ').includes('Current streak1day'));
ok('weight Start = first weight on/after 21 Dec', (await p.textContent('#wStart')).startsWith('82.4'));
await nav('sessions'); await p.waitForTimeout(100); await p.click('#sessions [data-action="log-rest"]'); await p.waitForTimeout(120);
ok('rest day logs', (await n('rest')) === 1);
await nav('tracking'); await p.waitForTimeout(150);
const runId = await p.evaluate(() => EZ.state.activities.find(a => a.type === 'running').id);
await p.evaluate(id => document.querySelector(`#logList [data-action="delete"][data-id="${id}"]`).click(), runId); await p.waitForTimeout(150);
ok("delete from Logs works (today's card is open)", (await n('running')) === 0);
await p.click('#tpBtn'); await p.waitForTimeout(80); await p.click('#tp-mint'); await p.waitForTimeout(80);
ok('theme picker sets a theme', (await p.getAttribute('html', 'data-theme')) === 'mint');
for (const pg of ['dashboard', 'core', 'sessions', 'plyo', 'basketball', 'running', 'nutrition', 'recovery', 'tracking']) { await nav(pg); await p.waitForTimeout(80); }
ok('all 9 pages open', await p.evaluate(() => document.getElementById('tracking').classList.contains('active')));
await ctx.close();
const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await c2.route('**/api/**', r => r.abort());
const q = await c2.newPage(); watch(q, 'phone'); await clockAt(q, NOW);
await q.goto(BASE); await q.waitForSelector('#focusCard .kpi'); await q.waitForTimeout(300);
await q.click('#drawerToggle'); await q.waitForTimeout(550); await q.click('#nav button[data-page="core"]'); await q.waitForTimeout(500);
ok('phone: ☰ menu opens other pages', await q.evaluate(() => document.getElementById('core').classList.contains('active')));
for (const t of ['sessions', 'nutrition', 'tracking', 'dashboard']) { await q.click(`#tabbar [data-tab="${t}"]`); await q.waitForTimeout(100); }
ok('phone: dock tabs work, no horizontal scroll', await q.evaluate(() => document.getElementById('dashboard').classList.contains('active') && document.documentElement.scrollWidth <= document.documentElement.clientWidth));
await c2.close();
print();
await b.close();
