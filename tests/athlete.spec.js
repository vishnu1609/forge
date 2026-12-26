/* The athlete: phases, holds, real plates, straight arms, taking turns. No real logs are used. */
const { test, expect } = require('@playwright/test');
const errs = new WeakMap(), BENCH = 'Barbell Flat Bench Press';
async function open(page, hash = '#train', store = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message));
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { cloud_config: { noHome: true }, ...store });
  await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const lift = async (page, name) => { await page.evaluate(n => window.forgeUI.openLift ? window.forgeUI.openLift(n) : document.querySelector(`[data-lift="${n}"]`).click(), name); await expect(page.locator('.sh-stage')).toHaveClass(/is-on/, { timeout: 15000 }); };
/* Monday's workout, whatever today is: Saturday and rest days have no Start button */
const start = async page => { await page.locator('#fxPick [data-pick]').first().click(); await page.locator('[data-start]:visible').first().click(); };
const pic = (page, sel) => page.evaluate(s => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; }, sel + ' canvas');
const names = page => page.evaluate(() => [...new Set(Object.values(window.forgeEx).map(e => e.name))]);
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('raises and flies keep a nearly straight arm through the whole rep', async ({ page }) => {
  await open(page); const L = (await names(page)).filter(n => /raise|fly/i.test(n) && !/calf|leg raise/i.test(n)); expect(L.length).toBeGreaterThan(5);
  const low = await page.evaluate(L => L.map(n => [n, Math.min(...window.forgeAthlete.reach(n))]), L); for (const [n, v] of low) expect(v, n).toBeGreaterThan(.88);
});

test('alternating lifts take turns, two-hand lifts do not', async ({ page }) => {
  await open(page); const gap = (n, k, side) => page.evaluate(([n, k, s]) => { const X = window.forgeAthlete.skeleton(n, k, s); return X.wr[0][1] - X.wr[1][1]; }, [n, k, side]);
  expect(await gap('Hammer Curl (alternating)', 0, 0)).toBeGreaterThan(.1); expect(await gap('Hammer Curl (alternating)', 0, 1)).toBeLessThan(-.1); expect(Math.abs(await gap('Hammer Curl (alternating)', 1, 0))).toBeLessThan(.01); expect(Math.abs(await gap('DB Hammer Curl', 0, 1))).toBeLessThan(.01);
  const foot = s => page.evaluate(s => window.forgeAthlete.skeleton('DB Reverse Lunge', 1, s).an.map(a => a[0]), s), a = await foot(0), b = await foot(1); expect(a[0]).toBeGreaterThan(a[1] + .3); expect(b[1]).toBeGreaterThan(b[0] + .3);
});

test('planted feet do not slide, and hands stay on the bar, in every lift', async ({ page }) => {
  await open(page); const bad = await page.evaluate(() => { const A = window.forgeAthlete, out = [], d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const e of new Map(Object.values(window.forgeEx).map(e => [e.name, e])).values()) { const P = [0, .25, .5, .75, 1].map(k => A.skeleton(e.name, k, 0));
      if (/squat|romanian|press|curl|raise|shrug|pushdown|pull|fly/i.test(e.name) && !/leg|calf|split|single|lying|prone|chin|adduct|abduct/i.test(e.name)) { const s = Math.max(...P.map(X => d(X.an[0], P[0].an[0]))); if (s > .004) out.push([e.name, 'foot slides', s]); }
      if (e.bar) { const g = P.map(X => X.gr[0][1] - X.gr[1][1]); if (Math.max(...g.map(Math.abs)) > .004) out.push([e.name, 'bar tilts']); }
      if (P.some(X => X.an.some(a => a[1] < .02) || X.kn.some(k => k[1] < .02))) out.push([e.name, 'through the floor']); } return out; }); expect(bad).toEqual([]);
});

test('every lift shows Stretch, and the rep takes no longer than before', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => Object.values(window.forgeEx).filter(e => e.tempo).map(e => { const b = window.forgeMotion.beats(e.tempo), v = (e.tempo.match(/\d+/g) || []).map(Number), old = v.length >= 3 ? [Math.max(v[0], 1.2), v[1], Math.max(v[2], .85), Math.max(v[3] || 0, .35)] : [2, .001, 1, 1]; return { n: e.name, s: b[1], more: b.reduce((a, c) => a + c) - old.reduce((a, c) => a + c) }; }));
  for (const x of r) { expect(x.s, x.n).toBeGreaterThanOrEqual(.35); expect(Math.abs(x.more), x.n).toBeLessThan(.01); }
});

test('phase buttons: a tap holds him, the step is shown, and a second tap carries on', async ({ page }) => {
  await open(page); await lift(page, BENCH); const b = page.locator('.rep-parts [data-part="1"]'), say = page.locator('.rep-parts p'); for (const h of await page.locator('.rep-parts button').evaluateAll(l => l.map(x => x.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(48);
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.sh-stage .fm-beat')).toHaveText('Stretch'); await expect(say).toHaveText(await page.evaluate(n => window.forgeHow[n.toLowerCase()].steps[1], BENCH));
  await page.waitForTimeout(700); const k = () => page.evaluate(() => document.querySelector('.sh-stage').forgeNow().k); expect(await k()).toBe(1); await page.waitForTimeout(900); expect(await k()).toBe(1);
  await page.locator('.rep-parts [data-part="3"]').click(); await expect.poll(k).toBe(0); await expect(b).toHaveAttribute('aria-pressed', 'false');
  await page.locator('.rep-parts [data-part="3"]').click(); await expect(say).toHaveText('Tap a part to hold him there.'); await expect.poll(k, { timeout: 60000 }).toBeGreaterThan(.2); expect(await page.evaluate(() => { const s = document.querySelector('#fxSheet'); return s.scrollWidth - s.clientWidth; })).toBeLessThanOrEqual(0);
});

test('phase buttons work with reduced motion too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await lift(page, BENCH); await page.waitForTimeout(300); const a = await pic(page, '.sh-stage'); await page.locator('.rep-parts [data-part="1"]').click(); await page.waitForTimeout(300); const b = await pic(page, '.sh-stage'); expect(b).not.toBe(a); await page.waitForTimeout(400); expect(await pic(page, '.sh-stage')).toBe(b);
});

test('form check: one button holds both athletes at the same moment', async ({ page }) => {
  await open(page); await lift(page, BENCH); await page.getByRole('button', { name: 'Check my form' }).click(); for (const s of ['#fcGood', '#fcBad']) await expect(page.locator(s)).toHaveClass(/is-on/, { timeout: 15000 });
  await page.locator('.rep-parts [data-part="1"]').click(); await expect.poll(() => page.evaluate(() => ['#fcGood', '#fcBad'].map(s => document.querySelector(s).forgeNow().k)), { timeout: 15000 }).toEqual([1, 1]);
});

test('his bar carries the plates for the weight you type', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.locator('[data-pick="upper-a"], [data-pick]').first().click(); await start(page); await expect(page.locator('#pxW')).toBeVisible();
  await page.evaluate(() => { const L = [...document.querySelectorAll('.px-stage')]; return L.length; }); const st = page.locator('.px-stage'), load = () => st.evaluate(e => e.forgeLoad); await expect(st).toHaveClass(/is-on/, { timeout: 15000 });
  await page.locator('#pxW').fill('60'); await expect.poll(async () => (await load()).w).toBe(60); await page.waitForTimeout(250); const a = await pic(page, '.px-stage'); await page.locator('#pxW').fill('100'); await expect.poll(async () => (await load()).w).toBe(100); await page.waitForTimeout(250); expect(await pic(page, '.px-stage')).not.toBe(a);
  const fit = await page.evaluate(() => { const f = document.querySelector('.px-fold').getBoundingClientRect(), b = document.querySelector('#pxFoot').getBoundingClientRect(); return { over: f.bottom - b.top, wide: document.documentElement.scrollWidth - innerWidth }; }); expect(fit.over).toBeLessThanOrEqual(1); expect(fit.wide).toBeLessThanOrEqual(0);
});

test('quality steps down when frames are slow, comes back when smooth, and does not flap', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); const r = await page.evaluate(() => { const M = window.forgeMotion, q = M.quality; let t = 0; const run = (ms, n) => { for (let i = 0; i < n; i++) { t += ms; M.judge(ms, t); } return q.n; }; q.n = 0; q.slow = q.good = 0; q.bad = [0, 0, 0, 0];
    const o = { fast: run(16.7, 600), blip: run(60, 2), slow: 0, soon: 0, later: 0, floor: 0, pause: 0 }; run(16.7, 60); o.slow = run(34, 20); o.soon = run(16.7, 500); o.later = run(16.7, 4200); o.floor = run(40, 400); o.pause = run(4000, 3); q.n = 0; q.slow = q.good = q.gap = 0; o.hiccup = run(600, 2); run(16.7, 60); o.crawl = run(400, 6); return o; });
  expect(r).toEqual({ fast: 0, blip: 0, slow: 1, soon: 1, later: 0, floor: 3, pause: 3, hiccup: 0, crawl: 2 });
});

test('he gets sweatier as sets are logged, and muscles shorten as he lifts', async ({ page }) => {
  await open(page); const f = await page.evaluate(() => { const F = window.forgeAthlete.flex; return { curl: [F('DB Hammer Curl', 1).biceps, F('DB Hammer Curl', 0).biceps], squat: [F('Barbell Back Squat (high bar)', 1).quads, F('Barbell Back Squat (high bar)', 0).quads], bench: [F('Barbell Flat Bench Press', 1).chest, F('Barbell Flat Bench Press', 0).chest], legcurl: [F('Seated Leg Curl', 1).hams, F('Seated Leg Curl', 0).hams] }; });
  for (const k in f) expect(f[k][1], k).toBeGreaterThan(f[k][0] + .15);
  await start(page); await expect(page.locator('#pxW')).toBeVisible(); const sweat = () => page.evaluate(() => document.querySelector('.px-stage').forgeSweat); expect(await sweat()).toBe(0); await page.locator('#pxW').fill('20'); await page.locator('[data-px="log"]').click(); await expect.poll(sweat).toBeGreaterThan(0);
});

/* ───────── phase 9: he moves like a person ───────── */
test('no pops, foot sliding or feet in the floor: set-up, reps, rest, a new best and back again, on every lift', async ({ page }) => {
  test.setTimeout(90000); await open(page); const bad = await page.evaluate(() => { const Y = window.forgeStory, K = window.forgeAthlete.kit, out = [], dt = 1 / 60;
    for (const e of new Map(Object.values(window.forgeEx).map(e => [e.name, e])).values()) { if (/farmer/i.test(e.name)) continue; const S = Y.create(e.name), B = window.forgeMotion.beats(e.tempo), seen = new Set(); let was = null, fast = 0, slide = 0, low = 9, nan = 0;
      for (let t = 0; t < 34; t += dt) { if (Math.abs(t - 14) < .01) S.react = 'best'; const r = Y.step(S, dt, { B, reps: 2, load: { w: 40 }, rest: t > 14 && t < 32 ? { left: 60 } : null, hold: null }); seen.add(r.mode); const sk = Y.settle(S, r.mode === 'reps' ? K.skeleton(S.s.mv, r.ph.k, window.forgeAthlete.sides(e.name) ? S.rep & 1 : 0) : r.sk); if (sk.J.some(j => j.some(v => !isFinite(v)))) nan++;
        if (was) { sk.J.forEach((j, i) => { fast = Math.max(fast, Math.hypot(...j.map((v, q) => v - was.J[i][q])) / dt); }); if (r.mode !== 'reps') [9, 16].forEach(i => { const a = sk.J[i], c = was.J[i]; if (a[1] < .04 && c[1] < .04) slide = Math.max(slide, Math.hypot(a[0] - c[0], a[2] - c[2]) / dt); low = Math.min(low, a[1]); }); } was = sk; }
      if (nan || fast > 10 || slide > 1 ||   /* 1 = one frame of touch-down, 1.6% of his height */ low < .02 || !['setup', 'reps', 'finish', 'cheer', 'rest'].every(m => seen.has(m))) out.push([e.name, { nan, fast, slide, low, seen: [...seen] }]); } return out; }); expect(bad).toEqual([]);
});

test('only the last reps slow down, and a heavy weight leaves the bottom slower', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => { const Y = window.forgeStory; return { t: [0, 3, 5, 6, 7].map(i => Y.tired(i, 8, 1)), beats: Y.repBeats([3, 1, 1, 1], 1), light: Y.drive(.3, 0), heavy: Y.drive(.3, 1), end: Y.drive(1, 1), h: [Y.heavy('Barbell Back Squat (high bar)', { w: 20 }), Y.heavy('Barbell Back Squat (high bar)', { w: 140 })] }; });
  expect(r.t.slice(0, 2)).toEqual([0, 0]); expect(r.t[2]).toBeGreaterThan(0); expect(r.t[4]).toBeGreaterThan(r.t[3]); expect(r.beats[2]).toBeGreaterThan(1.5); expect(r.heavy).toBeLessThan(r.light * .7); expect(r.end).toBeCloseTo(1, 5); expect(r.h[1]).toBeGreaterThan(r.h[0]);
});

test('logging a set: the screen changes at once, he re-racks and rests, and skipping the rest brings him straight back', async ({ page }) => {
  test.slow(); /* without a graphics chip he moves in slow motion */ await open(page); await start(page); const mode = () => page.evaluate(() => { const s = document.querySelector('.px-stage').forgeStory; return s && s() && s().mode; }); await expect(page.locator('.px-stage')).toHaveClass(/is-on/, { timeout: 15000 }); await expect.poll(mode, { timeout: 60000 }).toBe('reps');
  await page.locator('#pxW').fill('20'); const ms = await page.evaluate(() => { const t = performance.now(); document.querySelector('[data-px="log"]').click(); return document.querySelector('.on-rest, .at-rest') ? performance.now() - t : -1; }); expect(ms).toBeGreaterThan(0); expect(ms).toBeLessThan(1000);
  await expect.poll(mode).toMatch(/finish|cheer|rest/); await expect.poll(mode, { timeout: 60000 }).toBe('rest'); await page.locator('[data-px="skip"]').click(); await expect.poll(mode).toMatch(/setup|reps/); await expect.poll(mode, { timeout: 60000 }).toBe('reps');
});

test('reduced motion: he stands still, no walking about', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await start(page); await expect(page.locator('.px-stage')).toHaveClass(/is-on/, { timeout: 15000 }); expect(await page.evaluate(() => document.querySelector('.px-stage').forgeStory())).toBeNull(); let a; await expect.poll(async () => { const was = a; a = await pic(page, '.px-stage'); return a === was; }, { intervals: [1200] }).toBe(true); await page.waitForTimeout(1500); expect(await pic(page, '.px-stage')).toBe(a);
});
