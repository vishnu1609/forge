/* Changes the coach proposes, and the Sunday review. Made-up data and pretend AI answers: nothing leaves this computer.
   A pretend Thursday 24 December 2026 (Upper B) unless a test says otherwise. */
const { test, expect } = require('@playwright/test'); const { fake } = require('./time');
const T = '2026-12-24', PEC = 'Pec Deck Fly', CABLE = 'Cable Fly (mid-height)', BENCH = 'Barbell Flat Bench Press', SQUAT = 'Barbell Back Squat (high bar)';
const old = { date: '2026-12-15', session: 'Lower A (Heavy)', exercise: SQUAT, weight: 100, sets: 4, reps: '6,6,6,6', id: 1 };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, sse = l => l.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join(''), G = { cloud_config: { noHome: true, aiKey: 'AIzaTest_0123456789-abcdef' } };
const errs = new WeakMap(), sent = new WeakMap();
async function open(page, store = {}, { now = T, hash = '', time = '07:12:00' } = {}) {
  const e = []; errs.set(page, e); page.on('pageerror', x => e.push(x.message)); await fake(page, 'setFixedTime', new Date(now + 'T' + time));
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { workout: [old], ...G, ...store });
  await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
}
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const act = o => '\n' + JSON.stringify(o);
/* the pretend Gemini gives these answers one after the other */
async function says(page, ...answers) { const l = []; sent.set(page, l); await page.route('https://generativelanguage.googleapis.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); l.push(r.request().postDataJSON()); const t = answers.length > 1 ? answers.shift() : answers[0]; return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([{ candidates: [{ content: { parts: [{ text: t }] }, finishReason: 'STOP' }] }]) }); }); }
async function ask(page, q = 'hi') { if (!await page.locator('#coQ').isVisible()) await page.locator('#fxDate ~ div [data-coach]').click(); await page.fill('#coQ', q); await page.locator('#coSend').click(); await expect(page.locator('#coSend')).toBeEnabled(); }
const card = page => page.locator('#fxSheet .ac').last(), yes = page => card(page).locator('[data-ac="yes"]'), undo = page => card(page).locator('[data-ac="undo"]'), keep = (page, ks) => page.evaluate(ks => JSON.stringify(ks.map(k => localStorage.getItem('forge_' + k))), ks);
const check = (page, q) => page.evaluate(q => window.forgeAct.propose(q), q);
test.afterEach(async ({ page }) => { expect(errs.get(page) || []).toEqual([]); });

test('swap a lift: nothing changes before Apply, then it holds every week, and Undo puts it back', async ({ page }) => {
  await says(page, 'Use the cable fly instead.' + act({ do: 'swap', from: PEC, to: CABLE })); await open(page); await ask(page, 'The pec deck is always taken');
  await expect(card(page)).toContainText('Upper A, every week until you change it back.'); await expect(card(page)).toContainText('First time here, so you pick the starting weight.'); await expect(page.locator('.co-m').last()).toHaveText('Use the cable fly instead.'); expect(await stored(page, 'program')).toBeNull();
  await yes(page).click(); await expect(card(page)).toContainText('Applied'); await expect(undo(page)).toBeFocused(); const names = () => page.evaluate(() => window.forgeUI.act.sess('upper-a').L.map(x => x.e.name)); expect(await names()).toContain(CABLE); expect(await names()).not.toContain(PEC);
  expect(await page.evaluate(() => window.forgeUI.coachProgram())).toContain(CABLE); await undo(page).click(); await expect(card(page)).toContainText('Undone'); expect(await names()).toContain(PEC); expect(await names()).not.toContain(CABLE); await expect(page.locator('#coLog [data-ac]')).toHaveCount(0);
});
test('a swapped lift shows on Train, is used in the workout, and can be put back there', async ({ page }) => {
  await open(page, { program: { swap: { [PEC.toLowerCase()]: { as: CABLE, at: '2026-12-20' }, [BENCH.toLowerCase()]: { as: 'Leg Extension', at: '2026-12-20' }, nonsense: { as: 5 } } } }, { now: '2026-12-21', hash: '#train' });
  await expect(page.locator('#fxLifts')).toContainText(CABLE); await expect(page.locator('#fxLifts')).toContainText(BENCH); await page.locator('#fxTrainHero [data-start]').click(); const n = (await stored(page, 'active')).ex.map(x => x.name); expect(n).toContain(CABLE); expect(n).not.toContain(PEC); expect(n).not.toContain('Leg Extension');
  await page.evaluate(() => localStorage.removeItem('forge_active')); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('[data-swapback]').click(); await expect(page.locator('#fxLifts')).toContainText(PEC); await expect(page.locator('[data-swapback]')).toHaveCount(0);
});
test('the same lift on two days is swapped on both', async ({ page }) => {
  await open(page); const r = await check(page, { do: 'swap', from: 'seated leg curl' }); expect(r.sub).toContain('Lower A and Lower B'); expect(r.put.as).toBeTruthy();
});
test('swaps that are not allowed are blocked, with the closest match offered', async ({ page }) => {
  await open(page, { program: { pain: { [SQUAT.toLowerCase()]: { as: 'Leg Extension', part: 'k', at: T } } } });
  const bad = await check(page, { do: 'swap', from: PEC, to: SQUAT }); expect(bad.no).toBe(true); expect(bad.near.put.as).toBeTruthy(); for (const to of ['Made Up Machine', '<img src=x>', {}, 12]) expect((await check(page, { do: 'swap', from: PEC, to })).no).toBe(true);
  expect((await check(page, { do: 'swap', from: 'Moon Walk', to: PEC })).no).toBe(true); expect((await check(page, { do: 'swap', from: SQUAT, to: 'DB Goblet Squat' })).why).toContain('something hurt'); expect((await check(page, { do: 'swap', from: 'Machine Hip Adduction' })).why).toContain('no close match');
  const knee = await check(page, { do: 'swap', from: 'Leg Press (narrow stance, quad focus)', to: 'DB Goblet Squat' }); expect(knee.no).toBe(true); expect(knee.why).toContain('loads the part that hurts');
});

test('move a day: the week is shown, applied, survives a reload and can be undone from there', async ({ page }) => {
  await says(page, 'Keep all four lifting days.' + act({ do: 'move', off: 'thursday' })); await open(page); await ask(page, 'I can’t train on Thursday'); const rows = () => card(page).locator('tr').allInnerTexts();
  expect((await rows()).slice(1).map(t => t.split(/\s*\t\s*/)[0])).toContain('Thursday'); await expect(card(page)).toContainText('This week only. Boxing is left out.'); expect(await rows()).toHaveLength(4); await yes(page).click(); await expect(card(page)).toContainText('Applied'); const d = await stored(page, 'day'); expect(d[T].id).toBe('');
  const kinds = await page.evaluate(() => ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map(d => window.forgeUI.act.idOn(d))); expect(kinds[0]).toBeNull(); expect(kinds).toContain('upper-b'); expect(kinds).toContain('lower-b');
  await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('#fxDate ~ div [data-coach]').click(); await expect(page.locator('.ac-re')).toContainText('Move a day'); await page.locator('[data-ac="undolog"]').click(); await expect(page.locator('.ac-re')).toHaveCount(0);
  expect(await page.evaluate(() => window.forgeUI.act.idOn('2026-12-24'))).toBe('upper-b');
});
test('every way to move a day keeps the rules: once each, never two alike in a row, nothing on a finished or blocked day', async ({ page }) => {
  const done = d => ({ ...old, date: d, session: d.endsWith('21') ? 'Upper A (Push)' : 'Lower A (Heavy)', id: d }); await open(page, { workout: [done('2026-12-21'), done('2026-12-22')] });
  const bad = await page.evaluate(() => { const A = window.forgeAct, X = window.forgeUI.act, out = [], N = { 'Upper A': 'upper-a', 'Lower A': 'lower-a', 'Upper B': 'upper-b', 'Lower B': 'lower-b', Boxing: 'boxing', Rest: '' }, days = []; for (let i = -3; i < 16; i++) days.push(X.dayAt('2026-12-24', i));
    const Q = days.flatMap(d => [{ do: 'move', off: d }, ...Object.keys(N).filter(n => N[n]).map(session => ({ do: 'move', session, to: d }))]); let good = 0;
    Q.forEach(q => { const c = A.propose(q), say = t => out.push(JSON.stringify(q) + ' ' + t), at = q.off || q.to; if (c.no) return; good++; if (at < '2026-12-24' || at > '2027-01-03') say('out of range'); if (q.off && c.put[q.off] !== '') say('still busy'); if (q.to && c.put[q.to] !== N[q.session]) say('not there'); if (Object.keys(c.put).some(d => d < '2026-12-24')) say('past');
      const m = X.monday(at), W = [0, 1, 2, 3, 4, 5, 6].map(i => X.dayAt(m, i)).map(d => X.doneOn(d) || (d in c.put ? c.put[d] : X.idOn(d)) || ''), ids = W.filter(Boolean); if (new Set(ids).size !== ids.length) say('twice ' + W); W.forEach((x, i) => { if (i && x && x !== 'boxing' && W[i - 1] && x.split('-')[0] === W[i - 1].split('-')[0]) say('two alike ' + W); }); });
    return [good > 8, out]; }); expect(bad).toEqual([true, []]);
});
test('a workout already open keeps today where it is', async ({ page }) => {
  await open(page, { active: { id: 'upper-b', date: T, start: 1, idx: 0, rest: null, ex: [{ name: 'Seated Cable Row', sets: [{ w: 50, r: 8, done: true }] }], cut: 1 } }); expect((await check(page, { do: 'move', off: 'today' })).why).toContain('open'); expect((await check(page, { do: 'short', minutes: 35 })).why).toContain('open');
});

test('shorten today: before and after agree with the workout that starts', async ({ page }) => {
  await says(page, 'Keep the heavy lifts.' + act({ do: 'short', minutes: 40 })); await open(page, {}, { now: '2026-12-22' }); await ask(page); await expect(card(page)).toContainText('You keep'); await expect(card(page)).toContainText('Left out today'); const t = await card(page).locator('.ac-ba > div').nth(1).innerText(), [, L, S] = t.match(/(\d+) lifts?, (\d+) sets/); expect(+t.match(/(\d+) min/)[1]).toBeLessThanOrEqual(40);
  await yes(page).click(); await page.locator('[data-sheet="close"]').click(); await page.locator('#hero [data-dc="skip"]').click(); await page.locator('#hero [data-start]').click(); const a = await stored(page, 'active'); expect(a.ex).toHaveLength(+L); expect(a.ex.reduce((s, x) => s + x.sets.length, 0)).toBe(+S);
});
test('times that make no sense are blocked', async ({ page }) => {
  await open(page, {}, { now: '2026-12-22' }); const five = await check(page, { do: 'short', minutes: 5 }); expect(five.no).toBe(true); expect(five.near.put.time).toBe(15); for (const minutes of [0, -20, 'abc', null, 999]) expect((await check(page, { do: 'short', minutes })).no).toBe(true);
});
test('on a rest day there is nothing to shorten', async ({ page }) => { await open(page, {}, { now: '2026-12-23' }); expect((await check(page, { do: 'short', minutes: 30 })).why).toContain('no lifting session'); });

const eggs = [{ name: 'Boiled eggs', amount: '2 eggs, 100 g', kcal: 155, protein: 13, carbs: 1, fat: 11 }, { name: 'Buttermilk', amount: '1 glass, 250 ml', kcal: 40, protein: 2, carbs: 4, fat: 1 }];
test('log food: totals are worked out here, added once, and undone exactly', async ({ page }) => {
  await says(page, 'Check the amounts first.' + act({ do: 'food', items: eggs })); await open(page, { fuel: { [T]: { meals: [0], water: 2, extra: [{ id: 'x', n: 'Chai', q: '', kcal: 90, p: 2, c: 12, f: 3 }] } } }); const was = await keep(page, ['fuel']), kcal = i => card(page).locator('.ac-ba b').nth(i).innerText().then(t => +t.replace(/\D/g, '')); await ask(page);
  expect(await kcal(1) - await kcal(0)).toBe(195); await expect(card(page)).toContainText('These are estimates.'); await yes(page).dblclick(); await expect(card(page)).toContainText('Added'); expect((await stored(page, 'fuel'))[T].extra).toHaveLength(3); await undo(page).click(); expect(await keep(page, ['fuel'])).toBe(was);
});
test('log food: Edit opens the numbers first, and the card follows what was saved', async ({ page }) => {
  await says(page, 'ok' + act({ do: 'food', items: eggs })); await open(page); await ask(page); await card(page).locator('[data-ac="no"]').click(); await page.locator('[data-fd="0"] [name="kcal"]').fill('300'); await page.locator('[data-form="foodsave"] .fx-go').click(); await expect(page.locator('#fxSheet')).toBeHidden(); expect((await stored(page, 'fuel'))[T].extra.map(x => x.kcal)).toEqual([300, 40]);
  await page.locator('#fxDate ~ div [data-coach]').click(); await expect(card(page)).toContainText('300 kcal'); await undo(page).click(); expect((await stored(page, 'fuel'))[T].extra).toHaveLength(0);
});
test('food with impossible numbers is blocked or corrected', async ({ page }) => {
  await open(page); for (const items of [null, 'x', [], [{ name: '' }], [{ name: 'Water', kcal: 0 }], [{ name: 'Feast', kcal: 9000 }], Array(13).fill(eggs[0]), Array(5).fill({ name: 'Biryani', kcal: 1000 })]) expect((await check(page, { do: 'food', items })).no).toBe(true);
  expect((await check(page, { do: 'food', items: [{ name: 'Rice', kcal: 10, protein: 5, carbs: 80, fat: 1 }] })).foods[0].kcal).toBe(349);
});

test('1,200 kcal is blocked, one allowed step is offered, applied and undone', async ({ page }) => {
  await says(page, 'I will cut you to 1,200.' + act({ do: 'target', kcal: 1200 })); await open(page, { program: { eat: [] } }); const cal = () => page.evaluate(() => window.forgeTune.target(0).cal), base = await cal(); await ask(page, 'Cut me to 1,200 calories');
  await expect(page.locator('.ac-no')).toContainText('FORGE blocked this change'); await expect(page.locator('#coLog')).not.toContainText('I will cut you'); await expect(page.locator('#coLog')).toContainText('The biggest step allowed is this one:'); expect(await cal()).toBe(base); await yes(page).click(); expect(await cal()).toBe(base - 150);
  expect((await check(page, { do: 'target', kcal: base - 300 })).why).toBeTruthy(); expect((await check(page, { do: 'target', kcal: base - 300 })).near).toBeNull(); expect((await check(page, { do: 'target', kcal: base })).b[0]).toContain(base.toLocaleString('en-US')); await undo(page).click(); expect(await cal()).toBe(base);
});
test('the calorie target never leaves its limits, whatever is asked, on any day', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => { const A = window.forgeAct, base = window.forgeTune.target(0).cal, seen = []; for (const k of [1200, 0, -5, 'x', 1e9, base - 1, base + 1, base - 5000, base + 5000, base - 150, base + 150, null]) for (let i = 0; i < 3; i++) { const c = A.propose({ do: 'target', kcal: k }), y = c.no ? c.near : c; if (y) window.forgeTune.put(y.put.d); seen.push(window.forgeTune.target(0).cal - base); } return seen; });
  expect(r.every(d => Math.abs(d) <= 300 && d % 150 === 0)).toBe(true);
});
test('an undone calorie step is not brought back by an older copy from another phone', async ({ page }) => {
  await open(page); const r = await page.evaluate(() => { const Q = window.forgeTune, [was, now] = Q.put(-150), before = Q.target(0).cal; Q.undo(now, was); const after = Q.target(0).cal, p = JSON.parse(localStorage.getItem('forge_program')); return [before, after, p.eat]; }); expect(r[1] - r[0]).toBe(150); expect(r[2]).toHaveLength(1); expect(r[2][0].off).toBe(1);
});

test('answers that ask for something else, or are broken, change nothing', async ({ page }) => {
  const names = ['program', 'day', 'fuel', 'workout', 'body', 'health', 'taken']; await says(page, 'a' + act({ do: 'delete', what: 'everything' }), 'b' + act({ do: 'reset', lift: BENCH }), 'c\n{"do":"swap","from":', 'd' + act({ do: '__proto__' }), 'e' + act({ do: 'constructor' })); await open(page); const was = await keep(page, names);
  for (let i = 0; i < 5; i++) { await ask(page); await expect(page.locator('.ac-no')).toHaveCount(i + 1); } expect(await keep(page, names)).toBe(was); await expect(page.locator('#coLog')).not.toContainText('{'); await expect(page.locator('[data-ac="yes"]')).toHaveCount(0);
});
test('names from the AI are shown as text, never run', async ({ page }) => {
  await says(page, 'x' + act({ do: 'food', items: [{ name: '<img src=x onerror=alert(1)>', amount: '"><b>', kcal: 100 }] })); await open(page); await ask(page); await expect(card(page)).toContainText('<img src=x'); await expect(card(page).locator('img')).toHaveCount(0);
});
test('the request is never shown, not even while the answer is arriving', async ({ page }) => {
  await open(page); expect(await page.evaluate(() => { const t = 'Take the cable fly.\n{"do":"swap","from":"Pec Deck Fly"}', out = new Set(); for (let i = 20; i <= t.length; i++) out.add(window.forgeAct.words(t.slice(0, i))); return [...out]; })).toEqual(['Take the cable fly.']);
});
test('No thanks leaves everything alone and the coach hears it', async ({ page }) => {
  await says(page, 'ok' + act({ do: 'swap', from: PEC, to: CABLE }), 'Fine.'); await open(page); await ask(page); await card(page).locator('[data-ac="no"]').click(); await expect(card(page)).toContainText('Left as it was.'); expect(await stored(page, 'program')).toBeNull(); await ask(page, 'ok then'); expect(JSON.stringify(sent.get(page)[1])).toContain('he said no');
});
test('a card from before midnight is checked again before it is applied', async ({ page }) => {
  await says(page, 'ok' + act({ do: 'short', minutes: 35 })); await open(page, {}, { now: '2026-12-22', time: '23:50:00' }); await ask(page); await fake(page, 'setFixedTime', new Date('2026-12-23T00:05:00')); await yes(page).click(); await expect(card(page)).toContainText('no lifting session'); expect(await stored(page, 'day')).toBeNull();
});
test('Undo goes away once something newer has replaced the change', async ({ page }) => {
  await says(page, 'ok' + act({ do: 'move', off: 'friday' })); await open(page); await ask(page); await yes(page).click(); await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('forge_day')); for (const k in d) d[k].id = null; window.forgeStore.put('day', Object.fromEntries(Object.keys(d).map(k => [k, { mv: 5, id: 'boxing' }]))); });
  const was = await keep(page, ['day']); await undo(page).click(); expect(await keep(page, ['day'])).toBe(was); await expect(undo(page)).toHaveCount(0);
});
test('a record that comes back from the database in another order can still be undone', async ({ page }) => {
  await open(page); expect(await page.evaluate(([a, b]) => { const A = window.forgeAct, m = { q: { do: 'swap', from: a, to: b }, c: A.propose({ do: 'swap', from: a, to: b }) }; A.tap(m, () => {}); const p = JSON.parse(localStorage.getItem('forge_program')), k = Object.keys(p.swap)[0], { as, at } = p.swap[k]; p.swap[k] = { at, as }; localStorage.setItem('forge_program', JSON.stringify(p)); return A.undo(m.id); }, [PEC, CABLE])).toBe(true);
});

test('free AI never hears about pain, soreness, recovery or a shortened easy day', async ({ page }) => {
  await says(page, 'ok' + act({ do: 'short', minutes: 25 }), 'Fine.'); await open(page, { day: { '2026-12-22': { sore: 2, energy: 0, time: 0, at: 1 } }, whoop: { v: 2, rec: { day: '2026-12-22', v: 21 } }, program: { pain: { [SQUAT.toLowerCase()]: { as: 'Leg Extension', part: 'k', at: T } } } }, { now: '2026-12-22' });
  await ask(page); const min = await card(page).locator('.ac-ba b').first().innerText(); await yes(page).click(); await ask(page, 'and now?'); const all = sent.get(page).map(b => b.contents.map(c => c.parts[0].text).join('\n')).join('\n'); expect(all).toContain('Shorten today (25 minutes): applied'); expect(all).not.toContain(min); expect(all).not.toMatch(/sore|energy|recovery|21%|knee|hurt|pain/i);
  const rules = sent.get(page)[0].systemInstruction.parts[0].text; expect(rules).toContain('Allowed swaps'); expect(rules).not.toMatch(/Vishnu/); expect(rules).toContain('Never tell him to start, stop or change the dose of a medicine');
});
test('Groq and Claude can propose too', async ({ page }) => {
  const a = 'ok' + act({ do: 'swap', from: PEC, to: CABLE }); await page.route('https://api.groq.com/**', r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: cors }) : r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([{ choices: [{ delta: { content: a.slice(0, 9) } }] }, { choices: [{ delta: { content: a.slice(9) } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }]) }));
  await page.route('https://api.anthropic.com/**', r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: cors }) : r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([{ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: a } }, { type: 'message_delta', delta: { stop_reason: 'end_turn' } }]) }));
  await open(page, { cloud_config: { noHome: true, groqKey: 'gsk_Test0123456789abcdefgh' } }); await ask(page); await expect(yes(page)).toBeVisible(); await page.evaluate(() => localStorage.setItem('forge_cloud_config', JSON.stringify({ noHome: true, aiKey: 'sk-ant-test-0123456789abcdef' }))); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await ask(page); await expect(yes(page)).toBeVisible();
});
test('no connection: the coach says so, and no card appears', async ({ page }) => {
  await page.route('https://generativelanguage.googleapis.com/**', r => r.abort()); await open(page); await ask(page); await expect(page.locator('.co-m.bad')).toContainText('No connection'); await expect(page.locator('.ac')).toHaveCount(0);
});

/* ───────── Sunday review ───────── */
const SUN = '2026-12-27', L = (date, exercise, weight, reps, session = 'Upper A (Push)') => ({ date, session, exercise, weight, sets: 3, reps, id: date + exercise }), all = { meals: [0, 1, 2, 3, 4, 5, 6], water: 6 };
const week = { workout: [...['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'].map((d, i) => L(d, BENCH, 80, i ? '5,5,5' : '6,6,6')), L('2026-12-15', SQUAT, 100, '6,6,6', 'Lower A (Heavy)'), L('2026-12-22', SQUAT, 105, '5,5,5', 'Lower A (Heavy)'), L('2026-12-24', 'Seated Cable Row', 60, '10,10', 'Upper B (Pull)'), L('2026-12-25', 'Leg Extension', 40, '12,12', 'Lower B (Light)'), L('2026-12-26', 'Boxing', 0, '1', 'Boxing')], fuel: Object.fromEntries([21, 22, 23, 24, 25, 26].map(d => ['2026-12-' + d, all])) };
test('Sunday review: wins, stalls and one change, applied and undone, with the data behind each', async ({ page }) => {
  await open(page, week, { now: SUN }); await page.locator('#fxReportToday [data-review]').click(); const s = page.locator('.sr'); await expect(s).toContainText('21 to 27 December. 5 of 5 days trained.'); await expect(s).toContainText('100 kg × 6 to 105 kg × 5'); await expect(s).toContainText('6 of 6 days logged'); await expect(s).toContainText('80 kg on your last 5 sessions'); await expect(s).toContainText('4 weeks');
  await expect(card(page)).toContainText('One change for next week'); await expect(card(page)).toContainText('72.5 kg'); await yes(page).click(); await expect(card(page)).toContainText('Applied'); await expect(s).toContainText('80 kg on your last 5 sessions'); expect((await stored(page, 'program')).resets[BENCH.toLowerCase()].w).toBe(72.5);
  await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('#fxReportToday [data-review]').click(); await expect(card(page)).toContainText('Applied'); await undo(page).click(); await expect(card(page)).toContainText('Undone'); expect((await stored(page, 'program')).resets).toEqual({});
});
test('Sunday review: Skip is remembered, and Today says the same thing as the review', async ({ page }) => {
  await open(page, week, { now: SUN }); await expect(page.locator('#fxReportToday')).toContainText('Go lighter on flat bench press once'); await page.locator('#fxReportToday [data-review]').click(); await card(page).locator('[data-ac="no"]').click(); await expect(page.locator('.sr [data-ac]')).toHaveCount(0); await page.locator('[data-sheet="close"]').click(); await expect(page.locator('#fxReportToday')).not.toContainText('Go lighter'); expect(await stored(page, 'program')).toBeNull();
});
test('Sunday review: thin and empty weeks say so instead of guessing', async ({ page }) => {
  await open(page, { workout: [L('2026-12-22', SQUAT, 100, '6,6,6', 'Lower A (Heavy)')] }, { now: SUN }); await page.locator('#fxReportToday [data-review]').click(); await expect(page.locator('.sr')).toContainText('Too little to compare yet'); await expect(page.locator('.sr')).toContainText('Too early to tell'); await page.locator('[data-sheet="close"]').click(); await expect(page.locator('#fxSheet')).toBeHidden();
  await page.evaluate(() => { localStorage.setItem('forge_workout', '[]'); }); await page.reload(); await expect(page.locator('#fxReportToday')).toBeHidden();
});

test('small phone: cards fit, buttons are big enough, everything has a name', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 }); await says(page, 'a' + act({ do: 'swap', from: 'Overhead Cable Tricep Extension (rope)' }), 'b' + act({ do: 'move', off: 'thursday' }), 'c' + act({ do: 'food', items: eggs }), 'd' + act({ do: 'target', kcal: 1200 })); await open(page, { ...week, workout: week.workout.filter(l => l.date < T) }); for (let i = 0; i < 4; i++) { await ask(page); await yes(page).click(); }
  const bad = () => page.evaluate(() => { const s = document.querySelector('#fxSheet'), o = []; if (s.scrollWidth > s.clientWidth) o.push('wide'); s.querySelectorAll('.ac *, .ac-re *, .sr *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > 376) o.push('over ' + e.textContent.slice(0, 30)); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') o.push('cut ' + e.textContent.slice(0, 30)); }); s.querySelectorAll('button').forEach(b => { if (b.offsetHeight < 44 || b.offsetWidth < 44) o.push('small ' + b.textContent); if (!(b.getAttribute('aria-label') || b.textContent).trim()) o.push('no name'); }); return o; });
  expect(await bad()).toEqual([]); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('#fxDate ~ div [data-coach]').click(); await expect(page.locator('.ac-re li')).toHaveCount(3); expect(await bad()).toEqual([]);
  await fake(page, 'setFixedTime', new Date(SUN + 'T09:00:00')); await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0); await page.locator('#fxReportToday [data-review]').click(); expect(await bad()).toEqual([]);
});
