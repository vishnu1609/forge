/* Short on time, no gym, a missed day, something hurts. Made-up data, a pretend Tuesday 22 December 2026 (Lower A), no real database. */
const { test, expect } = require('@playwright/test'); const { fake } = require('./time');
const SQUAT = 'Barbell Back Squat (high bar)', T = '2026-12-22', squat = { date: '2026-12-15', session: 'Lower A (Heavy)', exercise: SQUAT, weight: 100, sets: 4, reps: '6,6,6,6', id: 1 };
const errs = new WeakMap(), S = '#fxSheet ';
async function open(page, store = {}, { now = T, hash = '' } = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'setFixedTime', new Date(now + 'T07:12:00'));
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', JSON.stringify({ noHome: true })); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { workout: [squat], ...store });
  await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const ok = (time = 0) => ({ day: { [T]: { sore: 0, energy: 1, time, at: 1 } } }), names = async page => (await stored(page, 'active')).ex.map(x => x.name);
const change = async (page, w) => { await page.locator('[data-dc="change"]').click(); await page.locator(`${S}[data-dc="${w}"]`).click(); };
const hurts = async (page, part) => { await page.locator('[data-px="pain"]').click(); await page.locator(`${S}[data-dc="part"][data-v="${part}"]`).click(); };
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('every session and time: it fits, the first two lifts stay, order holds, nothing is added', async ({ page }) => {
  await open(page); const bad = await page.evaluate(() => {
    const D = window.forgeDay, P = window.forgeData.PROGRAM, out = [];
    for (const id of ['upper-a', 'lower-a', 'upper-b', 'lower-b']) for (const easy of [1, .5]) for (const m of [20, 35, 50]) for (const pace of [.6, 1, 1.5]) {
      const L = P[id].ex.map(e => ({ e, n: Math.max(1, Math.ceil(e.sets * easy)) })), c = D.fit(L, m, pace), at = c.map(x => L.findIndex(y => y.e === x.e)), say = t => out.push([id, easy, m, pace, t].join(' '));
      if (at[0] !== 0 || at[1] !== 1) say('lost a main lift'); if (at.some((x, i) => i && x <= at[i - 1])) say('order'); c.forEach((x, i) => { if (x.n > L[at[i]].n || x.n < 1) say('sets'); }); if (D.mins(c, pace) > m && c.length > 2) say('too long ' + D.mins(c, pace)); if (D.mins(c, pace) > m && !(m === 20 || pace > 1)) say('over ' + D.mins(c, pace));
    } return out;
  }); expect(bad).toEqual([]);
});

test('35 min in the check-in shortens the card, the plan, Train and the workout itself', async ({ page }) => {
  await open(page, ok(35)); await expect(page.locator('#hero .fx-sub')).toHaveText('Lower A in 34 min, 12 of 29 sets'); await expect(page.locator('#fxPlan')).toContainText('Cut to about 34 min'); await page.locator('#hero [data-start]').click(); expect((await stored(page, 'active')).ex.map(x => x.sets.length)).toEqual([3, 3, 2, 2, 2]); await expect(page.locator('.px-clock')).toContainText('1 of 5');
  await page.reload(); expect((await names(page)).length).toBe(5); await page.goto('./#train'); await expect(page.locator('#fxLifts li')).toHaveCount(5);
});

test('Short on time: change minutes, see what is left out, start, or go back to full', async ({ page }) => {
  await open(page, ok()); await change(page, 'time'); await expect(page.locator(S + 'h1')).toContainText('Lower A in'); await page.locator(S + '[data-v="20"]').click(); await expect(page.locator(S + '[data-v="20"]')).toBeFocused(); await expect(page.locator(S)).toContainText('Left out today'); await expect(page.locator(S)).toContainText('Leg Press');
  await page.locator(S + '[data-v="0"]').click(); await expect(page.locator(S)).not.toContainText('Left out today'); await page.locator(S + '[data-v="35"]').click(); await page.locator('[data-dc="startnow"]').click(); await expect(page.locator('#fxPlayer')).toBeVisible(); expect((await names(page)).length).toBe(5);
});

test('real workout times change the estimate only after three workouts', async ({ page }) => {
  const days = ['2026-12-01', '2026-12-08', '2026-12-15'], w = days.map((d, i) => ({ ...squat, date: d, id: i + 1, sets: 8, reps: '6,6,6,6,6,6,6,6' })), s = n => days.slice(0, n).map((d, i) => ({ date: d, id: 'lower-a', secs: 2700, sets: 8, volume: 1, prs: [] }));
  await open(page, { ...ok(), workout: w, sessions: s(2) }); await change(page, 'time'); await expect(page.locator(S)).toContainText('more exact after three workouts'); const a = await page.locator(S + 'h1').textContent();
  await page.evaluate(v => localStorage.setItem('forge_sessions', JSON.stringify(v)), s(3)); await page.reload(); await change(page, 'time'); await expect(page.locator(S)).toContainText('based on your last 3 workouts'); expect(await page.locator(S + 'h1').textContent()).not.toBe(a);
});

test('No gym: dumbbells and floor only, logged under the same day, and back again', async ({ page }) => {
  await open(page, ok()); await change(page, 'home'); await expect(page.locator(S)).toContainText('Dumbbell Goblet Squat'); await expect(page.locator(S)).toContainText('Nothing here trains'); await page.locator('[data-dc="starthome"]').click(); expect(await names(page)).toEqual(['DB Goblet Squat', 'DB Single-Leg RDL', 'DB Reverse Lunge', 'Dead Bug']);
  await page.locator('#pxW').fill('20'); await page.locator('#pxFoot [data-px="log"]').click(); await expect(page.locator('.px-sets li.done')).toHaveCount(1); await page.locator('[data-px="finish"]').click(); const f = page.locator('#fxPlayer [data-px="save"], #fxPlayer [data-px="end"]'); if (await f.count()) await f.first().click(); await expect(page.locator('.px-done')).toBeVisible(); const l = (await stored(page, 'workout')).find(x => x.date === T); expect(l).toMatchObject({ exercise: 'DB Goblet Squat', weight: 20, session: 'Lower A (Heavy)' });
});
test('home choice can be undone before starting', async ({ page }) => {
  await open(page, { day: { [T]: { sore: 0, energy: 1, time: 0, home: true, at: 1 } } }); await expect(page.locator('#hero .fx-sub')).toContainText('Lower A at home'); await change(page, 'home'); await page.locator('[data-dc="gym"]').click(); await expect(page.locator('#hero .fx-sub')).toHaveText('Lower A, all 29 sets');
});

test('Missed days: shown calmly, moved without stacking, undone, or left alone for good', async ({ page }) => {
  await open(page, {}, { now: '2026-12-23' }); await page.locator('[data-dc="missed"]').click(); await expect(page.locator(S)).toContainText('Monday and Tuesday didn’t happen, and that’s fine'); await expect(page.locator(S)).toContainText('no rest day'); await expect(page.locator(S)).not.toContainText(/fail|behind|lazy|streak/i);
  await page.locator('[data-dc="useweek"]').click(); const day = page.locator('#fxWeek .fx-day'); await expect(day.nth(2)).toHaveAttribute('aria-label', /Upper A/); await expect(day.nth(3)).toHaveAttribute('aria-label', /Lower A/); await expect(page.locator('[data-dc="missed"]')).toHaveCount(0);
  await page.reload(); await expect(day.nth(2)).toHaveAttribute('aria-label', /Upper A/); await page.locator('#fxWeek [data-dc="undo"]').click(); await expect(day.nth(3)).toHaveAttribute('aria-label', /Upper B/); await page.locator('[data-dc="missed"]').click(); await page.locator('[data-dc="keepweek"]').click(); await expect(page.locator('[data-dc="missed"]')).toHaveCount(0); await page.reload(); await expect(page.locator('#fxWeek .fx-day').first()).toBeVisible(); await expect(page.locator('[data-dc="missed"]')).toHaveCount(0);
});
test('a new phone, a finished day or a long break never says a day was missed', async ({ page }) => {
  await open(page, { workout: [] }, { now: '2026-12-23' }); await expect(page.locator('#fxWeek .fx-day').first()).toBeVisible(); await expect(page.locator('[data-dc="missed"]')).toHaveCount(0);
  await page.evaluate(s => localStorage.setItem('forge_workout', JSON.stringify([{ ...s, date: '2026-11-20' }])), squat); await page.reload(); await expect(page.locator('#fxWeek .fx-day').first()).toBeVisible(); await expect(page.locator('[data-dc="missed"]')).toHaveCount(0);
});

test('every lift and every sore part: a swap never loads what hurts and trains the same main muscle', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => { const D = window.forgeDay, P = window.forgeData.PROGRAM, all = {}; Object.values(P).forEach(p => p.ex.forEach(e => { all[e.name.toLowerCase()] = e; })); const known = Object.keys(all).filter(n => D.LOADS[n] == null); return { known, badHome: Object.values(D.HOME).flat().filter(n => !all[n.toLowerCase()] || /cable|machine|bench|barbell/i.test(n)), back: D.eased('barbell romanian deadlift', 'b'), other: D.eased('dead bug', 'o'), none: D.eased('unknown lift', 'b') }; });
  expect(r).toEqual({ known: ['plate neck extension (face down)', 'plate neck curl (face up)'], badHome: [], back: false, other: false, none: false });
});

test('Something hurts mid-workout: sets stay logged, the swap is remembered, "feels fine" ends it', async ({ page }) => {
  await open(page, ok()); await page.locator('#hero [data-start]').click(); await page.locator('#pxFoot [data-px="log"]').click(); await expect(page.locator('.px-sets li.done')).toHaveCount(1); await hurts(page, 'b'); await expect(page.locator(S)).toContainText('see a doctor or physio'); await page.locator('[data-dc="painswap"]').click(); await expect(page.locator('.px-name h1')).toHaveText('Bulgarian Split Squat');
  const a = await stored(page, 'active'); expect(a.gone).toEqual([expect.objectContaining({ name: SQUAT })]); expect((await stored(page, 'program')).pain[SQUAT.toLowerCase()]).toMatchObject({ as: 'Bulgarian Split Squat (dumbbells)', part: 'b' });
  await page.evaluate(() => localStorage.removeItem('forge_active')); await page.goto('./?again=1#train'); const L = page.locator('#fxLifts'); await expect(L).toContainText('because of your lower back'); await expect(L.locator('li').first()).toContainText('Bulgarian Split Squat'); await L.locator('[data-painok]').click(); await expect(L.locator('li').first()).toContainText('Barbell Back Squat'); expect((await stored(page, 'program')).pain).toEqual({});
});
test('Skip for today works from the lift page, also for a lift already swapped, and is back tomorrow', async ({ page }) => {
  await open(page, { ...ok(), program: { pain: { [SQUAT.toLowerCase()]: { as: 'Bulgarian Split Squat (dumbbells)', part: 'b', at: T } } } }, { hash: '#train' }); const L = page.locator('#fxLifts li'), n = await L.count(); await L.first().locator('[data-lift]').click(); await page.locator(S + '[data-pain]').click(); await page.locator(S + '[data-v="o"]').click(); await expect(page.locator(S)).toContainText('Best to skip it today'); await page.locator('[data-dc="painskip"]').click(); await expect(L).toHaveCount(n - 1); await expect(L.first()).not.toContainText('Bulgarian');
  await fake(page, 'setFixedTime', new Date('2026-12-29T07:12:00')); await page.reload(); await expect(L).toHaveCount(n);
});
test('at home a sore part never gets a lift that loads it, or one that needs a gym', async ({ page }) => {
  await open(page, { ...ok(), program: { pain: { [SQUAT.toLowerCase()]: { as: 'Leg Extension', part: 'b', at: T } } } }); await change(page, 'home'); await expect(page.locator(S)).toContainText('Left out because of your lower back'); await page.locator('[data-dc="starthome"]').click(); expect(await names(page)).toEqual(['DB Reverse Lunge', 'Dead Bug']); await hurts(page, 'k'); await expect(page.locator('[data-dc="painswap"]')).toHaveCount(0); await page.locator('[data-dc="painskip"]').click(); expect(await names(page)).toEqual(['Dead Bug']); await hurts(page, 'b'); await page.locator('[data-dc="painskip"]').click(); expect(await names(page)).toEqual(['Dead Bug']);
});
test('the coach is never told what hurts', async ({ page }) => {
  await open(page, { ...ok(35), program: { pain: { [SQUAT.toLowerCase()]: { as: 'Leg Extension', part: 'k', at: T } } } }); expect(await page.evaluate(() => JSON.stringify([window.forgeUI.coachData(), window.forgeUI.coachProgram()]))).not.toMatch(/\bknee\b|\bpain|hurt|\bsore/i);
});
test('damaged saved pain or day records cannot break the app', async ({ page }) => {
  await open(page, { day: { [T]: { time: 'x', out: [1, {}, 'nope'], home: 'yes', sore: 0, energy: 1 } }, program: { pain: { [SQUAT.toLowerCase()]: { as: '<img src=x onerror=window.hacked=1>', part: 'zz' }, junk: null } } }, { hash: '#train' }); await expect(page.locator('#fxLifts li').first()).toBeVisible(); expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});
test('all four screens fit a small phone with big targets', async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 667 } : { width: 1280, height: 800 }); await open(page, ok(), {}); const look = async () => { expect(await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth > 0, bad: [...document.querySelectorAll('#fxSheet button')].filter(b => b.offsetParent && (b.getBoundingClientRect().height < 44 || b.scrollWidth > b.clientWidth + 1 || !(b.getAttribute('aria-label') || b.textContent).trim())).map(b => b.textContent) }))).toEqual({ wide: false, bad: [] }); };
  await change(page, 'time'); await look(); await page.locator(S + '[data-v="20"]').click(); await look(); await page.reload(); await change(page, 'home'); await look(); await page.reload(); await page.locator('#hero [data-start]').click(); await hurts(page, 's'); await look();
});

for (const [what, ev] of [['new data arrives', () => dispatchEvent(new Event('forge:data'))], ['the entrance plays', () => dispatchEvent(new CustomEvent('forge:view', { detail: 'today' }))]]) test(`a tap on Today still counts when ${what} under the finger`, async ({ page }) => {
  await open(page, ok()); const b = page.locator('[data-dc="change"]'); await b.evaluate(e => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); }); await page.waitForTimeout(900); const r = await b.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.evaluate(ev); await page.evaluate(() => new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q)))); await page.mouse.up(); await expect(page.locator(S)).toBeVisible();
});
test('a page that moves under a still finger does not lose the tap, and sliding off a button still cancels it', async ({ page }) => {
  await open(page, ok(), { hash: '#train' }); const row = page.locator('#fxLifts [data-lift]').nth(3), aim = async () => { await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(700); const b = await row.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, name = await row.getAttribute('data-lift');
  const [x, y] = await aim(); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 70, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400); await expect(page.locator(S)).toBeHidden();
  await page.mouse.move(x, y); await page.mouse.down(); await page.evaluate(() => { document.querySelector('#fxLifts').style.marginTop = '45px'; }); await page.mouse.up(); await expect(page.locator(S + 'h1')).toHaveText(name);
});
test('two page changes at once: the last tap wins, however slow the first one is to draw', async ({ page }) => {
  await open(page, ok(), { hash: '#train' }); const seen = await page.evaluate(async () => { const go = v => document.querySelector(`#fxNav [data-go="${v}"]:not(.fx-brand)`).click(); go('progress'); go('health'); await new Promise(r => setTimeout(r, 1500)); return [document.body.dataset.view, location.hash]; }); expect(seen).toEqual(['health', '#health']);
  await page.locator('#fxNav [data-go="train"]:not(.fx-brand)').click(); await expect(page.locator('body')).toHaveAttribute('data-view', 'train');
});
