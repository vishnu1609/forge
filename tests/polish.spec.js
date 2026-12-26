/* Phase 13: Today's next step, the Logs page, sounds, larger text, the jump bar and shared transitions. Made-up numbers. */
const { test, expect } = require('@playwright/test'), { pass, fake } = require('./time'); const T = '2026-12-23', add = n => { const x = new Date(T + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const errs = new WeakMap(), stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
async function open(page, store = {}, { hash = '', at = '08:00' } = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'install', { time: new Date(`${T}T${at}:00`) });
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { cloud_config: { noHome: true }, program: { week: 12, from: '2026-12-21' }, ...store }); await page.goto('./' + hash); await pass(page, 5000); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const noWide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });
const body = n => Array.from({ length: n }, (_, i) => ({ date: add(-i - 1), weight: 100 + i / 10, id: i + 1 })), work = n => Array.from({ length: n }, (_, i) => ({ date: add(-i - 1), session: 'Upper A (Push)', exercise: 'Pec Deck Fly', weight: 40, sets: 2, reps: '10,9', id: i + 1 }));

test('next meal rule: due, later, missed, done and broken times', async ({ page }) => {
  await open(page); const n = (m, now) => page.evaluate(([m, now]) => window.forgeDay.next(m, now), [m, now]), M = (...d) => ['8:00 AM', '2:00 PM', '7:30 PM'].map((t, i) => ({ i, t, done: d.includes(i) }));
  expect(await n(M(), 450)).toEqual({ i: 0, due: true }); expect(await n(M(), 400)).toEqual({ i: 0, due: false }); expect(await n(M(), 850)).toEqual({ i: 1, due: true }); expect(await n(M(1), 850)).toEqual({ i: 0, due: true }); expect(await n(M(0, 1), 850)).toEqual({ i: 2, due: false }); expect(await n(M(0, 1, 2), 850)).toBeNull();
  for (const bad of [null, [], [null], [{ i: 0, t: 'noon' }], [{ i: 0, t: '25:00 PM' }]]) expect(await n(bad, 850)).toBeNull(); expect(await n([{ i: 0, t: '12:00 PM' }], 700)).toEqual({ i: 0, due: true }); expect(await n([{ i: 0, t: '12:15 AM' }], 0)).toEqual({ i: 0, due: true });
});
test('Today: weigh in, then eat, each one tap from the top', async ({ page }) => {
  await open(page, { body: body(8) }); const N = page.locator('#fxNext'); await expect(N).toContainText('Pre-Workout'); expect(await page.evaluate(() => document.querySelector('#fxNext').nextElementSibling.id)).toBe('fxWeight'); await expect(page.locator('#fxW')).toHaveValue('100.0');
  await page.locator('[data-savew]').click(); expect((await stored(page, 'body'))[0]).toMatchObject({ date: T, weight: 100 }); expect(await page.evaluate(() => document.querySelector('#fxFuelToday').nextElementSibling.id)).toBe('fxWeight');
  await N.locator('button').click(); expect((await stored(page, 'fuel'))[T].meals).toEqual([0]); await expect(N).not.toContainText('Pre-Workout'); await expect(page.locator('#fxFuelToday [data-meal="0"]')).toHaveAttribute('aria-checked', 'true'); expect(await noWide(page)).toBe(true);
});
test('Today: a weight arriving later replaces the starting number, unless he is typing', async ({ page }) => {
  await open(page); await expect(page.locator('#fxW')).toHaveValue('105.0'); const arrive = w => page.evaluate(([w, d]) => { localStorage.setItem('forge_body', JSON.stringify([{ date: d, weight: w, id: 1 }])); window.dispatchEvent(new Event('forge:data')); }, [w, add(-1)]); await arrive(99.5); await expect(page.locator('#fxW')).toHaveValue('99.5'); await page.locator('[data-w="0.1"]').click(); await arrive(98); await expect(page.locator('#fxW')).toHaveValue('99.6');
});
test('labels never show a wrong number on the way in', async ({ page }) => {
  await page.addInitScript(() => { window.said = new Set(); new MutationObserver(() => document.querySelectorAll('#fxWater .fx-cardhead span').forEach(e => window.said.add(e.textContent))).observe(document, { subtree: true, childList: true, characterData: true }); });
  await open(page, {}, { hash: '#fuel' }); await page.locator('#fxWater').scrollIntoViewIfNeeded(); await pass(page, 1500); expect(await page.evaluate(() => [...window.said])).toEqual(['Goal 3.5 L']);
});
test('Logs: add, delete, undo, more, and a list that stays fast', async ({ page }) => {
  await open(page, { body: body(45) }, { hash: '#log' }); const B = page.locator('#bodyLogBody'); await expect(B.locator('li')).toHaveCount(20); await B.locator('[data-lg="more"]').click(); await expect(B.locator('li')).toHaveCount(45);
  await page.fill('#bWeight', '99.4'); await page.locator('#addBodyBtn').click(); await expect(B.locator('li').first()).toContainText('99.4 kg'); await B.locator('[data-lg="del"]').first().click(); await expect(B.locator('.lg-undo')).toContainText('Deleted 99.4 kg'); expect(await stored(page, 'body')).toHaveLength(45); await expect(B.locator('[data-lg="undo"]')).toBeFocused(); await B.locator('[data-lg="undo"]').click(); expect(await stored(page, 'body')).toHaveLength(46); expect((await stored(page, 'body'))[0].weight).toBe(99.4); expect(await noWide(page)).toBe(true);
  for (const b of await page.locator('#tracker button:visible').all()) expect(Math.round((await b.boundingBox()).height)).toBeGreaterThanOrEqual(48);
});
test('Logs: deleting everything needs two taps and saves a backup first', async ({ page }) => {
  await open(page, { workout: work(3), body: body(2) }, { hash: '#log' }); await page.locator('[data-tab="workout"]').click(); const c = page.locator('#workoutLogBody [data-lg="clear"]'); await c.click(); expect(await stored(page, 'workout')).toHaveLength(3); await expect(c).toContainText('Tap again'); const [f] = await Promise.all([page.waitForEvent('download'), c.click()]); expect(f.suggestedFilename()).toMatch(/forge/i); await expect(page.locator('#workoutLogBody')).toContainText('Nothing saved yet'); expect(await stored(page, 'body')).toHaveLength(2);
});
test('Logs: hand-typed text is shown as text', async ({ page }) => { await open(page, { workout: [{ date: T, exercise: '<img src=x onerror=alert(1)>', session: '<b>x</b>', weight: 1, sets: 1, reps: '"><i>', id: 1 }] }, { hash: '#log' }); await page.locator('[data-tab="workout"]').click(); await expect(page.locator('#workoutLogBody li')).toContainText('<img src=x'); await expect(page.locator('#workoutLogBody img, #workoutLogBody i')).toHaveCount(0); });
test('jump bar: goes to the part, stays at the top and marks it', async ({ page }) => {
  await open(page, { workout: work(6), body: body(9) }, { hash: '#progress' }); for (const id of ['fxMapCard', 'fxBody', 'fxStr']) { const b = page.locator(`[data-jumpto="${id}"]`); await b.click(); await expect(b).toHaveAttribute('aria-current', 'true'); const at = await page.evaluate(i => { const e = document.querySelector('#' + i), j = document.querySelector('#fxJump').getBoundingClientRect(); return [Math.round(j.top), Math.round(j.bottom - (e.offsetTop - scrollY))]; }, id); expect(at[0]).toBe(0); expect(at[1]).toBeLessThanOrEqual(0); }
});
test('reference cards: one line on a phone, a tap opens them, and they stay open when new logs arrive', async ({ page }) => {
  await open(page, { workout: work(6), body: body(9) }, { hash: '#progress' }); for (const id of ['fxRecs', 'fxLevels', 'fxSum']) { const c = page.locator('#' + id), b = c.locator('[data-fold]'); await expect(b).toHaveAttribute('aria-expanded', 'false'); const box = await c.boundingBox(); expect(box.height).toBeLessThan(110); expect(await b.evaluate(e => e.offsetHeight)).toBeGreaterThanOrEqual(48); await b.press('Enter'); await expect(b).toHaveAttribute('aria-expanded', 'true'); expect((await c.boundingBox()).height).toBeGreaterThan(140); await page.evaluate(() => window.dispatchEvent(new Event('forge:data'))); await expect(c.locator('[data-fold]')).toHaveAttribute('aria-expanded', 'true'); await c.locator('.fx-cardhead').click(); await expect(c.locator('[data-fold]')).toHaveAttribute('aria-expanded', 'false'); }
  expect(await noWide(page)).toBe(true);
});
test('sounds: right one at the right moment, vibration with it, and one switch for all', async ({ page }) => {
  await page.addInitScript(() => { window.buzz = []; window.tones = 0; navigator.vibrate = v => (window.buzz.push(v), true); const P = window.AudioContext && window.AudioContext.prototype; if (P) { const o = P.createOscillator; P.createOscillator = function () { window.tones++; return o.call(this); }; } });
  await open(page, {}, { hash: '#more' }); const s = page.locator('[data-sound]'); await expect(s).toHaveAttribute('aria-checked', 'true'); const play = k => page.evaluate(k => { window.buzz.length = 0; window.tones = 0; window.forgeSound.play(k); return [window.buzz.slice(), window.tones]; }, k);
  await page.locator('main h1:visible').first().click(); await page.waitForTimeout(300); expect((await play('log'))[0]).toEqual([20]); const [b, t] = await play('best'); expect(b).toEqual([[40, 40, 120]]); expect(t).toBeGreaterThan(3); expect((await play('nope'))).toEqual([[], 0]);
  await s.click(); await expect(s).toHaveAttribute('aria-checked', 'false'); expect(await play('rest')).toEqual([[], 0]); await page.reload(); await pass(page, 5000); await expect(s).toHaveAttribute('aria-checked', 'false');
});
test('largest text: remembered, and nothing runs off any screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 }); await open(page, { workout: work(6), body: body(9) }, { hash: '#more' }); await page.locator('[data-text="1.25"]').click(); await page.reload(); await pass(page, 5000); await expect(page.locator('[data-text="1.25"]')).toHaveAttribute('aria-pressed', 'true');
  for (const v of ['today', 'train', 'fuel', 'progress', 'health', 'plan', 'log', 'more']) { await page.evaluate(v => { location.hash = v; }, v); await pass(page, 1500); expect(await page.evaluate(() => [...document.querySelectorAll('main button, main p, main h1, main h2, main b')].filter(e => e.offsetParent && !e.closest('svg') && e.getBoundingClientRect().right > innerWidth + 2 && getComputedStyle(e).position !== 'absolute').map(e => e.outerHTML.slice(0, 80))), v).toEqual([]); }
});
test('the athlete and the name both travel into the lift page, and a tap never waits for it', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); await page.locator('[data-pick="upper-a"]').first().click(); await pass(page, 1500);
  await page.evaluate(() => { window.names = []; const o = document.startViewTransition; if (!o) return; document.startViewTransition = function (f) { const w = () => [...document.querySelectorAll('[style*="view-transition-name"]')].map(e => e.style.viewTransitionName).sort().join(); window.names.push(w()); return o.call(document, () => { f(); window.names.push(w()); }); }; });
  await page.locator('#fxLifts [data-lift]').first().click(); await expect(page.locator('#fxSheet h1')).toBeVisible(); const n = await page.evaluate(() => window.names); expect(n[0]).toContain('travel'); expect(n[1]).toBe('athlete,travel'); await page.locator('[data-sheet="close"]').click(); await expect(page.locator('#fxSheet')).toBeHidden();
});
test.describe('when FORGE cannot start', () => {
  test.use({ serviceWorkers: 'block' });
  test('it says so, and the logs can be saved and restored', async ({ page }) => {
    errs.set(page, []); await page.addInitScript(l => { if (!localStorage.getItem('forge_workout')) { localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', '{"noHome":true,"aiKey":"SECRET"}'); localStorage.setItem('forge_workout', l); } }, JSON.stringify(work(3))); await page.route('**/forge.js', r => r.abort()); await page.goto('./'); await expect(page.locator('#forgeDown')).toBeVisible({ timeout: 8000 }); await expect(page.locator('#forgeDown')).toContainText('logs are safe');
    const [f] = await Promise.all([page.waitForEvent('download'), page.locator('#fdSave').click()]), text = require('fs').readFileSync(await f.path(), 'utf8'); expect(text).not.toContain('SECRET'); expect(JSON.parse(text).workout).toHaveLength(3);
    await page.unroute('**/forge.js'); await page.locator('#fdAgain').click(); await expect(page.locator('#fxHeroText h1')).toBeVisible({ timeout: 8000 }); await expect(page.locator('#forgeDown')).toBeHidden(); await page.evaluate(async t => { localStorage.setItem('forge_workout', '[]'); await window.forgeStore.restore(new File([t], 'x.json')); }, text); expect(await stored(page, 'workout')).toHaveLength(3);
  });
});
test('every screen: each control has a name and is at least 48 px tall', async ({ page }) => {
  await open(page, { workout: work(6), body: body(9) }); for (const v of ['today', 'train', 'fuel', 'progress', 'health', 'more', 'plan', 'log', 'whoop', 'sync', 'waist']) { await page.evaluate(v => { location.hash = v; }, v); await pass(page, 1000);
    expect(await page.evaluate(() => [...document.querySelectorAll('main button, main select, main input:not([type="checkbox"]):not([type="file"]), .fx-nav button, .fx-nav a')].filter(e => e.offsetParent && (e.offsetHeight < 48 || e.offsetWidth < 40 || !(e.getAttribute('aria-label') || e.textContent.trim() || (e.labels && e.labels.length) || e.getAttribute('aria-labelledby')))).map(e => `${e.outerHTML.slice(0, 80)} ${e.offsetWidth}x${e.offsetHeight}`)), v).toEqual([]); }
});
test('boxing day: he stands in a guard on Train, both hands by his chin, and every punch comes back', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); await expect(page.locator('#fxTrainHero .fx-stage')).toHaveAttribute('data-demo', 'idle'); await page.locator('#fxPick [data-pick="boxing"]').click(); await expect(page.locator('#fxTrainHero .fx-stage')).toHaveAttribute('data-demo', 'boxing');
  const r = await page.evaluate(() => { const A = window.forgeAthlete, far = s => s.X.wr.map(w => Math.hypot(...w.map((v, i) => v - s.X.head[i]))), still = A.box(null), out = { guard: far(still), feet: [], most: [0, 0], bad: 0 }; for (let t = 0; t < 4.4; t += .02) { const s = A.box(t); far(s).forEach((d, i) => { out.most[i] = Math.max(out.most[i], d); }); if (s.J.flat().some(v => !Number.isFinite(v))) out.bad++; out.feet.push(Math.max(...s.X.an.map((a, i) => Math.hypot(...a.map((v, q) => v - still.X.an[i][q]))))); } out.feet = Math.max(...out.feet); out.end = far(A.box(4.39)); return out; });
  for (const d of [...r.guard, ...r.end]) expect(d).toBeLessThan(.2); for (const d of r.most) expect(d).toBeGreaterThan(.3); expect(r.feet).toBeLessThan(.01); expect(r.bad).toBe(0);
});
test('Today’s card always shows today’s own session: lifts, boxing or mobility, never another day’s', async ({ page }) => {
  await open(page); const want = [['21', 'Today’s lifts', 'Barbell Flat Bench Press'], ['22', 'Today’s lifts', 'Barbell Back Squat'], ['23', 'Today’s mobility', 'Foam roll', 'Upper B', 'Tomorrow'], ['24', 'Today’s lifts', 'Chest-Supported Row'], ['25', 'Today’s lifts', 'Bulgarian Split Squat'], ['26', 'Today’s class', 'Keep your guard up', 'Upper A', 'On Monday'], ['27', 'Today’s mobility', 'Foam roll', 'Upper A', 'Tomorrow']], c = page.locator('#fxPlan');
  for (const [d, title, first, next, when] of want) { await page.clock.setFixedTime(new Date(`2026-12-${d}T08:00:00`)); await page.reload(); await pass(page, 3000); await expect(c.locator('h2')).toHaveText(title); await expect(c.locator('li').first()).toContainText(first); await expect(c.locator('.rt-row')).toHaveCount(next ? 1 : 0); if (next) { await expect(c.locator('.rt-row')).toContainText('Next lifts: ' + next); await expect(c.locator('.rt-row i')).toHaveText(when); await expect(c).not.toContainText('Bench Press'); } }
  await page.clock.setFixedTime(new Date('2026-12-26T08:00:00')); await page.reload(); await pass(page, 3000); await c.locator('.rt-row').click(); await expect(page.locator('#fxTrainHero h1')).toHaveText(/Upper A/i);
});
test('wide screen: hero, jump bar and cards share one column, and no row is left half empty', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); await open(page, {}, { at: '08:00' });
  for (const v of ['today', 'fuel', 'progress']) { await page.evaluate(v => { location.hash = v; }, v); await pass(page, 1500);
    const r = await page.evaluate(v => { const seen = e => e && e.offsetParent, box = e => { let x = 0, y = 0, n = e; while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y, x + e.offsetWidth, y + e.offsetHeight]; }, g = [...document.querySelectorAll('.fx-grid')].find(seen), c = [...g.children].filter(seen).map(box), L = Math.min(...c.map(b => b[0])), R = Math.max(...c.map(b => b[2])), top = Math.min(...c.map(b => b[1])), end = Math.max(...c.map(b => b[3]));
      let gap = 0; for (const x of [L + 60, R - 60]) { let run = 0; for (let y = top; y < end; y += 4) { run = c.some(b => b[0] <= x && b[2] >= x && b[1] <= y && b[3] >= y) ? 0 : run + 4; gap = Math.max(gap, run); } }
      const t = [...document.querySelectorAll('.fx-herotext')].find(seen), j = document.querySelector('#fxJump button'); return { gap, text: Math.abs(box(t)[0] - L), jump: v === 'progress' ? Math.abs(box(j)[0] - L) : 0 }; }, v);
    expect(r.gap, v).toBeLessThan(24); expect(r.text, v).toBeLessThan(4); expect(r.jump, v).toBeLessThan(4); }
  await expect(page.locator('#fxFuelHero .fu-left li')).toHaveCount(4);
});
