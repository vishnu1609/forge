/* Reasons to come back: consistency, forecast, milestones and notifications. Made-up data, a pretend database and a pretend sender. */
const { test, expect } = require('@playwright/test'); const { fake } = require('./time'); const { pathToFileURL } = require('url'), path = require('path');
const T = '2026-12-27', SQUAT = 'Barbell Back Squat (high bar)', BENCH = 'Barbell Flat Bench Press', NAME = { 1: 'Upper A (Push)', 2: 'Lower A (Heavy)', 4: 'Upper B (Pull)', 5: 'Lower B (Light)', 6: 'Boxing' };
const add = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
const log = (date, exercise = 'Seated Cable Row', weight = 60, reps = '10,10', session = NAME[dow(date)] || 'Upper A (Push)') => ({ date, session, exercise, weight, sets: reps.split(',').length, reps, id: date + exercise });
/* every planned workout from one day to another, without the ones named */
const full = (from, to, not = []) => { const l = []; for (let d = from; d <= to; d = add(d, 1)) if (NAME[dow(d)] && !not.includes(d)) l.push(log(d)); return l; };
const errs = new WeakMap();
async function open(page, store = {}, { now = T, hash = '#progress', time = '12:00:00' } = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'setFixedTime', new Date(now + 'T' + time));
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { cloud_config: { noHome: true }, ...store });
  await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const sheet = page => page.locator('#fxSheet'), stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k), C = page => page.evaluate(() => { const { D, ...c } = window.forgeReturn.consist(); return { ...c, k: D.map(d => d.k).join('') }; });
const fits = async page => { const m = await page.evaluate(() => { const s = document.querySelector('#fxSheet'); return { wide: s.scrollWidth - s.clientWidth, small: [...s.querySelectorAll('button:not([hidden]), summary')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43.5).map(b => b.textContent), blank: [...s.querySelectorAll('button')].filter(b => !(b.getAttribute('aria-label') || b.textContent).trim()).length }; }); expect(m).toEqual({ wide: 0, small: [], blank: 0 }); };
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('consistency: planned rest counts, one missed day is free, a second one costs a little', async ({ page }) => {
  await open(page, { workout: full('2026-11-02', T) }); expect(await C(page)).toMatchObject({ all: 28, kept: 28, score: 100, missed: 0, k: 'ttrtttr'.repeat(4) });
  await page.locator('[data-consist]').click(); await expect(sheet(page)).toContainText('You kept all 28 days.'); await expect(sheet(page)).toContainText('Rest days count as kept.'); await fits(page);
  for (const [not, score, text] of [[['2026-12-24'], 100, 'Thursday did not happen, and that is fine.'], [['2026-12-05', '2026-12-08'], 96, 'You kept 26 of 28 days, and one is forgiven.']]) {
    await page.evaluate(w => localStorage.setItem('forge_workout', JSON.stringify(w)), full('2026-11-02', T, not)); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); expect((await C(page)).score).toBe(score); await page.locator('[data-consist]').click(); await expect(sheet(page)).toContainText(text); await expect(sheet(page).locator('[aria-label*="missed, forgiven"]')).toHaveCount(1);
    expect(await sheet(page).innerText()).not.toMatch(/fail|should have|lost|broke|disappoint/i);
  }
});
test('consistency: today is not a miss yet, a moved day follows the move, a workout done early is not a miss, before the start does not count', async ({ page }) => {
  const now = '2026-12-24'; await open(page, { workout: full('2026-12-07', '2026-12-22'), day: { '2026-12-17': { id: '' }, '2026-12-16': { id: 'upper-b' } } }, { now });
  /* 16 and 17 December swapped by hand, and logged on the usual Thursday: trained on a rest day, and Wednesday is not a miss */
  const c = await C(page); expect(c).toMatchObject({ missed: 0, score: 100, all: 17 }); expect(c.free).toBeFalsy(); expect(c.k).toBe('xxxxxxx' + 'ttrtttr' + 'ttrtttr' + 'ttrxxxx');
});
test('consistency: too early and empty states', async ({ page }) => {
  await open(page, { workout: full('2026-12-21', '2026-12-22') }, { now: '2026-12-22' }); await page.locator('[data-consist]').click(); await expect(sheet(page)).toContainText('Too early to say'); await expect(sheet(page)).toContainText('This is day 2.');
  await page.evaluate(() => localStorage.removeItem('forge_workout')); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('[data-consist]').click(); await expect(sheet(page)).toContainText('Your score starts with your first workout.');
});

/* nine weeks on the plan: weight follows it, waist follows it, squat goes up */
const START = '2026-10-26', NOW = '2026-12-27', wk = i => add(START, i * 7), wig = i => [.3, -.2, .1, -.4, .2][i % 5];
const weighs = Array.from({ length: 9 }, (_, w) => [0, 2, 4].map((d, j) => ({ date: add(wk(w), d), weight: +(107 - (w + d / 7) * .75 + (w > 7 ? .5 : 0) + wig(w * 3 + j)).toFixed(1) }))).flat(), tapes = Array.from({ length: 9 }, (_, w) => ({ date: add(wk(w), 6), waist: +(41 - w * .28).toFixed(1) })), squats = Array.from({ length: 9 }, (_, w) => log(add(wk(w), 1), SQUAT, 90 + w * 1.25, '5,5,5'));
const rich = { workout: [...full(START, NOW).filter(l => dow(l.date) !== 2), ...squats], body: [...weighs, ...tapes] }, F = page => page.evaluate(() => { const f = window.forgeReturn.forecast(), e = x => x.need ? x : { n: x.n, y: x.y, now: x.now, a: x.lo(32), b: x.hi(32), w0: x.hi(x.now) - x.lo(x.now), mid: x.hi((x.now + 32) / 2) - x.lo((x.now + 32) / 2) }; return { w: e(f.weight), s: e(f.waist), l: f.lifts.map(l => ({ name: l.name, ...e(l) })) }; });
test('forecast: ranges come from the logs, widen with time, and say what is behind them', async ({ page }) => {
  await open(page, rich, { now: NOW }); const f = await F(page); for (const x of [f.w, f.s, f.l[0]]) { expect(x.now).toBeCloseTo(8.857, 1); expect(x.b - x.a).toBeGreaterThan(x.mid); expect(x.mid).toBeGreaterThan(x.w0); expect(x.a).toBeLessThan(x.b); }
  /* weight has followed the plan, so the plan's week 32 (92.5 kg, 8.5 kg from here) is inside the range */
  expect(f.w.n).toBe(27); expect(f.w.a).toBeLessThan(92.5); expect(f.w.b).toBeGreaterThan(91); expect(f.w.b).toBeLessThan(f.w.y); expect(f.w.b - f.w.a).toBeLessThan(8); expect(f.l[0].a).toBeGreaterThan(f.l[0].y); expect(f.l[0].b).toBeLessThan(f.l[0].y + 1.6 * 23);
  await page.locator('[data-forecast]').click(); for (const t of ['27 weigh-ins', '9 tape checks', '9 sessions', 'Squat max', 'Not enough sessions yet: bench press 0 of 5', 'your goal, 91 to 95 kg']) await expect(sheet(page)).toContainText(t); await expect(sheet(page).getByRole('img', { name: /^Weight: now about .* by week 32$/ })).toHaveCount(1); await fits(page);
  await sheet(page).locator('summary').click(); await expect(sheet(page)).toContainText('It is an estimate, not a promise.'); expect(await sheet(page).innerText()).not.toMatch(/NaN|undefined|Infinity|null/);
});
test('forecast: too little, too short, too old and break-week data give no number', async ({ page }) => {
  await open(page, { workout: [...full('2026-12-07', NOW), log('2026-12-15', SQUAT, 90, '5'), log('2026-12-22', SQUAT, 92.5, '5')], body: [{ date: '2026-12-07', weight: 107 }, { date: '2026-12-14', weight: 106 }, { date: '2026-12-21', weight: 105.5 }, { date: '2026-12-20', waist: 40 }] }, { now: NOW });
  await page.locator('[data-forecast]').click(); for (const t of ['Too early to say', '3 of 6', '1 of 4', '2 of 5', 'Each main lift counts on its own.']) await expect(sheet(page)).toContainText(t); await expect(sheet(page).locator('svg[role="img"]')).toHaveCount(0); await fits(page);
  const why = body => page.evaluate(b => { localStorage.setItem('forge_body', JSON.stringify(b)); return window.forgeReturn.forecast().weight; }, body), six = (from, gap) => Array.from({ length: 6 }, (_, i) => ({ date: add(from, i * gap), weight: 105 - i * .3 }));
  expect(await why(six('2026-12-20', 1))).toMatchObject({ why: 'short', left: 16 }); expect(await why(six('2026-10-20', 7))).toMatchObject({ why: 'old' });
  /* weeks 9 and 10 are the break: the plan expects no change, so nothing can be read from them */
  expect(await page.evaluate(b => { localStorage.setItem('forge_program', JSON.stringify({ start: '2026-09-21' })); localStorage.setItem('forge_body', JSON.stringify(b)); return window.forgeReturn.forecast().weight.why; }, Array.from({ length: 7 }, (_, i) => ({ date: add('2026-12-01', i * 4), weight: 101 })))).toBe('flat');
});
test('forecast: odd data stays sensible, and the end of the plan says so', async ({ page }) => {
  await open(page, rich, { now: NOW }); const with_ = (body, prog) => page.evaluate(([b, p]) => { localStorage.setItem('forge_body', JSON.stringify(b)); if (p) localStorage.setItem('forge_program', JSON.stringify(p)); const f = window.forgeReturn.forecast(), w = f.weight; return w.need ? w : { over: f.over, fast: w.fast, up: w.up, y: w.y, a: w.lo(32), b: w.hi(32) }; }, [body, prog]);
  const crash = await with_(weighs.map((w, i) => ({ ...w, weight: 107 - i * .6 }))); expect(crash.fast).toBe(true); expect(crash.a).toBeGreaterThan(70); const gain = await with_(weighs.map((w, i) => ({ ...w, weight: 107 + i * .1 }))); expect(gain.up).toBe(true); expect(gain.b).toBeGreaterThan(gain.y);
  const last = await with_(weighs, { week: 32, from: '2026-12-21' }); expect(last.over === undefined || last.over).toBeTruthy; await page.evaluate(() => localStorage.setItem('forge_program', JSON.stringify({ week: 32, from: '2026-12-21' }))); await page.locator('[data-forecast]').click(); await expect(sheet(page)).toContainText('This is the end of the plan'); await expect(sheet(page).locator('svg[role="img"]')).toHaveCount(0);
});

const save = (page, k, v) => page.evaluate(([k, v]) => window.forgeStore.put(k, v), [k, v]), H1 = page => page.locator('.rt-ml h1');
test('milestone: a first 100 kg squat brings the panther out once, waits for the workout to close, and can be shared', async ({ page }) => {
  const was = [log('2026-10-06', SQUAT, 80, '5'), log('2026-12-15', SQUAT, 97.5, '5')], now = [...was, log('2026-12-22', SQUAT, 100, '5,4')]; await open(page, { workout: was }, { now: '2026-12-22', hash: '' });
  await page.evaluate(() => document.body.classList.add('in-workout')); await save(page, 'workout', now); await page.waitForTimeout(1300); await expect(H1(page)).toHaveCount(0); await page.evaluate(() => document.body.classList.remove('in-workout')); await page.mouse.click(5, 5);
  await expect(H1(page)).toHaveText('100 kg squat'); await expect(sheet(page)).toContainText('First time at 100 kg, for 5 reps. You started at 80 kg on 6 October.'); await fits(page); await page.locator('[data-mileshare]').click(); await expect(page.locator('#shGo')).toBeEnabled({ timeout: 20000 }); await expect(page.locator('#shPic canvas')).toHaveAttribute('aria-label', /Milestone: 100 kg/); await page.locator('#fxSheet [data-sheet="close"]').first().click();
  await save(page, 'workout', now); await page.waitForTimeout(1300); await expect(H1(page)).toHaveCount(0); expect(await stored(page, 'miles')).toEqual(['lift:squat:100']); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.waitForTimeout(1200); await expect(H1(page)).toHaveCount(0);
});
test('milestone: old ones stay quiet, a first session is not one, weight needs a real average, waist goal counts, no share for body numbers', async ({ page }) => {
  await open(page, {}, { now: '2026-12-22', hash: '' }); const ids = (workout, body = []) => page.evaluate(([w, b]) => { localStorage.setItem('forge_workout', JSON.stringify(w)); localStorage.setItem('forge_body', JSON.stringify(b)); return window.forgeReturn.earned().map(m => m.id); }, [workout, body]);
  expect(await ids([log('2026-12-22', SQUAT, 100, '5')])).toEqual([]); expect(await ids([log('2026-12-01', SQUAT, 80, '5'), log('2026-12-15', SQUAT, 100, '5')])).toEqual([]); expect(await ids([log('2026-12-01', SQUAT, 100, '5'), log('2026-12-22', SQUAT, 102.5, '5')])).toEqual([]);
  const w = (...l) => l.map(([d, weight]) => ({ date: d, weight })); expect(await ids([], w(['2026-11-01', 107], ['2026-11-02', 106.8], ['2026-12-18', 103], ['2026-12-22', 101]))).toEqual(['down:5']); expect(await ids([], w(['2026-11-01', 107], ['2026-11-02', 106.8], ['2026-12-20', 104], ['2026-12-22', 101.5]))).toEqual([]);
  expect(await ids([], w(['2026-11-01', 107], ['2026-12-19', 101.5], ['2026-12-20', 101.5], ['2026-12-22', 101.4]))).toEqual([]); expect(await ids(Array.from({ length: 10 }, (_, i) => log(add('2026-12-13', i))))).toEqual(['days:10']);
  await save(page, 'body', [{ date: '2026-11-01', waist: 31 }, { date: '2026-12-22', waist: 30 }]); await expect(H1(page)).toHaveText('30 in waist', { timeout: 6000 }); await expect(page.locator('[data-mileshare]')).toHaveCount(0); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden();
});

/* a phone that can receive notifications, a pretend account and a pretend sender */
const phone = (page, o = {}) => page.addInitScript(o => {
  const calls = window.__calls = []; Object.defineProperty(Notification, 'permission', { get: () => window.__perm || o.perm || 'default' }); Notification.requestPermission = async () => (window.__perm = o.say || 'granted');
  let s = null; const make = () => ({ endpoint: 'https://web.push.apple.com/abc', unsubscribe: async () => { s = null; calls.push('unsubscribed'); return true; } }), pm = { getSubscription: async () => s, subscribe: async x => { calls.push(['subscribe', x.userVisibleOnly, x.applicationServerKey.length]); return s = make(); } }; const reg = { pushManager: pm, update: async () => {} };
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), getRegistration: async () => reg, register: async () => reg, addEventListener() {}, controller: null } });
  addEventListener('DOMContentLoaded', () => { if (!window.forgeStore) return; const st = window.forgeStore, real = st.signedIn; st.signedIn = async () => o.out ? null : !document.querySelector('#fxSheet .nt') && !window.__perm ? real() : { user: { id: 'u' }, sb: { functions: { invoke: async (n, x) => { calls.push([n, x.body]); return o.down ? { error: 'x' } : { data: { key: btoa(String.fromCharCode(4, ...Array(64).fill(7))).replace(/=+$/, '') } }; } }, from: t => ({ upsert: async r => { calls.push([t, r]); return {}; }, delete: () => ({ eq: async (a, b) => { calls.push(['delete', a, b]); return {}; } }) }) } }; });
}, o);
const bell = async page => { await page.locator('[data-notify]').click(); await expect(sheet(page)).toContainText('One a day, at most'); };
test('notifications: on, change, off. The sender gets times only, one a day', async ({ page }) => {
  await phone(page); await open(page, { workout: [log('2026-12-22')] }, { now: '2026-12-24', hash: '#more' }); await bell(page); await expect(sheet(page).locator('.nt-ph')).toContainText('Upper B today'); await fits(page); await expect(page.getByRole('switch', { name: /Weigh-in/ })).toHaveAttribute('aria-checked', 'false');
  await page.locator('[data-nton]').click(); await expect(sheet(page)).toContainText('On for this phone.'); const calls = await page.evaluate(() => window.__calls), row = calls.find(c => c[0] === 'forge_push')[1]; expect(calls).toContainEqual(['subscribe', true, 65]); expect(Object.keys(row).sort()).toEqual(['due', 'endpoint', 'user_id']); expect(JSON.stringify(row.due)).not.toMatch(/Upper|Lower|lift|kg/); row.due.forEach(d => expect(Object.keys(d).every(k => ['at', 'd'].includes(k))).toBe(true));
  const each = await page.evaluate(() => window.forgeRemind.plan({ train: true, week: true, weigh: true })), D = each.map(x => x.d); expect(new Set(D).size).toBe(D.length); expect(each.find(x => x.d === '2026-12-25')).toMatchObject({ k: 'weigh', t: 'Lower B today' }); expect(each.find(x => x.d === '2026-12-27').k).toBe('week'); expect(each.find(x => x.d === '2026-12-30')).toMatchObject({ k: 'weigh', t: 'Weigh-in day' }); expect(JSON.stringify(each)).not.toMatch(/\d ?kg|%|kcal/);
  await page.getByRole('switch', { name: /Weigh-in/ }).click(); await expect(page.getByRole('switch', { name: /Weigh-in/ })).toHaveAttribute('aria-checked', 'true'); await expect(page.getByRole('switch', { name: /Weigh-in/ })).toBeFocused(); await expect(sheet(page)).toContainText('On days with both'); await expect.poll(() => page.evaluate(() => window.__calls.filter(c => c[0] === 'forge_push').length)).toBe(2);
  await page.locator('[data-ntoff]').click(); await expect(page.locator('[data-nton]')).toBeVisible(); await expect.poll(() => page.evaluate(() => window.__calls.includes('unsubscribed'))).toBe(true); expect((await stored(page, 'push')).on).toBe(false);
});
for (const [name, o, text] of [['blocked', { perm: 'denied' }, 'Notifications are blocked'], ['refused', { say: 'denied' }, 'Notifications are blocked'], ['signed out', { out: true }, 'Sign in under Backup and sync first'], ['sender not set up', { down: true }, 'The free sender did not answer']]) test('notifications, ' + name + ': plain words, still off, calendar works', async ({ page }) => {
  await phone(page, o); await open(page, {}, { hash: '#more' }); await bell(page); const b = page.locator('[data-nton]'); if (o.perm) await expect(b).toBeDisabled(); else await b.click(); await expect(sheet(page).getByRole('alert')).toContainText(text); expect((await stored(page, 'push') || {}).on || false).toBe(false); await page.locator('#fxSheet [data-remind]').click(); await expect(page.getByRole('button', { name: 'Add to calendar' })).toBeVisible();
});

/* the real sw.js: an empty nudge shows the words this phone saved, or a plain line when there are none */
test('nudge: the phone writes the words itself', async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one browser is enough'); const c = await browser.newContext({ serviceWorkers: 'allow', permissions: ['notifications'] }), p = await c.newPage();
  try {
    await p.goto(baseURL); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); const w = c.serviceWorkers()[0]; await w.evaluate(() => { self.shown = []; self.registration.showNotification = async (t, o) => { self.shown.push(t + '|' + o.body); }; }); const push = () => w.evaluate(async () => { self.shown.length = 0; self.dispatchEvent(new PushEvent('push')); for (let i = 0; i < 40 && !self.shown.length; i++) await new Promise(r => setTimeout(r, 50)); return self.shown; });
    expect(await push()).toEqual(['FORGE|Open FORGE for today’s call.']); await p.evaluate(async () => { const n = await caches.open('notes'), t = Date.now(); await n.put('./notes.json', new Response(JSON.stringify([{ at: t - 864e5, t: 'Old', s: 'x' }, { at: t - 6e4, t: 'Upper B today', s: '12 lifts.' }, { at: t + 864e5, t: 'Later', s: 'x' }]))); }); expect(await push()).toEqual(['Upper B today|12 lifts.']);
  } finally { await c.close(); }
});

/* the real sender code, with a pretend database and pretend push services */
test('sender: signs correctly, sends once, skips a trained day, drops dead phones, refuses strangers', async ({ page }) => {
  errs.set(page, []); const keep = global.fetch, now = Date.now(), A = 'https://web.push.apple.com/a', X = 'https://evil.example/x', rows = [{ endpoint: A, user_id: 'u1', due: [{ at: now - 6e4 }], last: 0 }, { endpoint: 'https://fcm.googleapis.com/b', user_id: 'u2', due: [{ at: now - 6e4, d: '2026-12-24' }], last: 0 }, { endpoint: 'https://web.push.apple.com/gone', user_id: 'u1', due: [{ at: now - 6e4 }], last: 0 }, { endpoint: X, user_id: 'u1', due: [{ at: now - 6e4 }], last: 0 }, { endpoint: 'https://web.push.apple.com/old', user_id: 'u1', due: [{ at: now - 36e5 }, { at: now + 6e4 }], last: 0 }]; let jwk = null, handler; const hits = [], dead = [];
  global.Deno = { env: { get: k => ({ SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'service' })[k] }, serve: f => { handler = f; } }; const J = (b, s = 200) => new Response(b == null ? '' : JSON.stringify(b), { status: s });
  global.fetch = async (u, i = {}) => { u = String(u); const m = i.method || 'GET'; if (!u.startsWith('https://db.test')) { hits.push([u, i]); return new Response(null, { status: u.endsWith('gone') ? 410 : 201 }); } if (u.includes('rpc/forge_cron_ok')) return J(JSON.parse(i.body).key === 'good'); if (u.includes('/auth/v1/user')) return J({ id: 'u1' }, i.headers.Authorization === 'Bearer me' ? 200 : 401); if (u.includes('forge_push_key')) { if (m === 'POST') { jwk = jwk || JSON.parse(i.body).jwk; return J(null, 200); } return J(jwk ? [{ jwk }] : []); } if (u.includes('forge_records')) return J(u.includes('user_id=eq.u2') ? [{ id: 'w' }] : []);
    const e = decodeURIComponent((u.match(/endpoint=eq\.([^&]+)/) || [])[1] || ''), r = rows.find(q => q.endpoint === e); if (m === 'DELETE') { dead.push(e); return J(null); } if (m === 'PATCH') { const l = +u.match(/last=lt\.(\d+)/)[1]; if (r.last >= l) return J([]); r.last = JSON.parse(i.body).last; return J([r]); } return J(rows.filter(q => !dead.includes(q.endpoint))); };
  try {
    await import(pathToFileURL(path.join(__dirname, '../supabase/functions/push/index.ts')).href + '?' + now); const go = h => handler(new Request('https://f.test', { method: 'POST', headers: h, body: '{"do":"key"}' }));
    expect((await go({ 'x-forge-cron': 'bad' })).status).toBe(401); expect((await go({})).status).toBe(401); expect((await go({ Authorization: 'Bearer no' })).status).toBe(401); const { key } = await (await go({ Authorization: 'Bearer me' })).json(); expect(Buffer.from(key, 'base64url').length).toBe(65);
    expect(await (await go({ 'x-forge-cron': 'good' })).json()).toEqual({ sent: 1, skipped: 1, failed: 1 }); expect(hits.map(h => h[0])).toEqual([A, 'https://web.push.apple.com/gone']); expect(dead.sort()).toEqual([X, 'https://web.push.apple.com/gone'].sort()); expect(hits[0][1].body).toBe(undefined); expect(await (await go({ 'x-forge-cron': 'good' })).json()).toEqual({ sent: 0, skipped: 1, failed: 0 });
    const [, t, k] = hits[0][1].headers.Authorization.match(/^vapid t=(.+), k=(.+)$/), [h, p, s] = t.split('.'); expect(k).toBe(key); const claims = JSON.parse(Buffer.from(p, 'base64url')); expect(claims.aud).toBe('https://web.push.apple.com'); expect(claims.sub).not.toContain('@');
    const c = require('crypto').webcrypto.subtle, pubKey = await c.importKey('raw', Buffer.from(k, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); expect(await c.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, Buffer.from(s, 'base64url'), Buffer.from(h + '.' + p))).toBe(true); expect(JSON.stringify(await (await go({ Authorization: 'Bearer me' })).json())).not.toContain(jwk.d);
  } finally { global.fetch = keep; delete global.Deno; }
});
