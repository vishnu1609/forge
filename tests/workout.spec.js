/* The workout screen: one tap a set, undo, reps left, the end screen. Made-up data, a pretend Tuesday 22 December 2026 (Lower A), no real database. */
const { test, expect } = require('@playwright/test'); const { fake } = require('./time');
const SQUAT = 'Barbell Back Squat (high bar)', RDL = 'Barbell Romanian Deadlift', T = '2026-12-22', L = (e, w, r, id) => ({ date: '2026-12-15', session: 'Lower A (Heavy)', exercise: e, weight: w, sets: r.split(',').length, reps: r, id });
const LAST = [L(SQUAT, 100, '6,6,6,6', 1), L(RDL, 90, '8,8,7', 2)], errs = new WeakMap(), P = '#fxPlayer ';
const whoop = v => ({ v: 2, at: Date.parse(T + 'T07:00:00'), work: [], days: [], old: false, rec: { v, hrv: 40, rhr: 60, day: T }, strain: null, sleep: null });
async function open(page, store = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'install', { time: new Date(T + 'T07:12:00') });
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', JSON.stringify({ noHome: true })); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { workout: LAST, day: { [T]: { sore: 0, energy: 1, time: 0, at: 1 } }, ...store });
  await page.goto('./'); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 }); await page.locator('#hero [data-start]').click(); await expect(page.locator('#fxPlayer')).toBeVisible();
}
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k), px = (page, k) => page.locator(`${P}[data-px="${k}"]`), left = (page, v) => page.locator(`${P}[data-left="${v}"]`).click(), ex = async (page, i = 0) => (await stored(page, 'active')).ex[i].sets.map(s => (s.done ? '*' : '') + s.w + 'x' + s.r);
const sets = async (page, n) => { for (let i = 0; i < n; i++) { await px(page, 'log').click(); if (await px(page, 'skip').count()) await px(page, 'skip').click(); } };
const end = async page => { await px(page, 'finish').first().click(); await px(page, 'save').click(); await expect(page.locator('.px-done')).toBeVisible(); };
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('one tap saves the set exactly as the button says, and rest starts by itself', async ({ page }) => {
  await open(page); await expect(page.locator('.px-why')).toHaveText('Go up 5 kg. Last time 100 kg × 6, 6, 6, 6'); await expect(px(page, 'log')).toHaveText('Done, 105 kg × 4'); await expect(page.locator('.px-undo')).toBeHidden(); await page.locator('[data-dr="1"]').click(); await expect(px(page, 'log')).toHaveText('Done, 105 kg × 5'); await page.locator('#pxW').fill('102.5'); await expect(px(page, 'log')).toHaveText('Done, 102.5 kg × 5');
  await px(page, 'log').click(); expect((await ex(page))[0]).toBe('*102.5x5'); await expect(page.locator('#pxRest')).toBeVisible(); await expect(page.locator('#pxRest')).toHaveText(/^(3:00|2:5\d)$/); await expect(page.locator('.px-undo')).toContainText('Set 1 saved, 102.5 kg × 5');
});

test('undo: always there, steps back set by set across lifts, survives a reload', async ({ page }) => {
  await open(page); const before = await ex(page); await sets(page, 4); await expect(page.locator('.px-name h1')).toHaveText(RDL); await expect(page.locator('.px-undo')).toContainText('Barbell Back Squat set 4 saved, 105 kg × 4'); await px(page, 'log').click(); await expect(px(page, 'undo')).toBeVisible();
  await page.reload(); await page.locator('[data-resume]:visible').first().click(); await px(page, 'undo').click(); await expect(page.locator('.px-name h1')).toHaveText(RDL); await expect(px(page, 'log')).toBeVisible();
  for (let i = 0; i < 4; i++) { await px(page, 'undo').click(); await expect(page.locator('.px-name h1')).toHaveText('Barbell Back Squat'); } expect(await ex(page)).toEqual(before); await expect(page.locator('.px-undo')).toBeHidden();
});
test('undo keeps what he typed so it can be corrected, and puts the later sets back', async ({ page }) => {
  await open(page); await page.locator('#pxW').fill('150'); await px(page, 'log').click(); expect((await ex(page))[1]).toMatch(/^150x/); await px(page, 'undo').click(); await expect(page.locator('#pxW')).toHaveValue('150'); expect((await ex(page)).slice(1)).toEqual(['105x4', '105x4', '105x4']); expect((await stored(page, 'active')).ex[0].sets.some(s => s.pr)).toBe(false);
});

for (const [v, w, says] of [[0, 100, '5 kg less, because you had 0 left'], [1, 105, 'Same again'], [3, 105, 'Same again'], [4, 110, '5 kg more']]) test(`reps left ${v}: next set ${w} kg, with the reason`, async ({ page }) => {
  await open(page); await px(page, 'log').click(); await left(page, v); const n = page.locator('.px-next'); await expect(n).toContainText(`Next: ${w} kg × 4`); await expect(n).toContainText(says); expect(await ex(page)).toEqual(['*105x4', `${w}x4`, `${w}x4`, `${w}x4`]); await expect(page.locator(`[data-left="${v}"]`)).toBeFocused();
  if (w !== 105) { await px(page, 'keep').click(); await expect(n).toContainText('Next: 105 kg × 4'); expect((await ex(page))[1]).toBe('105x4'); await left(page, v); await expect(n).toContainText(`Next: ${w} kg`); }
  await px(page, 'skip').click(); await expect(px(page, 'log')).toHaveText(`Done, ${w} kg × 4`); await expect(page.locator('#pxW')).toHaveValue(String(w));
});
test('reps left can be taken back, ignored, and never adds up to more than one step', async ({ page }) => {
  await open(page); await px(page, 'log').click(); for (const v of [4, 0, 4]) await left(page, v); expect((await ex(page))[1]).toBe('110x4'); await left(page, 4); expect((await ex(page))[1]).toBe('105x4'); await expect(page.locator('[data-left][aria-pressed="true"]')).toHaveCount(0);
});
test('the rest screen fits, with Something hurts within reach', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 667 }); await open(page); await px(page, 'log').click(); await left(page, 0); expect(await page.evaluate(() => Math.round(document.querySelector('.px-fold').getBoundingClientRect().bottom - document.querySelector('#pxFoot').getBoundingClientRect().top))).toBeLessThanOrEqual(1); await px(page, 'pain').click(); await expect(page.locator('#fxSheet')).toBeVisible();
});
test('on a Normal day, 4 or more left does not add weight', async ({ page }) => {
  await open(page, { whoop: whoop(50) }); await px(page, 'log').click(); await left(page, 4); await expect(page.locator('.px-next')).toContainText('Same weight, because it is a Normal day'); expect((await ex(page))[1]).toMatch(/^100x/);
});
test('an empty bar never gets lighter: one rep fewer instead', async ({ page }) => {
  await open(page); await page.locator('#pxW').fill('20'); await px(page, 'log').click(); await left(page, 0); expect((await ex(page))[1]).toBe('20x3'); await expect(page.locator('.px-next')).toContainText('One rep fewer');
});
test('Edit changes the next set while the rest clock keeps running', async ({ page }) => {
  await open(page); await px(page, 'log').click(); await px(page, 'edit').click(); await expect(page.locator('#pxW')).toBeVisible(); await expect(px(page, 'skip')).toHaveText(/Skip rest, 2:5\d|Skip rest, 3:00/); await page.locator('#pxW').fill('95'); await px(page, 'skip').click(); await expect(px(page, 'log')).toHaveText('Done, 95 kg × 4'); await px(page, 'log').click(); expect((await ex(page))[1]).toBe('*95x4');
});
test('when rest runs out by itself the next set is ready, with undo', async ({ page }) => {
  await open(page); await px(page, 'log').click(); await page.clock.fastForward(181000); await expect(page.locator('#pxRest')).toHaveText('Go'); await expect(px(page, 'skip')).toHaveText('Ready'); await page.clock.fastForward(8000); await expect(px(page, 'log')).toHaveText('Done, 105 kg × 4'); await expect(px(page, 'undo')).toBeVisible(); await expect(page.locator('#pxW')).toBeVisible();
});

test('the end: compared with last time, new best, and next weights that the next workout really uses', async ({ page }) => {
  await open(page); await sets(page, 4); await page.locator('#pxR').fill('8'); await sets(page, 3); await end(page); const D = page.locator('.px-done'); await expect(D).toContainText('1 new best'); await expect(D).toContainText('Heaviest yet, was 100 kg'); const today = 105 * 16, rdl = (await stored(page, 'workout')).filter(l => l.date === T && l.exercise === RDL).reduce((t, l) => t + l.weight * l.reps.split(',').reduce((a, b) => a + +b, 0), 0), was = 100 * 24 + 90 * 23, c = Math.round(((today + rdl) / was - 1) * 100);
  await expect(page.locator('.px-vs')).toContainText(`${Math.abs(c)}% ${c > 0 ? 'more' : 'less'} than last time. ${was.toLocaleString('en-US')} kg on 15 December, also 7 sets`); const rows = await page.locator('.px-out').last().locator('li').evaluateAll(l => l.map(x => [x.querySelector('span').firstChild.textContent, parseFloat(x.querySelector('b').textContent)]));
  await px(page, 'exit').click(); await fake(page, 'setFixedTime', new Date('2026-12-29T07:12:00')); await page.reload(); const next = await page.evaluate(() => window.forgeUI.coachData().today.lifts); for (const [n, w] of rows) expect(next.find(x => x.startsWith(n))).toContain(` at ${w} kg`); expect(rows.length).toBe(2);
});
test('the end, first time: no invented comparison', async ({ page }) => {
  await open(page, { workout: [] }); await page.locator('#pxW').fill('60'); await sets(page, 1); await end(page); await expect(page.locator('.px-vs')).toHaveText('Your first Lower A here. Next time you will see how it compares.'); await expect(page.locator('.px-done')).not.toContainText(/NaN|undefined|null|Infinity|than last time/);
});
test('a home workout is only compared with home workouts', async ({ page }) => {
  await open(page, { day: { [T]: { sore: 0, energy: 1, time: 0, home: true, at: 1 } } }); await page.locator('#pxW').fill('20'); await sets(page, 1); await end(page); await expect(page.locator('.px-vs')).toContainText('Your first Lower A at home'); expect((await stored(page, 'sessions'))[0]).toMatchObject({ home: 1, sets: 1 });
});
test('a damaged undo list cannot break a workout', async ({ page }) => {
  await open(page); await px(page, 'log').click(); await px(page, 'min').click(); await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('forge_active')); a.undo = [null, 5, { n: 'x' }, { n: a.ex[0].name, s: 99, was: 'no' }]; localStorage.setItem('forge_active', JSON.stringify(a)); }); await page.reload(); await page.locator('[data-resume]:visible').first().click(); await expect(px(page, 'skip')).toBeVisible(); await px(page, 'skip').click(); await px(page, 'log').click(); await expect(px(page, 'undo')).toBeVisible();
});

test('every lift on every day: one screen, no scrolling, big targets, labels, nothing cut off', async ({ page, isMobile }) => {
  test.setTimeout(90000); await page.setViewportSize(isMobile ? { width: 375, height: 667 } : { width: 1280, height: 800 }); await open(page); await sets(page, 1); const bad = [];
  const look = () => page.evaluate(() => { const q = document.querySelector('#fxPlayer'), f = document.querySelector('.px-fold').getBoundingClientRect(), t = document.querySelector('#pxFoot').getBoundingClientRect(), B = [...q.querySelectorAll('button, summary, input')].filter(x => x.offsetParent), n = document.querySelector('.px-name h1').textContent; return [q.scrollWidth > innerWidth && 'wide', f.bottom > t.top + 1 && 'under the button by ' + Math.round(f.bottom - t.top), ...B.filter(x => (x.offsetHeight || 44) < 44 || x.tagName === 'BUTTON' && !x.querySelector('em') && x.scrollWidth > x.clientWidth + 1 || !(x.getAttribute('aria-label') || x.textContent).trim()).map(x => 'control ' + (x.textContent || x.id))].filter(Boolean).map(x => n + ': ' + x); });
  for (const id of ['lower-a', 'upper-a', 'upper-b', 'lower-b']) { if (id !== 'lower-a') { await page.evaluate(id => { const a = JSON.parse(localStorage.getItem('forge_active')); localStorage.setItem('forge_active', JSON.stringify({ id, date: a.date, start: a.start, idx: 0, rest: null, ex: window.forgeData.PROGRAM[id].ex.map(e => ({ name: e.name, why: 'First time logging this. Pick a weight you could lift 12 times.', range: String(e.lo || 8), sets: [1, 2, 3].map(() => ({ w: 20, r: 8, done: false })) })) })); }, id); await page.reload(); await page.locator('[data-resume]:visible').first().click(); await sets(page, 1); }
    for (let i = 0; i < 14; i++) { bad.push(...await look()); const n = px(page, 'next'); if (await n.isDisabled()) break; await page.evaluate(() => document.querySelector('[data-px="next"]').click()); } }
  expect([...new Set(bad)].join('\n')).toBe('');
});
