// Program start 21 Dec 2026 (no hero / Day counter) + nutrition as one calorie total per day. Clock pinned to 21 Dec 2026.
// Local KV is seeded (seed.json) with food items on 20 Nov (500+700+650) and 25 Nov (900+1200, plus a deleted 999 item).
import { readFileSync } from 'node:fs';
import { BASE, API, launch, report, THEMES, clockAt } from './helpers.mjs';
const { ok, watch, print } = report();
const TODAY = '2026-12-21', NOW = `${TODAY}T12:00:00`;
const getState = async () => (await (await fetch(API)).json()).state;
const post = async body => (await (await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()).state;
const remote = id => post({ schemaVersion: 7, activities: [{ id, date: '2026-11-21', type: 'sleep', name: 'Sleep', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), details: { hours: 8 } }], checks: {}, deleted: {}, savedMeals: [], targets: [], meta: {} });
const kcalOf = (s, d) => s.activities.find(a => a.id === `kcal-${d}`)?.details.kcal;

// ---- 1. history conversion in the cloud ----
const s1 = await getState();
ok('cloud: 20 Nov food items → one daily total 1,850 kcal', kcalOf(s1, '2026-11-20') === 1850, kcalOf(s1, '2026-11-20'));
ok('cloud: 25 Nov → 2,100 kcal (deleted item not counted)', kcalOf(s1, '2026-11-25') === 2100, kcalOf(s1, '2026-11-25'));
ok('cloud: no food items left; each is tombstoned so it cannot come back', !s1.activities.some(a => a.type === 'food') && ['f1', 'f2', 'f3', 'f4', 'f5'].every(id => s1.deleted[id]));
ok('cloud: other history kept (weight, sleep, gym) + checklist ticks', ['w1', 's1', 'g1'].every(id => s1.activities.some(a => a.id === id)) && s1.checks['2026-11-20']?.protein?.v === true);
const s2 = await post({ schemaVersion: 6, activities: [{ id: 'f1', date: '2026-11-20', type: 'food', name: 'x', createdAt: '2026-11-20T08:00:00.000Z', updatedAt: '2026-11-20T08:00:00.000Z', details: { kcal: 500 } }], checks: {}, deleted: {}, savedMeals: [], targets: [], meta: {} });
ok('old app version re-sends a food item → ignored, 20 Nov stays 1,850', kcalOf(s2, '2026-11-20') === 1850 && !s2.activities.some(a => a.type === 'food'));

// ---- 2. a device with unsynced food items opens the new app ----
const b = await launch();
const local = { schemaVersion: 6, meta: { resetId: 'reset-2026-11-16' }, checks: {}, deleted: {}, savedMeals: [], targets: [], activities: [
  { id: 'L1', date: '2026-11-28', type: 'food', name: 'Oats', createdAt: '2026-11-28T08:00:00.000Z', updatedAt: '2026-11-28T08:00:00.000Z', details: { meal: 'breakfast', kcal: 400, protein: 20 } },
  { id: 'L2', date: '2026-11-28', type: 'food', name: 'Biryani', createdAt: '2026-11-28T20:00:00.000Z', updatedAt: '2026-11-28T20:00:00.000Z', details: { meal: 'dinner', kcal: 1600, protein: 40 } }] };
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
await ctx.addInitScript(([s]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('ez_tracker_v5', s); localStorage.setItem('ez_reset_done', 'reset-2026-11-16'); localStorage.setItem('ez_sync_dirty', '1'); }, [JSON.stringify(local)]);
const p = await ctx.newPage(); watch(p, 'desktop');
p.on('dialog', d => d.accept());
await clockAt(p, NOW);
await p.goto(BASE); await p.waitForSelector('#focusCard .kpi'); await p.waitForTimeout(2500);
const txt = s => p.textContent(s).then(x => x.replace(/\s+/g, ' ').trim());
const nav = id => p.evaluate(i => document.querySelector(`#nav button[data-page="${i}"]`).click(), id);
ok('device: its 28 Nov food items became one total (2,000 kcal) and synced', await p.evaluate(() => EZ.state.activities.find(a => a.id === 'kcal-2026-11-28')?.details.kcal === 2000 && !EZ.state.activities.some(a => a.type === 'food')) && kcalOf(await getState(), '2026-11-28') === 2000);
ok('device: got the cloud totals too (20 Nov 1,850, 25 Nov 2,100)', await p.evaluate(() => EZ.state.activities.find(a => a.id === 'kcal-2026-11-20')?.details.kcal === 1850 && EZ.state.activities.find(a => a.id === 'kcal-2026-11-25')?.details.kcal === 2100));

// ---- 3. start date 21 Dec 2026; hero, sidebar day box and Day counter removed ----
ok('dashboard: hero (DAY counter, 76 kg / 160 g / 10k / 4+1 tiles, quote) and the sidebar day box are gone; date in the title', !(await p.$('.hero, #heroDayNum, #heroDaySub, .hero-stats, #dailyQuote, .side-today, #sideDay')) && !/DAY \d|4 \+ 1|Gym sessions \/ week/.test(await txt('#dashboard')) && (await txt('#dashDate')).includes('21 December 2026'), (await txt('#dashboard')).slice(0, 120));
ok('stats count from 21 Dec: weight Start "—" (only 20 Nov weight), streak 0, This week Gym 0 / 4', (await txt('#wStart')) === '—' && (await txt('#focusCard')).includes('Current streak0days') && (await p.$$eval('#weekCard .score-row', r => r.find(x => x.querySelector('.lbl').textContent === 'Gym').querySelector('.val').textContent)) === '0 / 4');
await nav('tracking'); await p.waitForTimeout(200);
if (await p.isVisible('#logMore')) { await p.click('#logMore'); await p.waitForTimeout(200); } // 20 Nov is more than 21 days back
for (const d of ['2026-11-20', '2026-11-25', '2026-11-28']) { await p.click(`details.day[data-date="${d}"] > summary`); await p.waitForTimeout(350); }
const d20 = await txt('details.day[data-date="2026-11-20"]'), d25 = await txt('details.day[data-date="2026-11-25"]'), d28 = await txt('details.day[data-date="2026-11-28"]');
ok('Logs keep all history: 20 Nov weight + sleep + calories, 25 Nov gym + calories', d20.includes('81') && d20.includes('7.5') && d25.includes('Session A'));
ok('Logs show the daily calorie totals: 1,850 / 2,100 / 2,000', d20.includes('NUTRITION · 1,850 / 2,200 KCAL') && d25.includes('NUTRITION · 2,100 / 2,200 KCAL') && d28.includes('NUTRITION · 2,000 / 2,200 KCAL'), d20.slice(0, 200));
ok('Logs: no "Missed" before 21 Dec', ![d20, d25, d28].some(x => x.includes('MISSED')) && (await p.$$eval('#logList details.day', ds => ds.filter(d => d.dataset.date < '2026-12-21').every(d => !d.querySelector('.chip.bad')))));

// ---- 4. Nutrition page ----
await nav('nutrition'); await p.waitForTimeout(200);
ok('Nutrition: one input "Total calories today (kcal)", ring vs 2,200 kcal', (await txt('label[for="kcalIn"]')) === 'Total calories today (kcal)' && (await p.$$('#nutTotals g.ar')).length === 1 && (await txt('#nutTotals')).includes('of 2,200 kcal'));
ok('removed: food log, add-food dialog, saved meals, macro targets/rings/bars, meal breakdown, weekly protein', !(await p.$('#foodDialog, #savedAddDialog, #savedMealDialog, #savedPanel, #targetsPanel, #nutMeals, #nutBreak, #nutQuick, #nutLogBtn, .alegend, .macro, .mb-row')) && !/protein|carbs|fibre|saved meal|breakfast/i.test(await txt('#nutrition')), (await txt('#nutrition')).slice(0, 200));
await p.fill('#kcalIn', '1800'); await p.click('form[data-form="kcal"] button'); await p.waitForTimeout(250);
ok('log 1,800 → "400 kcal remaining", ring 82%', (await txt('#kcalLeft')) === '400 kcal remaining' && (await p.getAttribute('#nutTotals g.ar', 'data-pct')) === '82');
await p.fill('#kcalIn', '2500'); await p.click('form[data-form="kcal"] button'); await p.waitForTimeout(250);
ok('log again 2,500 → updates the same entry; "300 kcal over", over-lap shown', (await txt('#kcalLeft')) === '300 kcal over' && !!(await p.$('#nutTotals .ar-lap')) && await p.evaluate(d => EZ.state.activities.filter(a => a.type === 'calories' && a.date === d).length === 1, TODAY));
await p.click('#toastUndo'); await p.waitForTimeout(250);
ok('UNDO restores the previous total (1,800)', (await p.inputValue('#kcalIn')) === '1800' && (await txt('#kcalLeft')) === '400 kcal remaining');
await p.fill('#kcalIn', '-5'); await p.click('form[data-form="kcal"] button'); await p.waitForTimeout(150);
ok('validation: negative number rejected', (await txt('#kcalMsg')).includes('0–20,000') && await p.evaluate(d => EZ.state.activities.find(a => a.id === `kcal-${d}`).details.kcal === 1800, TODAY));
await p.click('[data-action="nut-step"][data-step="-1"]'); await p.waitForTimeout(150);
ok('‹ goes to yesterday', (await p.inputValue('#nutDay')) === '2026-12-20');
await p.fill('#nutDay', '2026-11-28'); await p.dispatchEvent('#nutDay', 'change'); await p.waitForTimeout(150);
ok('past day 28 Nov shows its total 2,000 in the input', (await p.inputValue('#kcalIn')) === '2000' && (await txt('label[for="kcalIn"]')).startsWith('Total calories · 28'));
await p.fill('#kcalIn', '2050'); await p.click('form[data-form="kcal"] button'); await p.waitForTimeout(250);
ok('past day edited to 2,050', await p.evaluate(() => EZ.state.activities.find(a => a.id === 'kcal-2026-11-28').details.kcal === 2050));
await p.click('[data-action="nut-today"]'); await p.waitForTimeout(150);
ok('Today button returns to today', (await p.inputValue('#nutDay')) === TODAY);
await p.click('.kcal-target > summary'); await p.fill('#kcalTargetIn', '2500'); await p.click('form[data-form="kcal-target"] button'); await p.waitForTimeout(250);
ok('target edited to 2,500 from today → "700 kcal remaining"', (await txt('#kcalLeft')) === '700 kcal remaining' && (await txt('#nutTotals')).includes('of 2,500 kcal'));
await p.fill('#nutDay', '2026-11-28'); await p.dispatchEvent('#nutDay', 'change'); await p.waitForTimeout(150);
ok('past days keep the old 2,200 target', (await txt('#nutTotals')).includes('of 2,200 kcal'));
await p.click('[data-action="nut-today"]'); await p.waitForTimeout(100);
ok('target editor closes after saving', !(await p.$eval('.kcal-target', e => e.open)));
await p.click('.kcal-target > summary'); await p.fill('#kcalTargetIn', '100'); await p.click('form[data-form="kcal-target"] button'); await p.waitForTimeout(100);
ok('target validation (500–10,000)', (await txt('#kcalTargetMsg')).includes('500–10,000'));
await p.fill('#kcalTargetIn', '2600'); await p.focus('#kcalTargetIn'); await remote('remote-1');
await p.evaluate(() => EZ.syncNow()); await p.waitForTimeout(1200);
ok('(a background re-render really happened)', await p.evaluate(() => EZ.state.activities.some(a => a.id === 'remote-1')));
ok('background sync while typing: target editor stays open, typed 2,600 kept, focus kept', await p.$eval('.kcal-target', e => e.open) && (await p.inputValue('#kcalTargetIn')) === '2600' && await p.evaluate(() => document.activeElement.id === 'kcalTargetIn'));
await p.click('.kcal-target > summary'); await p.waitForTimeout(80);
await p.fill('#kcalIn', '17'); await p.focus('#kcalIn'); await remote('remote-2'); await p.evaluate(() => EZ.syncNow()); await p.waitForTimeout(1200);
ok('background sync while typing calories: typed value kept, nothing saved until Save', (await p.inputValue('#kcalIn')) === '17' && await p.evaluate(d => EZ.state.activities.find(a => a.id === `kcal-${d}`).details.kcal === 1800, TODAY));
await p.fill('#kcalIn', '1800');
ok('This week: avg calories over logged days', (await txt('#nutWeek')).includes('1,800') && (await txt('#nutWeek')).includes('Days logged'));

// ---- 5. dashboard ----
await nav('dashboard'); await p.waitForTimeout(200);
ok('dashboard card: single ring + "700 kcal remaining"', (await p.$$('#nutritionCard g.ar')).length === 1 && (await txt('#nutritionCard')).includes('700 kcal remaining') && (await txt('#nutritionCard')).includes('1,800'));
ok('check-in shows Calories (1,800 kcal)', (await txt('#ciKcal')).startsWith('1,800'));
ok('checklist "160 g protein" is manual: not ticked by calorie logs', !(await p.$eval('#checklist input[data-task="protein"]', e => e.checked)) && !(await p.$eval('[data-auto="protein"]', e => !e.hidden)));
await p.click('#checklist input[data-task="protein"] + .box'); await p.waitForTimeout(100);
ok('…and still ticks manually', await p.$eval('#checklist input[data-task="protein"]', e => e.checked));
await p.click('#nutritionCard'); await p.waitForTimeout(200);
ok('tapping the card opens Nutrition for today', await p.evaluate(() => document.getElementById('nutrition').classList.contains('active')) && (await p.inputValue('#nutDay')) === TODAY);

// ---- 6. backup export, sync, offline ----
await nav('dashboard'); await p.waitForTimeout(100);
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="export"]')]);
const exp = JSON.parse(readFileSync(await dl.path(), 'utf8'));
ok('backup export contains the daily calorie entries', exp.state.activities.filter(a => a.type === 'calories').length === 4 && !exp.state.activities.some(a => a.type === 'food') && exp.schemaVersion === 7);
await p.evaluate(() => EZ.syncNow()); await p.waitForTimeout(1500);
const s3 = await getState();
ok('synced: cloud has today 1,800 + 28 Nov 2,050 + target 2,500', kcalOf(s3, TODAY) === 1800 && kcalOf(s3, '2026-11-28') === 2050 && s3.targets.some(t => t.kcal === 2500 && t.effective === TODAY));
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
await ctx.setOffline(true);
await p.reload(); await p.waitForSelector('#focusCard .kpi'); await p.waitForTimeout(500);
ok("offline: app loads from cache and shows today's calories", (await txt('#nutritionCard')).includes('1,800'));
await ctx.setOffline(false);
await ctx.close();
const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const q = await c2.newPage(); watch(q, 'phone'); await clockAt(q, NOW);
await q.goto(BASE); await q.waitForSelector('#focusCard .kpi'); await q.waitForTimeout(2000);
ok('second device receives the calorie totals + target', await q.evaluate(d => EZ.state.activities.find(a => a.id === `kcal-${d}`)?.details.kcal === 1800, TODAY) && (await q.textContent('#nutritionCard')).includes('1,800'));
await q.click('#tabbar [data-tab="nutrition"]'); await q.waitForTimeout(200);
ok('Nutrition tab still in the dock and opens the page', await q.evaluate(() => document.getElementById('nutrition').classList.contains('active')));
await c2.close();

// ---- 7. layout: phones + desktop, all 30 themes ----
const bad = [];
for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 932], [1440, 900]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 960, hasTouch: w < 960 });
  const pg = await c.newPage(); watch(pg, `${w}`); await clockAt(pg, NOW);
  await pg.goto(BASE); await pg.waitForSelector('#focusCard .kpi'); await pg.waitForTimeout(1200);
  for (const page of ['dashboard', 'nutrition']) {
    await pg.evaluate(i => document.querySelector(`#nav button[data-page="${i}"]`).click(), page); await pg.waitForTimeout(150);
    for (const th of THEMES) {
      const r = await pg.evaluate(([th, page]) => {
        document.documentElement.setAttribute('data-theme', th);
        const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
        const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        const root = page === 'dashboard' ? '#nutritionCard' : '#nutTotals';
        const card = rgb(getComputedStyle(document.querySelector(root)).backgroundColor);
        const num = document.querySelector(`${root} .kr-num`), left = document.querySelector(`${root} .kcal-left`), fill = document.querySelector(`${root} .ar-fill`) || document.querySelector(`${root} .ar-track`);
        const ring = document.querySelector(`${root} .arings`).getBoundingClientRect(), box = document.querySelector(root).getBoundingClientRect();
        return { num: con(rgb(getComputedStyle(num).fill), card), left: con(rgb(getComputedStyle(left).color), card), ring: con(rgb(getComputedStyle(fill).stroke), card),
          inside: ring.left >= box.left - 1 && ring.right <= box.right + 1, sw: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      }, [th, page]);
      const f = [];
      if (r.num < 7) f.push(`number ${r.num.toFixed(2)}`); if (r.left < 4.5) f.push(`remaining ${r.left.toFixed(2)}`); if (r.ring < 3) f.push(`ring ${r.ring.toFixed(2)}`);
      if (!r.inside) f.push('ring overflows card'); if (r.sw > 0) f.push(`h-scroll ${r.sw}`);
      if (f.length) bad.push(`${th}@${w}/${page}: ${f.join(', ')}`);
    }
  }
  if (w < 768) {
    await pg.evaluate(() => document.querySelector('#nav button[data-page="nutrition"]').click()); await pg.waitForTimeout(150);
    await pg.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await pg.waitForTimeout(150);
    const r = await pg.evaluate(() => ({ last: Math.max(...[...document.querySelectorAll('#nutrition .card')].map(e => e.getBoundingClientRect().bottom)), dock: document.querySelector('#tabbar').getBoundingClientRect().top }));
    if (r.last > r.dock - 8) bad.push(`@${w}: dock covers nutrition content`);
  }
  await c.close();
}
ok('320/360/390/430/desktop × 30 themes × Dashboard + Nutrition: readable number (≥7) and remaining text (≥4.5), visible ring, fits card, no horizontal scroll, dock clear', bad.length === 0, bad.slice(0, 6).join(' | '));

// ---- 8. day before start ----
const c3 = await b.newContext({ viewport: { width: 390, height: 844 } });
const r3 = await c3.newPage(); watch(r3, 'dec20'); await r3.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
await r3.goto(BASE); await r3.waitForSelector('#focusCard .kpi'); await r3.waitForTimeout(800);
ok('20 Dec (day before start): no Day / "Starts" label anywhere; pre-start days are not "Missed"', !/Starts (tomorrow|in)|DAY \d/.test(await r3.textContent('#app')) && !(await r3.$('#sideDay, #heroDaySub')));
await c3.close();
print();
await b.close();
