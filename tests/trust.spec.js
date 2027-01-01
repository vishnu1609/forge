/* Phase 1: FORGE never loses data. 375px wide, made-up data, no real database.
   Each "phone" is its own browser profile, so nothing is shared between two of them except the pretend server. */
const { test, expect, devices } = require('@playwright/test');
const PHONE = { ...devices['iPhone 13 Mini'], defaultBrowserType: undefined, viewport: { width: 375, height: 812 } };
const BENCH = 'Barbell Flat Bench Press';
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const past = { date: day(-7), session: 'Upper A (Push)', exercise: BENCH, weight: 80, sets: 4, reps: '6,6,5,5', id: 1 };
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const done = a => a.ex.reduce((t, x) => t + x.sets.filter(q => q.done).length, 0);
const ready = page => expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });

async function phone(browser, store = {}, opts = {}) {
  const c = await browser.newContext({ ...PHONE, reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL, ...opts });
  await c.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); localStorage.setItem('forge_cloud_config', JSON.stringify({ noHome: true })); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, store);
  return c;
}
const go = async (c, hash = '') => { const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.goto('./' + hash); await ready(p); return p; };
const start = async p => { await p.locator('[data-pick="upper-a"]').first().click(); await p.locator('#fxTrainHero [data-start="upper-a"]').click(); await expect(p.locator('#fxPlayer')).toBeVisible(); };
const logSet = async p => { if (await p.locator('[data-px="skip"]').isVisible()) await p.locator('[data-px="skip"]').click(); await p.locator('[data-px="log"]').click(); };
const save = async p => { await p.locator('[data-px="finish"]').first().click(); await p.locator('[data-px="save"]').click(); await expect(p.locator('.px-done')).toBeVisible(); await p.locator('[data-px="exit"]').click(); };
/* the offline copy is complete once the worker controls the page */
const kept = p => p.evaluate(async () => { await navigator.serviceWorker.ready; if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })); });

test('a workout is logged, and every set is right', async ({ browser }) => {
  const c = await phone(browser, { workout: [past] }), p = await go(c, '#train'); await start(p);
  await p.fill('#pxW', '82.5'); await p.fill('#pxR', '6'); await logSet(p); await logSet(p); await save(p);
  const w = (await stored(p, 'workout')).filter(l => l.date === day(0)); expect(w).toHaveLength(1); expect(w[0]).toMatchObject({ exercise: BENCH, weight: 82.5, sets: 2 });
  expect(await stored(p, 'workout')).toHaveLength(2); expect(await stored(p, 'sessions')).toHaveLength(1); expect(await stored(p, 'active')).toBeNull(); expect(p.errors).toEqual([]); await c.close();
});

test('closed in the middle of a workout: it opens again at the same set', async ({ browser }) => {
  const c = await phone(browser, { workout: [past] }); let p = await go(c, '#train'); await start(p); await logSet(p); await logSet(p); const at = await stored(p, 'active');
  await p.close({ runBeforeUnload: false }); p = await go(c); await expect(p.locator('#fxResume')).toBeVisible(); await p.locator('#fxResume').click(); await expect(p.locator('[data-px="log"]').or(p.locator('[data-px="skip"]')).first()).toBeVisible();
  const now = await stored(p, 'active'); expect(done(now)).toBe(2); expect(now.start).toBe(at.start); await logSet(p); await save(p); expect((await stored(p, 'workout')).find(l => l.date === day(0)).sets).toBe(3); await c.close();
});

test('food: a meal, water and typed extra food survive closing the app', async ({ browser }) => {
  const c = await phone(browser); let p = await go(c, '#fuel'); await p.locator('#fxFuelHero [data-meal="0"]').click(); await p.locator('#fxWater [data-water="1"]').click();
  await p.locator('#fxMeals [data-food="add"]').click(); await p.fill('[name=what]', 'Jamakaya'); await p.locator('[data-food="self"]').click(); await p.fill('[name=kcal]', '68'); await p.locator('[data-form="foodsave"] .fx-go').click(); await expect(p.locator('#fxSheet')).toBeHidden();
  await p.close(); p = await go(c, '#fuel'); const f = (await stored(p, 'fuel'))[day(0)]; expect(f.meals).toEqual([0]); expect(f.water).toBe(1); await expect(p.locator('#fxMeals')).toContainText('Jamakaya'); await c.close();
});

const everything = {
  workout: [past, { ...past, date: day(-3), id: 2, weight: 82.5 }], body: [{ date: day(-1), weight: 104.2, waist: 35, notes: 'after "fast" & <walk>' }], sessions: [{ id: 'upper-a', date: day(-7), mins: 64 }], program: { week: 5, from: day(-14) },
  fuel: { [day(-1)]: { meals: [0, 1, 2], water: 7, supps: ['Creatine Monohydrate'] } }, taken: { [day(-1)]: { m1: 1 } }, foods: { 8901234567894: { n: 'Test curd', kcal: 60, p: 3.5, c: 4.7, f: 3, serve: 0 } }, reminders: { workout: { on: true, at: '18:30' } },
  health: [{ id: 'h1', type: 'report', date: day(-20), title: 'Test report', values: [{ n: 'Uric acid', v: 6.1, u: 'mg/dL', lo: 3.5, hi: 7.2 }], files: [], meds: [] }],
  active: { id: 'upper-a', date: day(0), start: 1700000000000, idx: 0, rest: null, ex: [{ name: BENCH, why: '', range: '4–6', sets: [{ w: 80, r: 6, done: true }, { w: 80, r: 6, done: false }] }] }
};
test('backup file: a brand new phone gets everything back, twice adds nothing, and it holds no keys', async ({ browser }) => {
  const a = await phone(browser, { ...everything, cloud_config: { noHome: true, aiKey: 'AIzaTest_0123456789-abcdef' } }), p = await go(a, '#sync'), wait = p.waitForEvent('download'); await p.locator('[data-sync="backup"]').click(); const file = await (await wait).path(), text = require('fs').readFileSync(file, 'utf8'); expect(text).not.toContain('AIza');
  const b = await phone(browser), q = await go(b, '#sync'); for (let i = 0; i < 2; i++) { await q.setInputFiles('#fxRestore', { name: 'forge-backup.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await expect(q.locator('#toast')).toHaveText('Backup restored'); await q.waitForTimeout(300); }
  const plain = v => Array.isArray(v) ? v.map(({ id, ...x }) => JSON.stringify(x, Object.keys(x).sort())).sort() : v;
  for (const k of ['workout', 'body', 'sessions']) expect(plain(await stored(q, k)), k).toEqual(plain(everything[k]));
  for (const k of ['fuel', 'taken', 'foods', 'reminders', 'health']) expect(await stored(q, k), k).toEqual(everything[k]);
  expect((await stored(q, 'program')).week).toBe(5); expect(done(await stored(q, 'active'))).toBe(1); await expect(q.locator('#fxResume')).toBeVisible(); expect(q.errors).toEqual([]); await a.close(); await b.close();
});

test('restore: a broken or hostile file changes nothing and runs nothing', async ({ browser }) => {
  const c = await phone(browser, { workout: [past] }), p = await go(c, '#sync'), put = async t => { await p.setInputFiles('#fxRestore', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(t) }); await p.waitForTimeout(400); };
  await put('{"workout": [{"date'); await expect(p.locator('#toast')).toHaveText('That is not a FORGE backup'); expect(await stored(p, 'workout')).toEqual([past]);
  const bad = '<img src=x onerror="window.hacked=1">'; await put(JSON.stringify({ workout: [{ date: day(-2), session: bad, exercise: bad, weight: 10, sets: 1, reps: bad, id: 9 }], body: [], app: { active: { id: 'upper-a', date: day(0), start: 5, idx: 9, ex: [] } } }));
  await p.evaluate(() => { window.forgeUI.show('log'); window.forgeAPI.renderWorkoutLogs(); window.forgeAPI.activateTrackerTab('workout'); }); await expect(p.locator('#workoutLogBody li')).toHaveCount(2); await p.waitForTimeout(300);
  expect(await p.evaluate(() => window.hacked)).toBeUndefined(); expect(await p.locator('#workoutLogBody img').count()).toBe(0); expect(await stored(p, 'active')).toBeNull(); await c.close();
});

/* a pretend database living in the test, shared by two separate phones */
async function wire(c, server) {
  await c.exposeFunction('srvRead', from => server.rows.filter(r => r.updated_at >= from)); await c.exposeFunction('srvWrite', rows => { rows.forEach(r => { const n = { ...r, updated_at: new Date().toISOString() }, i = server.rows.findIndex(x => x.id === r.id); if (i < 0) server.rows.push(n); else server.rows[i] = n; }); });
  await c.addInitScript(() => { const user = { id: 'u1', email: 'a@b.test' }, no = { error: { message: 'Failed to fetch' } };
    const table = () => { let from = ''; const q = { select: () => q, gte: (_, v) => { from = v; return q; }, order: () => q, range: async () => window.offline ? no : { data: await window.srvRead(from), error: null }, upsert: async rows => { if (window.offline) return no; await window.srvWrite(rows); return { error: null }; } }; return q; };
    const api = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user } } }) }, from: table, storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }), download: async () => ({ error: 1 }) }) } }) }; Object.defineProperty(window, 'supabase', { get: () => api, set() {} }); });
}
const sync = p => p.evaluate(async () => { await window.forgeStore.sync(); await window.forgeStore.sync(); return window.forgeStore.status().state; });
test('two phones: logs made on both, one of them offline, all end up on both', async ({ browser }) => {
  const server = { rows: [] }, cfg = { cloud_config: { supabaseUrl: 'https://x.test', supabaseKey: 'k'.repeat(30) } }, a = await phone(browser, { ...cfg, workout: [past] }, { serviceWorkers: 'block' }), b = await phone(browser, cfg, { serviceWorkers: 'block' }); await wire(a, server); await wire(b, server);
  const p = await go(a), q = await go(b); expect(await sync(p)).toBe('synced'); await sync(q); expect(await stored(q, 'workout')).toHaveLength(1);
  await q.evaluate(() => { window.offline = true; }); expect(await sync(q)).toBe('error');
  await q.evaluate(async d => { await window.forgeAPI.forgeDB.addWorkout({ date: d, session: 'Upper B (Pull)', exercise: 'Chin-Ups', weight: 0, sets: 3, reps: '8,7,6', id: 77 }); window.forgeStore.put('fuel', { [d]: { meals: [1], water: 2 } }); window.forgeDay.set({ [d]: { sore: 1, energy: 0, time: 35 } }); }, day(0));
  await p.evaluate(async d => { await window.forgeAPI.forgeDB.addBody({ date: d, weight: 104 }); window.forgeStore.put('fuel', { [d]: { meals: [0], water: 4 } }); }, day(0)); await sync(p);
  await q.evaluate(() => { window.offline = false; }); expect(await sync(q)).toBe('synced'); await sync(p);
  for (const x of [p, q]) { expect(await stored(x, 'workout')).toHaveLength(2); expect(await stored(x, 'body')).toHaveLength(1); const f = (await stored(x, 'fuel'))[day(0)]; expect(f.meals.sort()).toEqual([0, 1]); expect(f.water).toBe(4); expect((await stored(x, 'day'))[day(0)]).toMatchObject({ sore: 1, energy: 0, time: 35 }); }
  await a.close(); await b.close();
});

test('nothing from other sites is needed to open: own fonts, own database script', async ({ page }) => {
  const out = []; await page.route(u => u.hostname !== 'localhost', r => { out.push(r.request().url()); }); /* never answered, like a dead connection */
  for (const f of ['./', './diet.html']) { await page.goto(f, { timeout: 10000 }); expect(await page.evaluate(async () => { await document.fonts.ready; return [...new Set([...document.fonts].filter(x => x.status === 'loaded').map(x => x.family.replace(/"/g, '')))].sort(); })).toEqual(['Barlow Condensed', 'Space Grotesk']); if (f === './') expect(await page.evaluate(() => typeof window.supabase.createClient)).toBe('function'); }
  expect(out.filter(u => !/supabase\.co/.test(u))).toEqual([]);
});
test('airplane mode: opens from nothing, full workout and food, nothing lost when back online', async ({ browser }) => {
  const c = await phone(browser, { workout: [past] }); let p = await go(c); await kept(p); await p.close(); await c.setOffline(true);
  p = await go(c, '#train'); expect(await p.evaluate(() => typeof window.supabase)).toBe('object'); expect(await p.evaluate(() => document.fonts.load('900 40px "Barlow Condensed"').then(f => f.length))).toBeGreaterThan(0);
  await start(p); const stage = p.locator('.px-stage canvas, .fx-stage canvas').first(); await expect(stage).toBeAttached(); const sets = await p.locator('.px-sets li').count(); expect(sets).toBeGreaterThan(1); for (let i = 0; i < sets; i++) await logSet(p);
  await p.close(); p = await go(c); await p.locator('#fxResume').click(); await save(p); await p.evaluate(() => window.forgeUI.show('fuel')); await p.locator('#fxFuelHero [data-meal="0"]').click();
  await p.goto('./diet.html#p1'); await expect(p.locator('body')).toContainText(/kcal/); expect(p.errors).toEqual([]);
  await c.setOffline(false); await p.goto('./'); await ready(p); expect((await stored(p, 'workout')).find(l => l.date === day(0)).sets).toBe(sets); expect((await stored(p, 'fuel'))[day(0)].meals).toEqual([0]); await c.close();
});

/* a real server for one test: page.route cannot reach what the offline worker asks for. state.silent stops it answering, state.edit changes a file */
async function server(state) {
  const http = require('http'), fs = require('fs'), path = require('path'), type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
  const s = http.createServer((q, r) => { if (state.silent) return; const f = path.join(state.root || path.join(__dirname, '..'), path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(!e && state.edit ? state.edit(path.basename(f), b) : b); }); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); return { url: `http://localhost:${s.address().port}/`, drop: () => s.closeAllConnections(), stop: () => { s.closeAllConnections(); s.close(); } };
}
test('weak gym signal: a server that never answers does not hold the app up', async ({ browser }) => {
  const state = { root: process.env.FORGE_ROOT }, s = await server(state), c = await phone(browser, {}, { baseURL: s.url }); try {
    let p = await go(c); await kept(p); await p.close(); state.silent = true; s.drop(); p = await c.newPage(); const t = Date.now(); p.goto('./#train').catch(() => {});
    await expect(p.locator('#fxPick [data-pick]').first()).toBeVisible({ timeout: 6000 }); expect(Date.now() - t).toBeLessThan(6000);
  } finally { await c.close(); s.stop(); }
});

test('an update arrives by itself, keeps every log, and waits while something is being used', async ({ browser }) => {
  const state = {}, s = await server(state), c = await phone(browser, { workout: [past] }, { baseURL: s.url }), release = n => { state.edit = (f, b) => f === 'sw.js' ? b.toString().replace(/forge-v\d+/, 'forge-v' + n) : f === 'index.html' ? b.toString().replace('<body>', `<body data-build="${n}">`) : b; }; try {
    let p = await go(c); await kept(p); await p.close(); release(901); p = await c.newPage(); await p.goto('./'); await expect(p.locator('body')).toHaveAttribute('data-build', '901', { timeout: 10000 }); expect(await stored(p, 'workout')).toEqual([past]); expect(await p.evaluate(async () => (await caches.keys()).length)).toBe(1); await ready(p); await p.close();
    p = await c.newPage(); await p.goto('./#train'); await ready(p); await start(p); release(902); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(), n = new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true })); await r.update(); await n; }); await p.waitForTimeout(800);
    await expect(p.locator('#fxPlayer')).toBeVisible(); await expect(p.locator('body')).toHaveAttribute('data-build', '901'); await logSet(p); await p.close(); p = await go(c); await expect(p.locator('body')).toHaveAttribute('data-build', '902'); expect(done(await stored(p, 'active'))).toBe(1);
  } finally { await c.close(); s.stop(); }
});

test('a broken update: a file is missing on the server, so the old version stays, whole and working, and the next good one arrives', async ({ browser }) => {
  const state = {}, s = await server(state), c = await phone(browser, { workout: [past] }, { baseURL: s.url }); try {
    let p = await go(c); await kept(p); await p.close(); state.edit = (f, b) => f === 'sw.js' ? b.toString().replace(/forge-v\d+/, 'forge-v950').replace("'./forge-act.js'", "'./gone.js'") : f === 'index.html' ? b.toString().replace('<body>', '<body data-build="950">') : b;
    p = await c.newPage(); await p.goto('./'); await ready(p); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); const w = r.installing; if (w) await new Promise(ok => w.addEventListener('statechange', () => { if (w.state === 'redundant' || w.state === 'activated') ok(); })); }); await p.reload(); await ready(p); await expect(p.locator('body')).not.toHaveAttribute('data-build', '950'); expect(await stored(p, 'workout')).toEqual([past]); await p.close();
    state.edit = (f, b) => f === 'sw.js' ? b.toString().replace(/forge-v\d+/, 'forge-v951') : f === 'index.html' ? b.toString().replace('<body>', '<body data-build="951">') : b; p = await c.newPage(); await p.goto('./'); await expect(p.locator('body')).toHaveAttribute('data-build', '951', { timeout: 10000 }); expect(await stored(p, 'workout')).toEqual([past]);
  } finally { await c.close(); s.stop(); }
});

test('everything the page loads is in the offline copy', async ({ browser }) => {
  const c = await phone(browser), p = await go(c); await kept(p);
  const lost = await p.evaluate(async () => { const n = (await caches.keys()).filter(k => k.startsWith('forge-')), k = await caches.open(n[0]), out = n.length === 1 ? [] : ['caches: ' + n]; for (const u of [...document.querySelectorAll('script[src], link[rel="stylesheet"], link[rel="manifest"]')].map(e => e.src || e.href)) if (!await k.match(u, { ignoreVary: true })) out.push(u); return out; }); expect(lost).toEqual([]); await c.close();
});

test('one data file: no hidden legacy sections are left, and the programme is complete', async ({ browser }) => {
  const c = await phone(browser), p = await go(c); expect(await p.locator('[data-view="legacy"], #nutrition, #schedule, #sessionsBody, #muscleViz, #roadmap, .ex-table').count()).toBe(0);
  const r = await p.evaluate(() => Object.fromEntries(Object.entries(window.forgeData.PROGRAM).map(([k, v]) => [k, v.ex.length]))); expect(r).toEqual({ 'upper-a': 11, 'lower-a': 11, 'upper-b': 11, 'lower-b': 10, boxing: 0, 'db-home': 10 });
  for (const v of ['today', 'train', 'fuel', 'progress', 'health', 'plan', 'more', 'waist', 'kegel', 'glossary', 'sync', 'log']) { await p.evaluate(v => window.forgeUI.show(v), v); expect(await p.evaluate(() => document.documentElement.scrollWidth), v).toBeLessThanOrEqual(376); }
  expect(p.errors).toEqual([]); await c.close();
});
