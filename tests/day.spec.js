/* The decision of the day. Made-up data, a pretend Tuesday 22 December 2026 (Lower A), no real database. */
const { test, expect } = require('@playwright/test'); const { fake } = require('./time');
const SQUAT = 'Barbell Back Squat (high bar)', T = '2026-12-22', NOW = T + 'T07:12:00';
const whoop = (v, day = T) => ({ v: 2, at: Date.parse(NOW), work: [], days: [], old: false, rec: { v, hrv: 40, rhr: 60, day }, strain: null, sleep: null });
const squat = { date: '2026-12-15', session: 'Lower A (Heavy)', exercise: SQUAT, weight: 100, sets: 4, reps: '6,6,6,6', id: 1 };
const errs = new WeakMap();
async function open(page, store = {}, { hash = '', now = NOW } = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'setFixedTime', new Date(now));
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', JSON.stringify({ noHome: true })); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, store);
  await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const H = '#hero ', tap = (page, k, v) => page.locator(`${H}[data-dc="ask"][data-k="${k}"][data-v="${v}"]`).click();
const answer = async (page, sore, energy, time = 0) => { await tap(page, 'sore', sore); await tap(page, 'energy', energy); await tap(page, 'time', time); };
const call = page => page.locator(H + 'h1'), sub = page => page.locator(H + '.fx-sub'), why = page => page.locator(H + '.dc-r');
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('every answer: Push needs a good sign and nothing against it, and worse answers never train harder', async ({ page }) => {
  await open(page); const bad = await page.evaluate(() => {
    const D = window.forgeDay, rank = { rest: 0, easy: 1, normal: 2, push: 3 }, out = [], R = [null, 10, 33, 34, 66, 67, 95], opt = [null, 0, 1, 2]; const f = o => D.decide({ kind: 'lower', streak: 0, again: false, ...o });
    for (const rec of R) for (const sore of opt) for (const energy of opt) for (const again of [false, true]) for (const streak of [0, 5]) for (const deload of [false, true]) {
      const c = { rec, sore, energy, again, streak, deload }, r = f(c), say = m => out.push(m + ' ' + JSON.stringify(c) + ' ' + JSON.stringify(r)); if (rec == null && sore == null && energy == null) { if (r) say('decided on nothing'); continue; }
      if (!rank.hasOwnProperty(r.v) || !r.because || /undefined|null|NaN/.test(r.because)) say('no reason'); if (deload && rank[r.v] > 1) say('deload trained hard'); if (r.v === 'push' && (rec != null && rec < 34 || sore > 0 || energy === 0 || again || streak >= 4)) say('push with a bad sign');
      if (sore != null && sore < 2 && rank[f({ ...c, sore: sore + 1 }).v] > rank[r.v]) say('sorer trains harder'); if (energy > 0 && rank[f({ ...c, energy: energy - 1 }).v] > rank[r.v]) say('tireder trains harder'); if (rec > 10 && rank[f({ ...c, rec: 10 }).v] > rank[r.v]) say('less recovered trains harder');
    } return out;
  }); expect(bad.slice(0, 5)).toEqual([]);
});

test('every week: moved workouts never put two leg days or two upper days together', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => {
    const days = ['21', '22', '23', '24', '25', '26', '27'].map(d => '2026-12-' + d), base = ['upper-a', 'lower-a', '', 'upper-b', 'lower-b', 'boxing', ''], kind = i => i ? i.split('-')[0].replace('boxing', 'box') : '', out = []; let n = 0;
    for (let now = 0; now < 7; now++) for (let mask = 0; mask < 1 << now; mask++) for (const skip of [0, 1]) for (const since of [days[0], days[now]]) {
      const plan = {}, done = {}; days.forEach((d, i) => { plan[d] = base[i]; done[d] = i < now && mask >> i & 1 && base[i] ? base[i] : null; }); const from = days[now + skip] || '2026-12-28', p = window.forgeDay.shuffle({ days, plan, done, from, since, kind, next: 'upper' }); n++; if (!p) { out.push('none'); continue; }
      const seq = days.map(d => done[d] || p.plan[d]); const moved = new Set(p.moved.map(m => m.to)); days.forEach((d, i) => { if (moved.has(d)) { if (d < from || done[d]) out.push('moved into a used day'); [i - 1, i + 1].forEach(j => { if (days[j] >= from || done[days[j]]) if (kind(seq[i]) !== 'box' && kind(seq[i]) && kind(seq[i]) === kind(seq[j])) out.push([now, mask, seq].join()); }); } });
      const ids = seq.filter((x, i) => x && (done[days[i]] || days[i] >= from)); if (new Set(ids).size !== ids.length) out.push('twice ' + seq);
    } return { n, out: [...new Set(out)].slice(0, 5) };
  }); expect(r.out).toEqual([]); expect(r.n).toBeGreaterThan(300);
});

for (const [name, rec, a, verdict, line, reason, sets, w] of [
  ['recovered and fresh', 74, [0, 1], 'Push', 'Lower A, all 34 sets', 'Recovery is 74% and nothing is sore. Add weight on 1 lift.', 4, '105'],
  ['middling', 52, [0, 1], 'Normal', 'Lower A, all 34 sets', 'keep the same weights as last time', 4, '100'],
  ['no score, tired and a bit sore', null, [1, 0], 'Easy', 'Lower A, 21 of 34 sets', 'Same weights, half the sets', 2, '100'],
  ['no score, feeling good', null, [0, 1], 'Push', 'Lower A, all 34 sets', 'Nothing is sore and energy is fine', 4, '105']
]) test(`check-in, ${name}: ${verdict}`, async ({ page }) => {
  await open(page, { workout: [squat], ...(rec == null ? {} : { whoop: whoop(rec) }) }); await expect(page.locator(H + '.dc-h')).toHaveText('How are you today?'); await answer(page, ...a);
  await expect(call(page)).toHaveText(verdict); await expect(sub(page)).toHaveText(line); await expect(why(page)).toContainText(reason); await expect(page.locator(H + '.fx-go')).toBeFocused();
  expect((await stored(page, 'day'))[T]).toMatchObject({ sore: a[0], energy: a[1], time: 0 }); await page.reload(); await expect(call(page)).toHaveText(verdict);
  await page.locator(H + '[data-start]').click(); await expect(page.locator('.px-sets li')).toHaveCount(sets); await expect(page.locator('#pxW')).toHaveValue(w);
});

test('Rest: one tap moves the workout to tomorrow, the week shows it, and undo puts it back', async ({ page }) => {
  await open(page, { workout: [squat], whoop: whoop(24) }); await answer(page, 2, 1); await expect(call(page)).toHaveText('Rest'); await expect(sub(page)).toHaveText('Lower A moves to tomorrow'); await expect(why(page)).toContainText('24%');
  await page.locator(H + '[data-dc="move"]').click(); await expect(call(page)).toHaveText('Rest'); const wed = page.locator('#fxWeek .fx-day').nth(2), tue = page.locator('#fxWeek .fx-day').nth(1); await expect(wed).toHaveAttribute('aria-label', /Lower A/); await expect(tue).toHaveAttribute('aria-label', /rest/); await expect(page.locator('#fxPlan h2')).toHaveText('Today’s mobility'); await expect(page.locator('#fxPlan .rt-row')).toHaveText(/Next lifts: Lower A\s*Tomorrow/);
  await page.reload(); await expect(wed).toHaveAttribute('aria-label', /Lower A/); await page.locator('#hero [data-dc="undo"]').click(); await expect(call(page)).toHaveText('Rest'); await expect(sub(page)).toHaveText('Lower A moves to tomorrow'); await expect(tue).toHaveAttribute('aria-label', /Lower A/); expect(await stored(page, 'workout')).toEqual([squat]);
});

test('Train anyway, Change and a new check-in all work, and the choice is marked as yours', async ({ page }) => {
  await open(page, { workout: [squat], whoop: whoop(24) }); await answer(page, 2, 1); await page.locator('[data-dc="anyway"]').click(); await expect(call(page)).toHaveText('Easy'); await expect(why(page)).toContainText('You chose this today');
  await page.locator('[data-dc="change"]').click(); await page.locator('#fxSheet [data-v="push"]').click(); await expect(page.locator('#fxSheet')).toBeHidden(); await expect(call(page)).toHaveText('Push'); await page.locator('[data-dc="why"]').click(); await expect(page.locator('#fxWhy')).toContainText('FORGE said Rest');
  await page.locator('[data-dc="change"]').click(); await page.locator('#fxSheet [data-dc="again"]').click(); await expect(page.locator('#fxSheet')).toBeHidden(); await expect(page.locator(H + '.dc-h')).toBeVisible(); await answer(page, 0, 1); await expect(call(page)).toHaveText('Easy'); await expect(why(page)).toContainText('Recovery is 24%');
});

test('Skip keeps the plan exactly as it was before this card', async ({ page }) => {
  await open(page, { workout: [squat] }); await page.locator('[data-dc="skip"]').click(); await expect(call(page)).toHaveText('Lower A'); await page.locator(H + '[data-start]').click(); await expect(page.locator('.px-sets li')).toHaveCount(4); await expect(page.locator('#pxW')).toHaveValue('105');
});

test('Why shows each number and where it came from, and says what was missing', async ({ page }) => {
  await open(page, { workout: [{ ...squat, date: '2026-12-18', session: 'Lower B (Light)' }], whoop: whoop(80, '2026-12-21'), fuel: { '2026-12-21': { meals: [0, 1], water: 3 } } }); await answer(page, 1, 0); await page.locator('[data-dc="why"]').click(); const W = page.locator('#fxWhy');
  await expect(W).toContainText('No score'); await expect(W).toContainText('it was not used'); await expect(W).toContainText('You said so at 7:12 am'); await expect(W).toContainText('Lower B, Friday 18 December'); await expect(W).toContainText(/\d+ of \d+ g/); await page.locator('[data-dc="why"]').click(); await expect(W).toBeHidden();
});

test('low protein yesterday holds the weights, one unlogged meal does not count', async ({ page }) => {
  await open(page); const f = food => page.evaluate(food => window.forgeDay.decide({ rec: 80, sore: 0, energy: 1, kind: 'lower', streak: 0, food }), food); expect((await f({ logged: 2, pro: 100, goal: 215 })).v).toBe('normal'); expect((await f({ logged: 2, pro: 100, goal: 215 })).because).toContain('100 of 215 g protein'); expect((await f({ logged: 1, pro: 40, goal: 215 })).v).toBe('push'); expect((await f({ logged: 3, pro: 215, goal: 215 })).v).toBe('push');
});

test('it never asks on a rest day, a boxing day, a finished day or mid-workout', async ({ page }) => {
  await open(page, { workout: [{ ...squat, date: T }] }); await expect(page.locator(H + '.dc-h')).toHaveCount(0); await expect(sub(page)).toHaveText('Done for today');
  for (const d of ['2026-12-23', '2026-12-26', '2026-12-27']) { await fake(page, 'setFixedTime', new Date(d + 'T09:00:00')); await page.reload(); await expect(page.locator(H + '.fx-row')).toBeVisible(); await expect(page.locator(H + '.dc-h')).toHaveCount(0); }
});

test('the coach never sees the check-in', async ({ page }) => {
  await open(page, { workout: [squat], whoop: whoop(24) }); await answer(page, 2, 0); const said = await page.evaluate(() => JSON.stringify([window.forgeUI.coachData(), window.forgeUI.coachProgram()])); expect(said).not.toMatch(/sore|energy is|check-in|24%|Easy day|Normal day|Push day/i);
});

test('check-ins and moved days are in the backup, and a damaged one cannot do harm', async ({ page }) => {
  await open(page, { workout: [squat], whoop: whoop(24) }); await answer(page, 2, 1); await page.locator('[data-dc="move"]').click(); const day = await stored(page, 'day'), wait = page.waitForEvent('download'); await page.evaluate(() => { window.forgeStore.backup(); }); const b = JSON.parse(require('fs').readFileSync(await (await wait).path(), 'utf8')); expect(b.app.day).toEqual(day);
  await page.evaluate(() => { localStorage.removeItem('forge_day'); }); b.app.day['2026-12-24'] = { id: '<img src=x onerror=window.hacked=1>', sore: 'x', pick: 'boom', time: 9e9 }; b.app.day.junk = { sore: 1 };
  await page.evaluate(t => window.forgeStore.restore(new File([t], 'b.json')), JSON.stringify(b)); await expect(page.locator('#fxWeek .fx-day').nth(2)).toHaveAttribute('aria-label', /Lower A/); const now = await stored(page, 'day'); expect(now['2026-12-24']).toBeUndefined(); expect(now.junk).toBeUndefined(); expect(now[T].sore).toBe(2); expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

test('fits the phone, big targets, labels on everything, nothing hidden under the tab bar', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 667 } : { width: 1280, height: 800 }); await open(page, { workout: [squat], whoop: whoop(24) });
  const look = () => page.evaluate(() => { const V = [...document.querySelectorAll('#hero button')].filter(b => b.offsetParent && b.closest('.fx-herotext')).map(b => ({ h: b.getBoundingClientRect().height, w: b.scrollWidth - b.clientWidth, t: (b.getAttribute('aria-label') || b.textContent).trim() })), h = document.querySelector('#hero').getBoundingClientRect(), x = document.querySelector('#fxHeroText').getBoundingClientRect(); return { small: V.filter(b => b.h < 44), cut: V.filter(b => b.w > 1), blank: V.filter(b => !b.t).length, wide: document.documentElement.scrollWidth - innerWidth, over: x.top < h.top + 60 }; });
  const good = { small: [], cut: [], blank: 0, over: false }; let r = await look(); expect(r).toMatchObject(good); expect(r.wide).toBeLessThanOrEqual(0); await answer(page, 2, 1); r = await look(); expect(r).toMatchObject(good); await page.locator('[data-dc="anyway"]').click(); r = await look(); expect(r).toMatchObject(good); await page.locator('[data-dc="why"]').click(); expect((await look()).wide).toBeLessThanOrEqual(0);
});
