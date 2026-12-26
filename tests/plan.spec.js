/* Phase 12: the coach's rules, one by one, then on the screen. Every number here is made up. */
const { test, expect } = require('@playwright/test'), { pass, fake } = require('./time'); require('../forge-rules.js'); const R = globalThis.forgeRules;
const T = '2026-12-23', add = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, BENCH = 'Barbell Flat Bench Press', JUNK = [undefined, null, NaN, Infinity, -5, 0, '', 'x', {}, [], true];

test.describe('rules', () => {
  test.beforeEach(({}, info) => { test.skip(info.project.name === 'desktop', 'no screen involved, once is enough'); });
  test('max: reps left count, 4 or more is 4, one rep is the weight itself', () => {
    expect(R.max(60, 8)).toBeCloseTo(76); expect(R.max(60, 8, 2)).toBeCloseTo(80); expect(R.max(60, 6, 4)).toBeCloseTo(R.max(60, 10)); expect(R.max(60, 6, 9)).toBeCloseTo(80); expect(R.max(100, 1)).toBe(100); expect(R.max(100, 1, 0)).toBe(100); expect(R.max(60, 8, -3)).toBeCloseTo(76);
    for (const j of JUNK) { expect(R.max(j, 8)).toBe(0); expect(R.max(60, j)).toBe(0); expect(R.max(60, 8, j)).toBeCloseTo(76); }
  });
  test('sessions: best set of each day, oldest first, and starting to answer is not read as getting stronger', () => {
    const S = (d, r, left) => ({ date: add(T, d), sets: [{ w: 60, r, ...(left == null ? {} : { left }) }] }), P = R.sessions([S(-1, 8, 2), S(-8, 8, 2), S(-15, 8), S(-22, 8)]);
    expect(P.map(p => p.date)).toEqual([-22, -15, -8, -1].map(d => add(T, d))); expect(new Set(P.map(p => p.y.toFixed(3))).size).toBe(1); expect(R.sessions([{ date: T, sets: [{ w: 0, r: 10 }] }, { date: 'soon', sets: [{ w: 9, r: 9 }] }, null, { date: T }, { date: T, sets: [null] }])).toEqual([]); for (const j of JUNK) expect(R.sessions(j)).toEqual([]);
  });
  const line = (k, n = 6, noise = 0) => Array.from({ length: n }, (_, i) => ({ date: add(T, -7 * (n - 1 - i)), y: 100 + k * i + (i % 2 ? noise : -noise) }));
  test('trend: up, down, flat, scatter that hides the line, and too early', () => {
    expect(R.trend(line(1), T)).toMatchObject({ s: 'up', n: 6, weeks: 5 }); expect(R.trend(line(1), T).month).toBeCloseTo(4.34, 1); expect(R.trend(line(-1), T).s).toBe('down'); expect(R.trend(line(0), T).s).toBe('flat'); expect(R.trend(line(.1), T).s).toBe('flat'); expect(R.trend(line(.5, 6, 5), T).s).toBe('flat');
    expect(R.trend(line(1, 3), T)).toMatchObject({ s: 'wait', why: 'few', have: 3, need: 4 }); expect(R.trend(line(1).map((p, i) => ({ ...p, date: add(T, i - 6) })), T).why).toBe('short'); expect(R.trend(line(1, 5).map(p => ({ ...p, date: add(p.date, -25) })), T).why).toBe('old'); expect(R.trend(line(1, 6).map(p => ({ ...p, date: T })), T).why).toBe('short');
    expect(R.trend(line(1).map(p => ({ ...p, date: add(p.date, 90) })), T).have).toBe(0); for (const j of JUNK) { expect(R.trend(j, T).s).toBe('wait'); expect(R.trend([{ date: j, y: 5 }, { date: T, y: j }], T).s).toBe('wait'); }
  });
  const row = (g, plan, week, state = 'up', lifts) => ({ g, plan, week, state, lifts: lifts || [{ name: 'A', sets: 4, times: 1, d: 0 }, { name: 'B', sets: 3, times: 1, d: 0 }] }), C = (rows, o) => R.sets({ rows, days: 60, since: null, deload: false, cut: false, ...o });
  test('sets: one change, one set, one lift, with the reason', () => {
    expect(C([row('chest', 14, 14), row('back', 17, 16)])).toEqual({ s: 'ok' }); expect(C([row('chest', 22, 21)])).toMatchObject({ s: 'change', why: 'over', d: -1, lift: 'A', from: 4, to: 3, next: 21 }); expect(C([row('chest', 16, 16, 'down')])).toMatchObject({ why: 'tired', d: -1 }); expect(C([row('chest', 8, 8)])).toMatchObject({ why: 'under', d: 1, lift: 'B', to: 4 }); expect(C([row('chest', 14, 14, 'flat')])).toMatchObject({ why: 'stuck', d: 1 });
    expect(C([row('chest', 14, 14, 'flat')], { cut: true })).toEqual({ s: 'ok' }); expect(C([row('chest', 12, 12, 'down')])).toEqual({ s: 'ok' }); expect(C([row('chest', 14, 5, 'flat'), row('back', 17, 9)])).toMatchObject({ s: 'finish', g: 'chest', week: 5 });
  });
  test('sets: never during a deload, too early, right after a change, or past the limits', () => {
    const x = [row('chest', 8, 8)]; expect(C(x, { deload: true }).s).toBe('deload'); expect(C(x, { days: 20 }).s).toBe('wait'); expect(C(x, { days: undefined }).s).toBe('wait'); expect(C(x, { since: 13 }).s).toBe('settling'); expect(C(x, { since: 14 }).s).toBe('change');
    expect(C([row('chest', 8, 8, 'up', [{ name: 'A', sets: 5, times: 1, d: 0 }, { name: 'B', sets: 3, times: 2, d: 0 }, { name: 'C', sets: 4, times: 1, d: 2 }])]).s).toBe('ok'); expect(C([row('chest', 25, 25, 'up', [{ name: 'A', sets: 2, times: 1, d: 0 }])]).s).toBe('ok'); expect(C([row('chest', 8, 8, 'up', [])]).s).toBe('ok');
    for (const j of JUNK) { expect(R.sets(j).s).toBe('none'); expect(C(j).s).toBe('none'); expect(C([j, row('wings', 5, 5), row('chest', j === 0 ? NaN : j, 5)]).s).toBe('none'); }
  });
  test('stuck lift: lighter first, then new reps, then a swap, each with a reason', () => {
    const c = { weeks: 4, range: true, alt: true }; expect(R.plateau(c)).toMatchObject({ k: 'reset', more: ['range', 'swap'] }); expect(R.plateau({ ...c, reset: 40 })).toMatchObject({ k: 'range' }); expect(R.plateau({ ...c, reset: 40 }).why).toContain('40 days ago'); expect(R.plateau({ ...c, reset: 70, ranged: 40 })).toMatchObject({ k: 'swap', more: ['reset'] }); expect(R.plateau({ ...c, reset: 200, ranged: 200 }).k).toBe('reset');
    expect(R.plateau({ weeks: 4, reset: 40 })).toMatchObject({ k: 'reset', more: [] }); expect(R.plateau({ weeks: 4, down: true }).why).toContain('tired'); expect(R.plateau({ ...c, weeks: 2 })).toBeNull(); for (const j of JUNK) expect(R.plateau(j)).toBeNull();
  });
  test('new rep range and the weight for it', () => {
    expect([R.range(4, 6), R.range(6, 8), R.range(8, 10), R.range(8, 12), R.range(15, 20)]).toEqual([[8, 10], [10, 12], [6, 8], [6, 8], [8, 12]]); expect(R.range(8, 10, true)).toBeNull(); expect(R.range(4, 6, true)).toEqual([8, 10]); expect(R.range(10, 5)).toBeNull();
    expect(R.load(100, 8, 2.5, 20)).toBe(75); expect(R.load(20, 10, 2.5, 20)).toBe(20); for (const j of JUNK) { expect(R.range(j, 10)).toBeNull(); expect(R.load(j, 8, 2.5, 20)).toBe(0); expect(R.load(100, 8, j === true ? 0 : j, 20)).toBe(0); }
    for (let e = 30; e < 300; e += 7) for (const [lo, hi] of [[4, 6], [8, 12], [15, 20]]) { const w = R.load(e, hi, 2.5, 2.5); if (w % 2.5 || R.max(w, hi, 2) > e + 1e-6) throw new Error([e, hi, w].join()); }
  });
  test('set 2: a real change only when set 1 was far off, inside safe limits, never up on an easier day', () => {
    const e = { lo: 8, hi: 12, step: 2.5, low: 20 }; expect(R.fix({ w: 60, r: 10 }, e)).toBeNull(); expect(R.fix({ w: 60, r: 7 }, e)).toBeNull(); expect(R.fix({ w: 60, r: 12, left: 2 }, e)).toBeNull(); expect(R.fix({ w: 60, r: 4 }, e)).toMatchObject({ k: 'hard', w: 47.5, r: 10 }); expect(R.fix({ w: 60, r: 12, left: 4 }, e)).toMatchObject({ k: 'easy', w: 65 }); expect(R.fix({ w: 60, r: 16 }, e, true)).toBeNull(); expect(R.fix({ w: 60, r: 4 }, e, true).w).toBe(47.5); expect(R.fix({ w: 60, r: 6, left: 4 }, e)).toBeNull(); expect(R.fix({ w: 20, r: 3 }, e)).toBeNull();
    const bad = []; for (let w = 5; w <= 200; w += 2.5) for (let r = 1; r <= 40; r++) for (const left of [undefined, 0, 4]) { const x = R.fix({ w, r, left }, { ...e, low: 2.5 }); if (x && (x.w / 2.5 % 1 || (x.k === 'hard' ? x.w >= w || x.w < Math.min(w - 2.5, w * .8 - 1.25) : x.w <= w || x.w > Math.max(w + 2.5, w * 1.1)))) bad.push([w, r, left, x.w]); } expect(bad).toEqual([]);
    for (const j of JUNK) { expect(R.fix(j, e)).toBeNull(); expect(R.fix({ w: 60, r: 3 }, j)).toBeNull(); expect(R.fix({ w: j === true ? 0 : j, r: 3 }, e)).toBeNull(); }
  });
  test('supersets: different muscles, no heavy lift, no walk, and the longer rest', () => {
    const e = (name, groups, rest = 60, o) => ({ name, groups, rest, sets: 3, ...o }); expect(R.pair(e('a', ['biceps']), e('b', ['triceps'], 45))).toEqual({ ok: true, rest: 60, go: 20, saves: 1 }); expect(R.pair(e('a', ['chest']), e('b', ['chest'])).ok).toBe(false); expect(R.pair(e('a', ['chest', 'triceps']), e('b', ['triceps'])).ok).toBe(false); expect(R.pair(e('a', ['quads'], 180), e('b', ['calves'])).why).toContain('heavy'); expect(R.pair(e('a', ['core'], 60, { meters: true }), e('b', ['calves'])).ok).toBe(false); expect(R.pair(e('a', ['core']), e('a', ['core'])).ok).toBe(false); expect(R.pair(e('a', ['biceps']), e('b', ['forearms'])).ok).toBe(false); expect(R.pair(e('a', ['triceps']), e('b', ['chest'])).ok).toBe(false); for (const j of JUNK) { expect(R.pair(j, e('b', ['calves'])).ok).toBe(false); expect(R.pair(e('b', ['calves']), j).ok).toBe(false); }
  });
  test('what if: half to all of the simple sum, capped at 300 kcal and four weeks', () => {
    const f = R.food(-150, 7); expect(f.a).toBeCloseTo(-.955, 2); expect(f.b).toBeCloseTo(-.477, 2); expect(R.food(150, 7).b).toBeCloseTo(.955, 2); expect(R.food(9000, 7)).toEqual(R.food(300, 7)); expect(R.food(0, 7)).toEqual({ a: 0, b: 0 }); expect(R.food(-150, -2)).toEqual({ a: 0, b: 0 }); expect([R.missed(2), R.missed(99), R.missed(-1), R.missed('2')]).toEqual([2, 4, 0, 0]); for (const j of JUNK) expect(R.food(j === -5 ? 0 : j, 7)).toEqual({ a: 0, b: 0 });
  });
});

/* ───────── on the screen ───────── */
const errs = new WeakMap(), sheet = page => page.locator('#fxSheet'), stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
async function open(page, store = {}, hash = '#progress') {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'install', { time: new Date(T + 'T12:00:00') });
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { cloud_config: { noHome: true }, program: { week: 12, from: '2026-12-21' }, ...store }); await page.goto('./' + hash); await pass(page, 6000); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
/* measured once movement has settled */
const wide = async page => { await page.waitForTimeout(500); return page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, (s => s.hidden || s.scrollWidth <= s.clientWidth)(document.querySelector('#fxSheet'))]); };
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });
const log = (d, exercise, weight, reps, id, o) => ({ date: add(T, d), session: 'Upper A (Push)', exercise, weight, sets: reps.split(',').length, reps, id, ...o });
const STALE = [[-42, 60, '6,6,6'], [-35, 62.5, '6,6,6'], [-28, 65, '5,5,5'], [-21, 65, '4,4,4'], [-14, 65, '4,4,4'], [-7, 65, '4,4,3']].map(([d, w, r], i) => log(d, BENCH, w, r, 900 + i));

test('strength trend says up, holding, or what is missing', async ({ page }) => {
  await open(page, { workout: Array.from({ length: 6 }, (_, i) => log(-7 * i - 1, BENCH, 70 - 2.5 * i, '5,5,5', i + 1)) }); await expect(page.locator('#fxLiftTrend')).toContainText('Up about'); await expect(page.locator('#fxLiftTrend')).toContainText('6 sessions over 5 weeks'); expect(await wide(page)).toEqual([true, true]);
  await page.evaluate(l => { localStorage.setItem('forge_workout', JSON.stringify(l)); window.dispatchEvent(new Event('forge:data')); }, STALE.slice(-2)); await expect(page.locator('#fxLiftTrend')).toContainText('2 of 4 sessions');
});
test('stuck again after going lighter: new reps, applied by a tap, used in the plan, undone and put back', async ({ page }) => {
  await open(page, { workout: STALE, program: { week: 12, from: '2026-12-21', resets: { 'barbell flat bench press': { w: 57.5, from: 65, date: add(T, -40) } } } }); await page.locator('#fxStuck [data-stuck]').click(); await expect(sheet(page)).toContainText('You already went lighter 40 days ago'); await expect(sheet(page)).toContainText('8–10 reps'); await expect(sheet(page).locator('[data-skpick]')).toHaveCount(2); expect((await stored(page, 'program')).range).toBeUndefined(); expect(await wide(page)).toEqual([true, true]);
  await page.locator('[data-sk="yes"]').click(); await expect(sheet(page)).toContainText('Set for next time'); expect((await stored(page, 'program')).range['barbell flat bench press']).toEqual({ lo: 8, hi: 10, at: T }); await page.locator('[data-sk="undo"]').click(); await expect(page.locator('[data-sk="yes"]')).toBeVisible(); expect((await stored(page, 'program')).range).toEqual({});
  await page.locator('[data-sk="yes"]').click(); const p = await page.evaluate(n => { const e = window.forgeUI.act.lift(n), p = window.forgeUI.liftPlan(e); return { lo: e.lo, hi: e.hi, w: p.w, why: p.why }; }, BENCH); expect(p).toMatchObject({ lo: 8, hi: 10 }); expect(p.w).toBeLessThan(65); expect(p.w).toBeGreaterThan(45); expect(p.why).toContain('instead of 4–6');
  await page.evaluate(n => { window.forgeUI.hideSheet(); window.forgeUI.openLift(n, 'upper-a'); }, BENCH); await page.locator('[data-untune]').click(); expect((await stored(page, 'program')).range).toEqual({}); expect((await stored(page, 'workout'))).toHaveLength(6);
});
test('the other fixes can be picked, and a swap from there works', async ({ page }) => { await open(page, { workout: STALE }); await page.locator('#fxStuck [data-stuck]').click(); await page.locator('[data-skpick="swap"]').click(); await page.locator('[data-sk="yes"]').click(); expect(Object.keys((await stored(page, 'program')).swap)).toEqual(['barbell flat bench press']); await page.locator('[data-sk="undo"]').click(); expect(Object.keys((await stored(page, 'program')).swap)).toEqual([]); });
test('damaged plan changes are ignored', async ({ page }) => { await open(page, { workout: STALE, program: { week: 12, from: '2026-12-21', vol: { 'barbell flat bench press': { d: 50, at: T }, x: null }, range: { 'barbell flat bench press': { lo: 'a', hi: 900, at: T } }, pairs: { 'upper-a': 'no' } } }); expect(await page.evaluate(n => { const e = window.forgeUI.act.lift(n); return [e.sets, e.lo, e.hi]; }, BENCH)).toEqual([4, 4, 6]); });
test('one more set: card, tap, undo, and not asked again for two weeks', async ({ page }) => {
  /* every planned lift done four weeks running at the same weight, in a phase that is not a cut */
  await open(page, { program: { week: 26, from: '2026-12-21' } }); await page.evaluate(([T]) => { const U = window.forgeUI, L = []; let id = 1; for (let w = 0; w < 5; w++) U.act.sessions().forEach((s, i) => s.ex.forEach(x => { const d = U.act.dayAt(T, -7 * w - 1 - i); L.push({ date: d, session: s.name, exercise: x.now.name, weight: 40, sets: x.now.sets, reps: Array(x.now.sets).fill(x.now.lo).join(','), id: id++ }); })); localStorage.setItem('forge_workout', JSON.stringify(L)); window.dispatchEvent(new Event('forge:data')); }, [T]);
  const c = page.locator('#fxSetTip'); await expect(c.locator('.ac')).toContainText('One more set'); await expect(c).toContainText('Biceps: 5 sets a week, below the 6 to 14'); await c.locator('[data-ac="yes"]').click(); const v = (await stored(page, 'program')).vol, k = Object.keys(v)[0]; expect(v[k]).toEqual({ d: 1, at: T }); await expect(c.locator('[data-ac="undo"]')).toBeVisible(); const n = await page.evaluate(k => [window.forgeUI.act.lift(k).sets, window.forgeUI.act.base(k).sets], k); expect(n[0]).toBe(n[1] + 1); expect(await wide(page)).toEqual([true, true]);
  await c.locator('[data-ac="undo"]').click(); expect((await stored(page, 'program')).vol).toEqual({}); await page.reload(); await pass(page, 6000); await expect(c).toContainText('Letting the last change settle');
});
test('what if: missed weeks and calories move the numbers, nothing is saved', async ({ page }) => {
  await open(page, { body: Array.from({ length: 12 }, (_, i) => ({ date: add(T, -3 * i), weight: 100 + i * .25, id: i + 1 })), workout: STALE }); const before = JSON.stringify(await stored(page, 'program')); await page.locator('[data-forecast]').click(); const w = page.locator('#wiOut'); await expect(w).toContainText('No change'); await expect(page.locator('.wi')).toContainText('What if'); await page.locator('[data-wi="miss"][data-v="2"]').click(); await expect(w).toContainText('The plan waits for you'); await page.locator('[data-wi="kcal"][data-v="-150"]').click(); await expect(w).toContainText('Nothing is saved'); expect(JSON.stringify(await stored(page, 'program'))).toBe(before); expect(await wide(page)).toEqual([true, true]);
  for (const b of await page.locator('[data-wi]').all()) expect(Math.round((await b.boundingBox()).height)).toBeGreaterThanOrEqual(48);
});

const start = async (page, id, name) => { await page.evaluate(() => { location.hash = '#train'; }); await page.locator(`[data-pick="${id}"]`).first().click(); await page.locator('[data-start]:visible').first().click(); await pass(page, 4000); await expect(page.locator('#pxW')).toBeVisible(); for (let i = 0; i < 14 && !(await page.locator('.px-more h2').first().textContent()).startsWith(name); i++) await page.locator('[data-px="next"]').click(); };
const set = async (page, w, r) => { await page.fill('#pxW', String(w)); await page.fill('#pxR', String(r)); await page.locator('[data-px="log"]').click(); await pass(page, 1200); };
test('set 1 far too hard: a lighter weight is offered, used by a tap, and Keep takes it back', async ({ page }) => {
  await open(page, {}, '#train'); await start(page, 'upper-a', 'Pec Deck'); await set(page, 60, 5); const f = page.locator('[data-px="fix"]'); await expect(page.locator('.px-next')).toContainText('You did 5, the aim is 10–12'); await expect(page.locator('#pxW')).toHaveValue('60'); await f.click(); expect(+(await page.inputValue('#pxW'))).toBeLessThan(55); await expect(f).toHaveCount(0); await expect(page.locator('.px-next')).toContainText('Changed from 60 kg');
  const fold = await page.evaluate(() => { const m = document.querySelector('.px-next').getBoundingClientRect(), f = document.querySelector('.px-foot').getBoundingClientRect(); return m.bottom <= f.top + 1; }); expect(fold).toBe(true); await page.locator('[data-px="keep"]').click(); await expect(page.locator('#pxW')).toHaveValue('60'); await expect(f).toHaveCount(0);
});
test('superset: offered with its rest, alternates, short change-over, then full rest, remembered next time', async ({ page }) => { test.slow(); /* many screens, minutes long without a graphics chip */
  await open(page, {}, '#train'); await start(page, 'upper-b', 'Incline Dumbbell Curl'); const box = page.locator('.px-ss'); await expect(box).toContainText('20 s to change over'); await box.locator('button').click(); const A = await stored(page, 'active'), a = A.ex[A.idx]; expect(a.with).toBeTruthy(); await expect(page.locator('.px-name span')).toContainText('Superset, set 1');
  await set(page, 12, 10); let now = await stored(page, 'active'); expect(now.ex[now.idx].name).toBe(a.with); expect(now.rest.total).toBe(20); await page.locator('[data-px="skip"]').click(); await set(page, 20, 12); now = await stored(page, 'active'); expect(now.ex[now.idx].name).toBe(a.name); expect(now.rest.total).toBeGreaterThanOrEqual(45);
  await page.evaluate(() => { localStorage.removeItem('forge_active'); }); await page.reload(); await pass(page, 6000); await start(page, 'upper-b', 'Incline Dumbbell Curl'); await expect(box).toContainText('Split them'); await box.locator('button').click(); await expect(box).toContainText('Pair them'); expect((await stored(page, 'program')).pairs['upper-b']).toEqual([]);
});
test('a loaded walk is timed, and the seconds and reps left are saved with the log', async ({ page }) => {
  await open(page, {}, '#train'); await start(page, 'lower-a', 'Farmer'); await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60000)); /* a slow computer must not add seconds of its own; a minute ahead, so the clock has not passed it before the order arrives */ await page.locator('[data-px="pace"]').click(); await page.clock.fastForward(3000 + 38200); await page.locator('[data-px="pace"]').click(); await expect(page.locator('.px-breath')).toHaveText('38 s. Tap Done'); await page.clock.resume(); await set(page, 30, 40);
  await page.locator('[data-px="finish"]').first().click(); await page.locator('[data-px="save"]').click(); await pass(page, 2000); const L = await stored(page, 'workout'); expect(L).toHaveLength(1); expect(L[0]).toMatchObject({ weight: 30, reps: '40', secs: '38' }); expect(L[0].left).toBeUndefined();
});
test('reps left are saved, and an old log without them still reads the same', async ({ page }) => {
  await open(page, { workout: [log(-7, 'Pec Deck Fly', 40, '10,10,10', 1)] }, '#train'); await start(page, 'upper-a', 'Pec Deck'); await set(page, 40, 11); await page.locator('[data-left="2"]').click(); await page.locator('[data-px="skip"]').click(); await set(page, 40, 10); await page.locator('[data-px="finish"]').first().click(); await page.locator('[data-px="save"]').click(); await pass(page, 2000);
  const L = (await stored(page, 'workout')).filter(l => l.date === T); expect(L).toHaveLength(1); expect(L[0]).toMatchObject({ reps: '11,10', left: '2,' }); const h = await page.evaluate(() => window.forgeUI.history('Pec Deck Fly')); expect(h[0].sets).toEqual([{ w: 40, r: 11, left: 2 }, { w: 40, r: 10 }]); expect(h[1].sets[0]).toEqual({ w: 40, r: 10 });
});

/* ───────── the plan itself, as agreed in December 2026 ───────── */
const PLAN = {
  'upper-a': 'Barbell Flat Bench Press 4, Seated Cable Row 3, Machine Shoulder Press 3, Pec Deck Fly 3, Cable Lateral Raise (cross-body) 3, Cable Face Pull (rope, high) 3, Dips (upright torso, tricep focus) 2, Overhead Cable Tricep Extension (rope) 3, Cable Pushdown (V-bar) 2, Plate Neck Extension (face down) 2, Plate Neck Curl (face up) 2',
  'lower-a': 'Barbell Back Squat (high bar) 4, Barbell Romanian Deadlift 3, Leg Press (narrow stance, quad focus) 3, Seated Leg Curl 2, Machine Hip Adduction 2, Standing Calf Raise (machine) 4, Seated Calf Raise 2, Farmer\u2019s Walk (heavy DBs) 3, Dead Bug 2, Pallof Press (cable) 2, Wrist Curl + Reverse Wrist Curl (superset) 2',
  'upper-b': 'Chest-Supported Row (machine or DB) 4, Weighted Chin-Ups (supinated grip) 4, Incline Dumbbell Press (30°) 3, Straight-Arm Cable Pulldown 2, High-to-Low Cable Fly 2, Reverse Pec Deck Fly 3, Single-Arm Cable Lateral Raise (behind body) 3, Incline Dumbbell Curl (45° bench) 3, Hammer Curl (alternating) 2, Dumbbell Shrugs (heavy) 3, Reverse Crunch (decline bench) 2',
  'lower-b': 'Bulgarian Split Squat (dumbbells) 3, Single-Leg Romanian Deadlift (dumbbell) 3, Leg Extension 3, Seated Leg Curl 3, Hip Thrust (barbell) 3, Hip Abductor Machine 2, Standing Calf Raise (machine) 3, Lying Leg Raise (flat bench) 2, Cable Crunch (kneeling) 3, Hyperextension (back extension) 2'
};
test('the plan is the agreed one, and lifts taken out keep their old logs and their page', async ({ page }) => {
  await open(page, { workout: [log(-40, 'Barbell Shrugs (heavy)', 100, '10,10,10', 1), log(-40, 'Reverse EZ Bar Curl', 25, '12,12', 2, { session: 'Upper B (Pull)' })] }, '#train'); const got = await page.evaluate(() => { const P = window.forgeData.PROGRAM, o = {}; for (const d of ['upper-a', 'lower-a', 'upper-b', 'lower-b']) o[d] = P[d].ex.map(e => `${e.name} ${e.sets}`).join(', ').replace(/'/g, '\u2019'); return o; }); expect(got).toEqual(PLAN);
  expect(await page.evaluate(() => ['Barbell Shrugs (heavy)', 'Reverse EZ Bar Curl'].map(n => { const e = window.forgeEx[n.toLowerCase()]; return [e.kind, e.bar, e.lo, e.hi, e.groups.length > 0]; }))).toEqual([['upper', true, 8, 10, true], ['upper', true, 10, 12, true]]);
  await page.locator('#fxNav [data-go="progress"]').click(); await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#fxLift option')].map(o => o.textContent).join())).toMatch(/Barbell Shrugs.*Reverse EZ|Reverse EZ.*Barbell Shrugs/); expect(await stored(page, 'workout')).toHaveLength(2);
});
test('weeks 7, 14 and 20 are lighter: half the sets, same weight', async ({ page }) => {
  await open(page, { program: { week: 6, from: '2026-12-21' } }, '#train'); const at = async w => { await page.evaluate(w => localStorage.setItem('forge_program', JSON.stringify({ week: w, from: '2026-12-21' })), w); return page.evaluate(() => window.forgeUI.plan().deload); }; const on = []; for (let w = 1; w <= 32; w++) if (await at(w)) on.push(w); expect(on).toEqual([7, 14, 20]);
});
test('a lighter week keeps a reset or new reps you accepted, at half the sets', async ({ page }) => {
  const look = o => page.evaluate(([n, o]) => { localStorage.setItem('forge_program', JSON.stringify({ week: 7, from: '2026-12-21', ...o })); const p = window.forgeUI.liftPlan(window.forgeUI.act.lift(n)); return { sets: p.sets, w: p.w, r: p.r, why: p.why }; }, [BENCH, o]), k = 'barbell flat bench press';
  await open(page, { workout: STALE }); expect(await look({})).toMatchObject({ sets: 2, w: 65 });
  const a = await look({ resets: { [k]: { w: 57.5, from: 65, date: T } } }); expect(a).toMatchObject({ sets: 2, w: 57.5 }); expect(a.why).toMatch(/^Deload week: half the sets\. Reset/);
  const b = await look({ range: { [k]: { lo: 8, hi: 10, at: T } } }); expect(b.sets).toBe(2); expect(b.w).toBeLessThan(65); expect(b.why).toContain('8–10');
});
