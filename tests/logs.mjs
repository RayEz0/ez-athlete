// Logs: newest day on top, collapsed day cards with summary chips, today expanded, tap toggle (animated,
// reduced-motion aware), manual state kept until reload / day change, midnight rollover while open.
import { BASE, launch, report, key, pad, addDays as addD, clockAt } from './helpers.mjs';
const { ok, watch, print } = report();
const b = await launch();
const DAY = '2026-12-28', Y1 = addD(DAY, -1), Y2 = addD(DAY, -2), NEXT = addD(DAY, 1);
const ts = (d, h) => new Date(`${d}T${pad(h)}:00:00`).toISOString();
const A = (id, date, type, details, h = 9, extra = {}) => ({ id, date, type, name: type, details, createdAt: ts(date, h), updatedAt: ts(date, h), ...extra });
const seed = JSON.stringify({ schemaVersion: 7, meta: { resetId: 'reset-2026-11-16' }, checks: {}, deleted: {}, savedMeals: [], targets: [], activities: [
  A('w1', Y1, 'weight', { kg: 80.4 }, 7), A('s1', Y1, 'sleep', { hours: 7.5 }, 7), A(`kcal-${Y1}`, Y1, 'calories', { kcal: 1900 }, 21),
  A('g1', Y1, 'gym', { items: [] }, 17, { subtype: 'session', code: 'A', name: 'Session A' }), A('c1', Y1, 'core', { items: [] }, 8, { code: 'C1', name: 'C1 — Anti-extension' }),
  A('r2', Y2, 'rest', {}, 10), A('w0', DAY, 'weight', { kg: 80.1 }, 7)] });
async function open({ w = 1440, h = 900, at = `${DAY}T15:00:00`, reduce = false, install = false } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 960, hasTouch: w < 960, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await c.route('**/api/**', r => r.abort());
  await c.addInitScript(s => { if (!localStorage.getItem('ez_tracker_v5')) { localStorage.setItem('ez_tracker_v5', s); localStorage.setItem('ez_reset_done', 'reset-2026-11-16'); } }, seed);
  const p = await c.newPage(); watch(p, `${w}${reduce ? ' reduced' : ''}`);
  if (install) await p.clock.install({ time: new Date(at) }); else await clockAt(p, at);
  await p.goto(BASE + '#/tracking'); await p.waitForSelector('#logList details.day'); await p.waitForTimeout(install ? 0 : 300);
  return { c, p };
}
const cards = p => p.$$eval('#logList > details.day', ds => ds.map(d => ({ date: d.dataset.date, open: d.open, chips: [...d.querySelectorAll('.day-chips .chip')].map(c => c.textContent), body: d.querySelector('.day-body').textContent.trim().length > 0 })));
const tap = async (p, d) => { await p.click(`details.day[data-date="${d}"] > summary`); await p.waitForTimeout(350); };

{ // ---- default state, chips, order, toggle ----
  const { c, p } = await open();
  let cs = await cards(p);
  ok('newest day on top: today, yesterday, 2 days ago …', cs[0].date === DAY && cs[1].date === Y1 && cs[2].date === Y2 && cs.every((x, i) => !i || x.date < cs[i - 1].date));
  ok("today's card expanded by default (details visible)", cs[0].open && cs[0].body);
  ok('every other day collapsed by default (no body built)', cs.slice(1).every(x => !x.open && !x.body), `${cs.filter(x => x.open).length} open`);
  ok('collapsed header chips: weight, sleep, kcal, sessions', JSON.stringify(cs[1].chips) === JSON.stringify(['80.4 kg', '7.5 h', '1,900 kcal', '2 sessions']), JSON.stringify(cs[1].chips));
  ok('header chips: rest day / missed / today', cs[2].chips.join() === 'Rest' && cs.find(x => x.date === addD(DAY, -3)).chips.join() === 'Missed' && cs[0].chips.join() === '80.1 kg');
  await tap(p, Y1);
  cs = await cards(p);
  ok('tap a header → that day expands with its full details', cs[1].open && cs[1].body && (await p.textContent(`details.day[data-date="${Y1}"] .day-body`)).includes('Session A'));
  await tap(p, Y1);
  ok('tap again → collapses', !(await cards(p))[1].open);
  await p.focus(`details.day[data-date="${Y2}"] > summary`); await p.keyboard.press('Enter'); await p.waitForTimeout(350);
  ok('keyboard: Enter on a header toggles it', (await cards(p))[2].open);
  // animation runs (motion allowed)
  await p.click(`details.day[data-date="${addD(DAY, -4)}"] > summary`);
  const anim = await p.evaluate(d => document.querySelector(`details.day[data-date="${d}"] .day-body`).getAnimations().length, addD(DAY, -4));
  await p.waitForTimeout(350);
  ok('expand/collapse is animated (height transition)', anim > 0);
  // manual state survives re-renders; new logs on top
  await tap(p, DAY); // collapse today by hand
  await p.evaluate(() => document.querySelector('#nav button[data-page="running"]').click());
  for (const [km, t] of [['3', '18'], ['5', '27']]) { await p.fill('#runDistance', km); await p.fill('#runTime', t); await p.click('form[data-form="run"] button[type=submit]'); await p.waitForTimeout(1700); } // the run form blocks double submits for 1.5 s
  await p.evaluate(() => document.querySelector('#nav button[data-page="tracking"]').click()); await p.waitForTimeout(200);
  cs = await cards(p);
  ok('manual choices kept after new logs + re-render (today collapsed, yesterday-2 open)', !cs[0].open && cs[2].open && !cs[1].open);
  ok('header updates with the new logs (2 sessions today)', cs[0].chips.includes('2 sessions'), cs[0].chips.join());
  await tap(p, DAY);
  const runs = await p.$$eval(`details.day[data-date="${DAY}"] .log-sec`, secs => { const r = secs.find(s => s.querySelector('h4').textContent.startsWith('RUNNING')); return [...r.querySelectorAll('.log-rec')].map(x => x.textContent); });
  ok('new logs appear on top within the day (5 km run above 3 km run)', runs.length === 2 && runs[0].includes('5.00 km') && runs[1].includes('3.00 km'), runs.map(x => x.slice(0, 20)).join(' | '));
  await p.reload(); await p.waitForSelector('#logList details.day'); await p.waitForTimeout(300);
  cs = await cards(p);
  ok('reload → back to defaults (only today expanded)', cs[0].open && cs.slice(1).every(x => !x.open));
  await c.close();
}
{ // ---- reduced motion ----
  const { c, p } = await open({ reduce: true });
  await p.click(`details.day[data-date="${Y1}"] > summary`);
  const r = await p.evaluate(d => ({ open: document.querySelector(`details.day[data-date="${d}"]`).open, anims: document.querySelector(`details.day[data-date="${d}"] .day-body`).getAnimations().length }), Y1);
  ok('reduced motion: expands instantly, no animation', r.open && r.anims === 0);
  await p.click(`details.day[data-date="${Y1}"] > summary`);
  ok('reduced motion: collapses instantly', !(await p.evaluate(d => document.querySelector(`details.day[data-date="${d}"]`).open, Y1)));
  await c.close();
}
{ // ---- midnight rollover while the app stays open (timer) ----
  const { c, p } = await open({ at: `${DAY}T23:59:00`, install: true });
  await p.clock.runFor(1000); await p.waitForSelector('#logList details.day');
  await p.click(`details.day[data-date="${Y1}"] > summary`); await p.clock.runFor(400);
  let cs = await cards(p);
  ok('23:59 on 20 Dec: today on top expanded; yesterday opened by hand', cs[0].date === DAY && cs[0].open && cs[1].open);
  const dayBefore = (await p.textContent('.log-today-head strong')).trim();
  await p.clock.runFor(90_000); await p.waitForTimeout(100);
  cs = await cards(p);
  ok('00:00 → new day card on top, expanded', cs[0].date === NEXT && cs[0].open && cs[0].chips.join() === 'Today', JSON.stringify(cs[0]));
  ok('00:00 → yesterday (20 Dec) auto-collapsed; manual choices cleared', cs[1].date === DAY && !cs[1].open && !cs[2].open);
  ok('00:00 → the Logs "Today" heading moves on (28 → 29 Dec)', dayBefore.includes('28 DECEMBER') && (await p.textContent('.log-today-head strong')).includes('29 DECEMBER'), `${dayBefore} → ${(await p.textContent('.log-today-head strong')).trim()}`);
  await c.close();
}
for (const ev of ['visibilitychange', 'focus', 'pageshow']) { // ---- resume after sleep: timers did not run ----
  const { c, p } = await open({ at: `${DAY}T23:50:00`, install: true });
  await p.clock.runFor(1000); await p.waitForSelector('#logList details.day');
  await p.clock.setSystemTime(new Date(`${NEXT}T08:00:00`)); // clock jumps, no timers fired (phone asleep / app in background)
  const before = (await cards(p))[0].date;
  await p.evaluate(e => (e === 'visibilitychange' ? document : window).dispatchEvent(new Event(e)), ev); await p.waitForTimeout(100);
  const cs = await cards(p);
  ok(`resume (${ev}) after midnight → rollover without reload`, before === DAY && cs[0].date === NEXT && cs[0].open && !cs[1].open);
  await c.close();
}
{ // ---- phones: layout ----
  const bad = [];
  for (const w of [320, 360, 390, 430]) {
    const { c, p } = await open({ w, h: 800 });
    const r = await p.evaluate(() => {
      const sw = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const over = [...document.querySelectorAll('#logList details.day')].some(d => { const box = d.getBoundingClientRect(); return [...d.querySelectorAll('summary *')].some(x => { const r = x.getBoundingClientRect(); return r.width && (r.right > box.right + 1 || r.left < box.left - 1); }); });
      const first = document.querySelector('#logList details.day').getBoundingClientRect();
      return { sw, over, firstTop: first.top };
    });
    if (r.sw > 0 || r.over || r.firstTop > 800) bad.push(`@${w}: ${JSON.stringify(r)}`);
    await tap(p, Y1); // tap works on touch screens too
    if (!(await cards(p))[1].open) bad.push(`@${w}: tap failed`);
    await c.close();
  }
  ok('320/360/390/430: headers fit the card, no horizontal scroll, today on the first screen, tap works', bad.length === 0, bad.join(' | '));
}
print();
await b.close();
