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
  for (const v of ['today', 'train', 'fuel', 'progress', 'health', 'plan', 'log', 'more']) { await page.evaluate(v => { location.hash = v; }, v); await pass(page, 1500); expect(await page.evaluate(() => [...document.querySelectorAll('main button, main p, main h1, main h2, main b')].filter(e => e.offsetParent && !e.closest('svg') && e.getBoundingClientRect().right > innerWidth + 2 && getComputedStyle(e).position !== 'absolute').map(e => e.outerHTML.slice(0, 80))), v).toEqual([]);
    /* the tabs must fit their own box, not just the screen */
    if (v === 'log') expect(await page.locator('.lg-tabs').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0); }
});
/* runs in the page: every frame of a change, is anything see-through over something else, cut in half, or still moving after the time limit? */
test('a lift page and Coach slide over as one solid piece, and a tap never waits for them', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); await page.locator('[data-pick="upper-a"]').first().click(); await pass(page, 1500);
  await page.evaluate(() => { window.names = []; const o = document.startViewTransition; if (!o) return; document.startViewTransition = function (f) { return o.call(document, () => { f(); window.names.push([...document.querySelectorAll('*')].filter(e => e.offsetParent !== null || e.id === 'fxSheet').map(e => getComputedStyle(e).viewTransitionName).filter(n => n !== 'none' && n !== 'root').sort().join()); }); }; });
  await page.locator('#fxLifts [data-lift]').first().click(); await expect(page.locator('#fxSheet h1')).toBeVisible(); expect(await page.evaluate(() => window.names)).toEqual(['sheet']); await page.locator('[data-sheet="close"]').click(); await expect(page.locator('#fxSheet')).toBeHidden();
  const see = await page.evaluate(() => { document.querySelector('[data-view="train"] [data-coach]').click(); const e = document.querySelector('#fxSheet'), a = e.getAnimations(), c = getComputedStyle(e); return [c.opacity, c.backgroundColor, a.every(x => x.effect.getKeyframes().every(k => !('opacity' in k) || k.opacity === '1'))]; }); expect(see).toEqual(['1', 'rgb(5, 5, 6)', true]);
});
test('a new page can be read from its first frame, and every entrance is short and only moves or fades', async ({ page }) => {
  await open(page, { workout: work(6), body: body(9) }); for (const v of ['train', 'fuel', 'progress', 'health', 'more', 'today']) {
    const r = await page.evaluate(async v => { window.forgeUI.show(v); await new Promise(r => setTimeout(r, 60)); const L = document.getAnimations().filter(a => a.effect.getTiming().iterations < 2 && !(a.timeline instanceof (window.ScrollTimeline || Array)) && !(window.ViewTimeline && a.timeline instanceof ViewTimeline)); const ok = ['transform', 'opacity', 'offset', 'computedOffset', 'easing', 'composite', 'strokeDashoffset'];
      const h = [...document.querySelectorAll('main h1')].find(e => e.offsetParent); return { long: L.filter(a => a.effect.getComputedTiming().endTime > 550 && !a.effect.getKeyframes().some(k => 'strokeDashoffset' in k) ).map(a => (a.animationName || '') + (a.effect.target && a.effect.target.className) + a.effect.getComputedTiming().endTime), layout: L.filter(a => a.effect.getKeyframes().some(k => ['width', 'height', 'letterSpacing', 'top', 'left', 'margin'].some(p => p in k)) && !a.effect.pseudoElement).length, cut: h.querySelectorAll('.fm-w').length, text: h.innerText.length > 1, solid: getComputedStyle(h).opacity }; }, v);
    expect(r, v).toMatchObject({ long: [], layout: 0, cut: 0, text: true }); await pass(page, 1200); }
});
test('the header names the page you are on, with Coach and Menu always in the same place', async ({ page }) => {
  await open(page, { workout: work(6), body: body(9) }); const at = {}; for (const [v, name] of [['train', /^Train/], ['fuel', /^Fuel/], ['progress', /^Progress/], ['health', /^Health/], ['plan', /plan$/]]) { await page.evaluate(v => window.forgeUI.show(v), v); await pass(page, 900); const bar = page.locator(`main > [data-view="${v}"] .fx-herobar`); await expect(bar.locator('span')).toHaveText(name); await expect(bar.locator('span')).not.toContainText('Today'); at[v] = await bar.evaluate(e => [...e.querySelectorAll('button')].map(b => { const r = b.getBoundingClientRect(); return [b.textContent, Math.round(r.left), Math.round(r.top), r.height >= 48]; })); }
  for (const v in at) expect(at[v], v).toEqual(at.train); expect(at.train.map(x => x[0])).toEqual(['Coach', 'Menu']); expect(await noWide(page)).toBe(true);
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
test('resuming a workout opens at the top of the lift, never down in More', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); await page.locator('[data-pick="upper-a"]').first().click(); await pass(page, 1200); await page.locator('#fxTrainHero [data-start]').click(); await pass(page, 900);
  const P = page.locator('#fxPlayer'); await P.evaluate(e => { e.scrollTop = 500; }); expect(await P.evaluate(e => e.scrollTop)).toBeGreaterThan(100); await page.locator('[data-px="min"]').click(); await expect(P).toBeHidden(); await page.locator('#fxResume').click(); await expect(P).toBeVisible(); expect(await P.evaluate(e => e.scrollTop)).toBe(0);
});
test('a meal opens by growing in place, its arrow turns, and a closed one is out of reach', async ({ page }) => {
  await open(page, {}, { hash: '#fuel' }); const b = page.locator('[data-mealinfo="1"]'), box = page.locator('#fxMeals li:has([data-mealinfo="1"]) .mx'); await expect(box).toBeHidden(); expect(await box.evaluate(e => e.offsetHeight)).toBe(0); await b.evaluate(e => { e.mine = 1; }); await b.click();
  await expect(b).toHaveAttribute('aria-expanded', 'true'); await expect(box).toBeVisible(); await pass(page, 600); expect(await box.evaluate(e => e.offsetHeight)).toBeGreaterThan(80); expect(await b.evaluate(e => [e.mine, document.activeElement === e])).toEqual([1, true]);
  await page.locator('[data-mealinfo="2"]').click(); await pass(page, 600); await expect(box).toBeHidden(); await expect(page.locator('#fxMeals .mx.open')).toHaveCount(1); expect(await noWide(page)).toBe(true);
});
test('every muscle bar has the same full track, and fills by its share of the plan', async ({ page }) => {
  await open(page, { workout: work(6) }); await page.evaluate(() => window.forgeUI.show('progress')); await pass(page, 1500);
  const r = await page.evaluate(() => [...document.querySelectorAll('#fxVol .fx-vol')].map(e => { const [got, want] = e.querySelector('b').textContent.split(' of ').map(Number), w = q => e.querySelector(q).offsetWidth; return { track: w('i'), bar: w('.bar'), fill: Math.abs(w('u') - Math.min(1, got / want) * w('i')) < 2 }; })); expect(r.length).toBeGreaterThan(8); for (const x of r) { expect(x.track).toBe(x.bar); expect(x.fill).toBe(true); }
});
test('eating a meal counts the kcal down to the exact number', async ({ page }) => {
  await open(page, {}, { hash: '#fuel' }); const h = page.locator('#fxFuelHero h1'), num = async () => +(await h.innerText()).replace(/\D/g, ''), was = await num(); await page.locator('#fxFuelHero [data-meal]').click(); await pass(page, 900); const now = await num(), ate = await page.locator('#fxMeals .fx-meals li').first().locator('.fx-t i').innerText(); expect(was - now).toBe(parseInt(ate, 10));
});
test('buttons and rows press in under the finger', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); await pass(page, 900); for (const q of ['.fx-day >> nth=1', '#fxLifts [data-lift] >> nth=1', '#fxTrainHero .fx-go']) { if (q.startsWith('#fxLifts')) { await page.locator('[data-pick="upper-a"]').first().click(); await pass(page, 900); } const b = page.locator(q); await b.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(200); const r = await b.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.waitForTimeout(250); const s = await b.evaluate(e => new DOMMatrix(getComputedStyle(e).transform).a); await page.mouse.move(2, 2); await page.mouse.up(); expect(s, q).toBeCloseTo(.97, 2); }
});
test('reduced motion: no page, meal, sheet or workout moves by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, { workout: work(6), body: body(9) }); const moving = () => page.evaluate(async () => { await new Promise(r => setTimeout(r, 80)); return document.getAnimations().filter(a => a.playState === 'running' && a.timeline === document.timeline).map(a => a.animationName || a.transitionProperty || (a.effect.target && a.effect.target.className)); });
  for (const v of ['train', 'fuel', 'progress', 'health', 'more', 'today']) { await page.evaluate(v => window.forgeUI.show(v), v); expect(await moving(), v).toEqual([]); } await page.evaluate(() => window.forgeUI.show('fuel')); await page.locator('[data-mealinfo="1"]').click(); expect(await moving(), 'meal').toEqual([]); await page.locator('#fxFuelHero [data-coach]').click(); expect(await moving(), 'coach').toEqual([]);
});
/* 9/10 plan, phase 3 */
test('the hero shows the day: pushes on Push, pulls on Pull', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); const poses = async id => { await page.locator(`[data-pick="${id}"]`).first().click(); await pass(page, 600); return (await page.locator('#fxTrainHero .fx-stage').getAttribute('data-demo')).split('|'); };
  const push = await poses('upper-a'), pull = await poses('upper-b'); expect(push[0]).toMatch(/bench press/i); expect(push.length).toBeGreaterThan(2); expect(push.join()).not.toMatch(/row|curl|pulldown|chin-up|face pull|reverse/i); expect(pull.length).toBeGreaterThan(2); expect(pull.join()).not.toMatch(/press|pushdown|lateral raise|dip/i); expect((await poses('lower-a')).length).toBeGreaterThan(3);
});
test('a lift opens with him already lifting, not standing beside the bench', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); const mode = await page.evaluate(() => { const S = window.forgeStory.create('Barbell Flat Bench Press', null); window.forgeStory.step(S, .016, { B: [3, 1, 1, 1], reps: 5 }); return S.mode; }); expect(mode).toBe('reps');
});
test('dragging him leaves him turning, then he settles; held still before letting go he stays', async ({ page }) => {
  test.slow(); await open(page, {}, { hash: '#train' }); await page.locator('[data-pick="upper-a"]').first().click(); await page.locator('#fxLifts [data-lift]').first().click(); await pass(page, 1500); const st = page.locator('#fxSheet .fx-stage'); await expect(st).toHaveClass(/is-on/, { timeout: 15000 });
  const spin = () => st.evaluate(e => e.forgeNow().spin), swipe = hold => st.evaluate(async (e, hold) => { const w = ms => new Promise(r => setTimeout(r, ms)), r = e.getBoundingClientRect(), fire = (t, x) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: r.left + x, clientY: r.top + 60, pointerId: 1 })); fire('pointerdown', 60); for (let i = 1; i <= 8; i++) { await w(16); fire('pointermove', 60 + i * 12); } if (hold) await w(400); const at = e.forgeNow().spin; fire('pointerup', 156); return at; }, hold);
  /* he sways up to a fifth of a radian by himself, so only a clear turn counts */
  const held = await swipe(true); await page.waitForTimeout(700); expect(Math.abs(await spin() - held)).toBeLessThan(.25); const thrown = await swipe(false); await expect.poll(async () => Math.abs(await spin() - thrown), { timeout: 15000 }).toBeGreaterThan(.45);
  await page.waitForTimeout(2500); const rest = await spin(); await page.waitForTimeout(500); expect(Math.abs(await spin() - rest)).toBeLessThan(.2);
});
test('an empty card has a drawing, a line and one button, and no card on Fuel is a tall void', async ({ page }) => {
  await open(page, {}, { hash: '#progress' }); await expect(page.locator('#fxWeightChart .has-art svg')).toBeVisible(); await expect(page.locator('#fxWeightChart [data-weigh]')).toHaveCount(1); await expect(page.locator('#fxLiftChart [data-go="train"]')).toHaveCount(1);
  await page.evaluate(() => window.forgeUI.show('health')); await pass(page, 900); await expect(page.locator('main .has-art:visible, .has-art:visible')).toHaveCount(4); await page.evaluate(() => window.forgeUI.show('fuel')); await pass(page, 900);
  expect(await page.locator('.fx-pool').evaluate(e => e.offsetHeight)).toBeLessThan(260); await expect(page.locator('.fx-pool li:not(:empty)')).toHaveText(['3 L', '2 L', '1 L']); expect(await noWide(page)).toBe(true);
});
test('the Front and Back buttons sit under his feet, and Back shows his back', async ({ page }) => {
  await open(page, {}, { hash: '#progress' }); const r = await page.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(); return b('.mm-turn').top - b('#fxMap').bottom; }); expect(r).toBeGreaterThanOrEqual(0);
});
test('missed, resting, today and coming days all look different', async ({ page }) => {
  await open(page); const look = await page.evaluate(() => [0, 2, 3, 6].map(i => { const d = document.querySelectorAll('#fxWeek .fx-day')[i], c = getComputedStyle(d.querySelector('b')); return [d.dataset.state, c.backgroundColor, c.boxShadow, c.outlineStyle].join(); })); expect(new Set(look.slice(0, 3)).size).toBe(3); expect(look[0]).toMatch(/^missed/);
});
test('desktop workout: the lift stands beside the controls, everything fits without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 }); await open(page, {}, { hash: '#train' }); await page.locator('[data-pick="upper-a"]').first().click(); await pass(page, 900); await page.locator('#fxTrainHero [data-start]').click(); await pass(page, 1200);
  const r = await page.evaluate(() => { const b = q => document.querySelector(q).getBoundingClientRect(); return { stage: b('.px-stage').right, name: b('.px-name').left, w: b('.px-stage').width, low: b('.px-extra').bottom, foot: b('.px-foot').top }; }); expect(r.stage).toBeLessThanOrEqual(r.name); expect(r.w).toBeGreaterThan(500); expect(r.low).toBeLessThanOrEqual(r.foot); expect(await noWide(page)).toBe(true);
});
/* 9/10 plan, phase 4 */
test('every mistake looks different from the right way, or says that the speed is the mistake', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); const all = await page.evaluate(() => Object.values(window.forgeEx).filter(e => window.forgeHow[e.name.toLowerCase()]).map(e => [e.name, window.forgeAthlete.gap(e.name)]));
  expect(all.length).toBeGreaterThan(40); expect(all.filter(([, g]) => !g || !(g.quick || g.kit || g.d >= 7)).map(([n, g]) => n + ' ' + JSON.stringify(g))).toEqual([]);
});
test('form check: the pin has its own words, and a too-fast lift says so', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); const note = async n => { await page.evaluate(n => { const b = document.createElement('button'); b.dataset.formCheck = n; document.body.append(b); b.click(); b.remove(); }, n); await pass(page, 600); const t = await page.locator('#fxSheet .fc-pair ~ .fx-note').first().textContent(); await page.evaluate(() => window.forgeUI.closeSheet(true)); await pass(page, 400); return t; };
  expect(await note('Barbell Back Squat (high bar)')).toContain('The pin marks where it goes wrong'); expect(await note('Leg Extension')).toContain('the mistake is the speed');
});
test('the rep counter can be found on the lift page, and only for lifts it can count', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { throw new DOMException('no', 'NotAllowedError'); } } })); await open(page, {}, { hash: '#train' });
  const see = async n => { await page.evaluate(n => window.forgeUI.openLift(n), n); await pass(page, 600); }; await see('Barbell Back Squat (high bar)'); const b = page.locator('#fxSheet [data-count]'); await expect(b).toBeVisible(); expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(48); await b.click(); await pass(page, 600); await expect(page.locator('#cm [data-cam="start"]')).toBeVisible();
  await page.evaluate(() => window.forgeUI.closeSheet(true)); await pass(page, 400); await see('Barbell Flat Bench Press'); await expect(page.locator('#fxSheet [data-count]')).toHaveCount(0);
});
test('ticking a meal answers with a tap and a sound; unticking stays quiet; off means off', async ({ page }) => {
  await page.addInitScript(() => { window.BUZZ = []; Object.defineProperty(navigator, 'vibrate', { value: v => { window.BUZZ.push(v); return true; } }); }); await open(page, {}, { hash: '#fuel' }); const m = page.locator('#fxMeals [data-meal="0"]'), n = () => page.evaluate(() => window.BUZZ.length), a = await n();
  await m.click(); expect(await n()).toBe(a + 1); await expect(m).toHaveAttribute('aria-checked', 'true'); await m.click(); expect(await n()).toBe(a + 1); await page.evaluate(() => localStorage.setItem('forge_sound', 'false')); await m.click(); expect(await n()).toBe(a + 1);
});
test('a stage that is still loading holds his place instead of showing a black box', async ({ page }) => {
  await open(page, {}, { hash: '#train' }); const s = await page.evaluate(() => { const d = document.createElement('div'); d.className = 'fx-stage'; d.dataset.demo = 'x'; d.style.height = '300px'; document.querySelector('#fxTrainHero').append(d); const r = () => getComputedStyle(d, '::before').content; const a = r(); d.classList.add('is-on'); const b = r(); d.remove(); return [a, b]; }); expect(s).toEqual(['""', 'none']);
});
test('keyboard: Tab goes down the page card by card, always with a visible ring, and never into the closed video player', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 }); await open(page);
  for (const v of ['today', 'fuel', 'progress']) {
    await page.evaluate(v => { window.forgeUI.show(v); }, v); await pass(page, 900); await page.evaluate(() => { const h = document.querySelector('.fx-herobar:not([hidden])') && [...document.querySelectorAll('.fx-herobar button')].find(b => b.offsetParent); h.focus(); });
    const seen = []; for (let i = 0; i < 45; i++) { await page.keyboard.press('Tab'); const s = await page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return { id: e.id, tag: e.tagName, card: (e.closest('.fx-card') || {}).id || '', ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0 || c.boxShadow !== 'none', name: (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 24) }; }); if (s.tag === 'BODY') break; seen.push(s); }
    expect(seen.length, v).toBeGreaterThan(8); expect(seen.filter(s => s.id === 'videoFrame'), v).toEqual([]); expect(seen.filter(s => !s.ring).map(s => s.name), v).toEqual([]);
    const cards = seen.map(s => s.card).filter((c, i, a) => c && c !== a[i - 1]); expect(new Set(cards).size, v + ' ' + cards).toBe(cards.length);
  }
});
test('no card on a tablet or a desktop is half empty on a rest day', async ({ page }) => {
  await open(page, {}, { at: '09:00' }); for (const w of [768, 1280]) { await page.setViewportSize({ width: w, height: 900 }); for (const v of ['today', 'fuel', 'health']) { await page.evaluate(v => window.forgeUI.show(v), v); await pass(page, 900);
    const gaps = await page.evaluate(() => [...document.querySelectorAll('main .fx-card')].filter(c => c.offsetParent && c.id).map(c => { const b = c.getBoundingClientRect().bottom, low = Math.max(...[...c.querySelectorAll('*')].filter(e => e.offsetHeight > 1 || e.tagName === 'CANVAS').map(e => e.getBoundingClientRect().bottom)); return [c.id, Math.round(b - low)]; }).filter(x => x[1] > 200)); expect(gaps, w + ' ' + v).toEqual([]); expect(await noWide(page)).toBe(true); } }
});
for (const [day, date] of [['rest', '2026-12-23'], ['lifting', '2026-12-21'], ['boxing', '2026-12-26']]) for (const at of ['08:00', '20:00']) test(`Today and Train leave no hole beside a card: ${day} day at ${at}`, async ({ page }) => {
  await fake(page, 'install', { time: new Date(`${date}T${at}:00`) }); await page.addInitScript(() => { localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', '{"noHome":true}'); localStorage.setItem('forge_program', '{"week":12,"from":"2026-12-21"}'); }); await page.goto('./'); await pass(page, 5000); await expect(page.locator('#forgeLoader')).toHaveCount(0);
  for (const w of [768, 1280]) { await page.setViewportSize({ width: w, height: 900 }); for (const v of ['today', 'train']) { await page.evaluate(v => window.forgeUI.show(v), v); await pass(page, 1000);
    const holes = await page.evaluate(() => { const box = e => { let x = 0, y = 0, n = e; while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y, x + e.offsetWidth, y + e.offsetHeight]; }, g = [...document.querySelectorAll('.fx-grid')].find(e => e.offsetParent), k = [...g.children].filter(e => e.offsetParent), c = k.map(box), L = Math.min(...c.map(b => b[0])), R = Math.max(...c.map(b => b[2])), top = Math.min(...c.map(b => b[1])), end = Math.max(...c.map(b => b[3])); let worst = 0, y0 = 0; for (const x of [L + 60, (L + R) / 2 - 60, R - 60]) { let run = 0; for (let y = top; y < end; y += 4) { run = c.some(b => b[0] <= x && b[2] >= x && b[1] <= y && b[3] >= y) ? 0 : run + 4; if (run > worst) { worst = run; y0 = y; } } } return worst < 24 ? '' : `${worst}px at ${y0}: ` + k.map((e, i) => e.id + ' ' + c[i].join()).join(' | '); }); expect(holes, w + ' ' + v).toBe(''); } }
});
test('Menu tiles: two in a row on a small phone, and at the largest text no word leaves its tile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 }); await open(page, {}, { hash: '#more' }); const T2 = () => page.evaluate(() => { const l = [...document.querySelectorAll('.fx-tile')].filter(e => e.offsetParent), W = document.querySelector('main').getBoundingClientRect().right; return { side: l[0].getBoundingClientRect().top === l[1].getBoundingClientRect().top, out: l.filter(e => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > W - 10).map(e => e.textContent.slice(0, 20)) }; });
  expect(await T2()).toEqual({ side: true, out: [] }); await page.locator('[data-text="1.25"]').click(); await pass(page, 600); expect((await T2()).out).toEqual([]);
});
