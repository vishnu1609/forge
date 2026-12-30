const { test, expect } = require('@playwright/test'), { until, unfold, fake } = require('./time');

const PHASES = [
  ['p1', 'Aggressive Cut', 2380],
  ['p2', 'Cut + Hypertrophy', 2470],
  ['p3', 'Diet Break', 2835],
  ['p4', 'Moderate Cut', 2470],
  ['p5', 'Slow Cut', 2600],
  ['p6', 'Mini Bulk', 2960],
  ['p7', 'Recomposition', 2835]
];

function trackErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return errors;
}

async function noHorizontalScroll(page) {
  const { sw, w } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  expect(sw, 'page must not scroll sideways').toBeLessThanOrEqual(w + 1);
}

test.describe('App', () => {
  test('loader shows glowing FORGE bottom-right, then goes away', async ({ page }) => {
    await page.goto('./', { waitUntil: 'commit' }); const vp = page.viewportSize();
    const box = await until(page, () => { const l = document.querySelector('#loaderLogoText'), r = l && l.getBoundingClientRect(); return r && r.width ? { text: l.textContent.trim(), right: r.right, bottom: r.bottom } : null; });
    expect(box.text).toBe('FORGE'); expect(box.right).toBeGreaterThan(vp.width * 0.6); expect(box.bottom).toBeGreaterThan(vp.height * 0.8);
    await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 });
  });

  test('loads with no JavaScript errors', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('./');
    await page.waitForLoadState('load');
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });

  test('no sideways scroll', async ({ page }) => {
    await page.goto('./');
    await page.waitForLoadState('load');
    await noHorizontalScroll(page);
  });

  test('Pull day has Chest-Supported Row (machine or DB)', async ({ page }) => {
    await page.goto('./');
    expect(await page.evaluate(() => window.forgeData.PROGRAM['upper-b'].ex.map(e => e.name))).toContain('Chest-Supported Row (machine or DB)');
  });

  for (const how of ['Close', 'Skip', 'LET\'S GO']) test(`first visit: ${how} closes the welcome, and it stays closed`, async ({ page }) => {
    await page.goto('./'); const modal = page.locator('#welcomeModal'); await expect(modal).toHaveClass(/open/); const b = modal.getByRole('button', { name: how }), r = await b.boundingBox(); expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44); await b.click(); await expect(modal).not.toHaveClass(/open/); await page.reload(); await page.waitForTimeout(1500); await expect(modal).not.toHaveClass(/open/);
  });
  test('the closed welcome is really gone: nothing in it can be reached by keyboard or read out', async ({ page }) => {
    await page.goto('./'); const m = page.locator('#welcomeModal'); await expect(page.locator('#welcomeStart')).toBeFocused({ timeout: 8000 }); await page.keyboard.press('Enter'); await expect(m).toBeHidden();
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement.closest('#welcomeModal'))).toBe(false); } await page.reload(); await page.waitForTimeout(1500); await expect(m).toBeHidden(); await expect(page.getByRole('button', { name: 'LET\'S GO' })).toHaveCount(0);
  });
  test('first visit shows welcome, closes on backdrop tap', async ({ page }) => {
    await page.goto('./');
    const modal = page.locator('#welcomeModal');
    await expect(modal).toHaveClass(/open/, { timeout: 6000 });
    await page.locator('#welcomeModal .modal-backdrop').click({ position: { x: 5, y: 5 } });
    await expect(modal).not.toHaveClass(/open/);
    expect(await page.evaluate(() => localStorage.getItem('forge_welcomed'))).toBe('1');
  });

  test('Fuel tab: 7 phases, totals match targets', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('forge_welcomed', '1'));
    await page.goto('./#nutrition');
    await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator('#fxTargets [data-phase]')).toHaveCount(7); await unfold(page, 'fxTargets');
    for (const [i, [, name, kcal]] of PHASES.entries()) {
      await page.locator(`#fxTargets [data-phase="${i + 1}"]`).click();
      await expect(page.locator('#fxPhaseName')).toContainText(new RegExp(name.split(' ')[0], 'i'));
      await expect(page.locator('#fxKcal')).toHaveText(kcal.toLocaleString('en-US'));
      const meals = await page.locator('#fxPhaseMeals b').allInnerTexts();
      expect(meals.reduce((s, t) => s + parseInt(t.replace(/,/g, ''), 10), 0)).toBe(kcal);
    }
  });

  test('Fuel tab links to diet chart', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('forge_welcomed', '1')); await page.goto('./#fuel'); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 20000 });
    await page.locator('[data-view="fuel"] a[href^="diet.html"]').first().click();
    await expect(page).toHaveURL(/diet\.html/); await expect(page.locator('body')).toContainText(/kcal/);
  });

  test('PWA files are served', async ({ request }) => {
    for (const p of ['manifest.json', 'sw.js', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'athlete.bin', 'athlete-skin.webp', 'athlete-norm.webp', 'athlete-kit.webp', 'forge-athlete.js', 'forge-whoop.js', 'forge-health.js', 'forge-store.js', 'forge-data.js', 'forge-log.js', 'schema.sql']) {
      const r = await request.get(p);
      expect(r.status(), p).toBe(200);
    }
    const m = await (await request.get('manifest.json')).json();
    expect(m.start_url).toBe('./');
  });
});

test.describe('Diet chart', () => {
  test('loads clean, no sideways scroll', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('diet.html');
    await expect(page.locator('.phase-tab')).toHaveCount(7);
    await noHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test('every phase tab shows the right calories', async ({ page }) => {
    await page.goto('diet.html');
    for (const [id, name, kcal] of PHASES) {
      await page.locator(`.phase-tab[data-id="${id}"]`).click();
      await expect(page.locator('.phase-head h2')).toContainText(name);
      await expect(page.locator('.stat-card .val').first()).toHaveText(kcal.toLocaleString('en-US'));
      await noHorizontalScroll(page);
    }
  });

  test('deep link #p6 opens Mini Bulk', async ({ page }) => {
    await page.goto('diet.html#p6');
    await expect(page.locator('.phase-head h2')).toContainText('Mini Bulk');
  });

  test('no isabgol or dosakaya anywhere', async ({ page }) => {
    await page.goto('diet.html');
    const text = (await page.locator('body').innerText()).toLowerCase();
    expect(text).not.toContain('isabgol');
    expect(text).not.toContain('dosakaya');
  });

  test('recipes expand on tap', async ({ page }) => {
    await page.goto('diet.html');
    const first = page.locator('details.recipe').first();
    await expect(first.locator('.recipe-body')).toBeHidden();
    await first.locator('summary').click();
    await expect(first.locator('.recipe-body')).toBeVisible();
  });

  test('back link returns to the app', async ({ page }) => {
    await page.goto('diet.html');
    await page.locator('.topbar a').click();
    await expect(page).toHaveTitle(/FORGE/);
    await expect(page.locator('#fxNav')).toBeVisible();
  });
});

test.describe('Phone feel (mobile-native + calm motion)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('forge_welcomed', '1'));
  });

  test('inputs are 16px+ on touch so iOS never zooms', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await page.goto('./');
    const small = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
      .filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).map(el => el.id || el.className));
    expect(small).toEqual([]);
  });

  test('every :hover style is limited to real mouse devices', async ({ page }) => {
    await page.goto('./');
    const ungated = await page.evaluate(() => {
      let n = 0;
      const walk = (rules, gated) => { for (const r of rules) { if (r.cssRules && r.conditionText !== undefined) walk(r.cssRules, gated || /hover:\s*hover/.test(r.conditionText)); else if (r.selectorText && r.selectorText.includes(':hover') && !gated) n++; } };
      for (const ss of document.styleSheets) { try { walk(ss.cssRules, false); } catch (e) {} }
      return n;
    });
    expect(ungated).toBe(0);
  });

  for (const [kind, date] of [['lifting', '2026-12-28'], ['rest', '2026-12-27']]) test(`no endless decorative animations on phones, ${kind} day`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await fake(page, 'setFixedTime', new Date(date + 'T09:00:00')); await open(page, '#today');
    const loops = await page.evaluate(() => document.getAnimations()
      .filter(a => a.playState === 'running' && a.effect?.getTiming?.().iterations === Infinity)
      .map(a => a.animationName).filter(n => n !== 'ticker'));
    expect(loops).toEqual([]);
  });

  test('the panther stops drawing once you scroll past it, and starts again', async ({ page }) => {
    await page.addInitScript(() => { window.drawn = 0; const f = WebGLRenderingContext.prototype.drawArrays; WebGLRenderingContext.prototype.drawArrays = function (...a) { if (this.canvas.classList && this.canvas.classList.contains('fm-cat')) window.drawn++; return f.apply(this, a); }; localStorage.setItem('forge_welcomed', '1'); });
    await page.goto('./'); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 }); const frames = () => page.evaluate(async () => { const a = window.drawn; await new Promise(r => setTimeout(r, 700)); return window.drawn - a; });
    await expect.poll(frames).toBeGreaterThan(3); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await expect.poll(frames).toBe(0); await page.evaluate(() => window.scrollTo(0, 0)); await expect.poll(frames).toBeGreaterThan(3);
  });

  test('lift sheet and Fuel phases fit the phone', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone layout');
    await page.goto('./#fuel');
    await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 });
    await unfold(page, 'fxTargets'); await page.locator('#fxTargets [data-phase="7"]').click();
    await noHorizontalScroll(page);
    await page.locator('#fxNav [data-go="train"]').click();
    await page.locator('[data-pick="upper-b"]').first().click();
    await page.locator('#fxLifts [data-lift="Chest-Supported Row (machine or DB)"]').click();
    await expect(page.locator('#fxSheet h1')).toHaveText('Chest-Supported Row (machine or DB)');
    expect(await page.locator('#fxSheet').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
  });
});

test.describe('Diet chart motion', () => {
  test('phase switch rolls numbers to the exact value', async ({ page }) => {
    await page.goto('diet.html#p1');
    await page.locator('.phase-tab[data-id="p6"]').click();
    await expect(page.locator('.stat-card .val').first()).toHaveText('2,960');
    await expect(page.locator('.total-item .tv').nth(1)).toHaveText('241g');
  });
});

/* ───────── app: today, workout mode, progress ───────── */
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const BENCH = 'Barbell Flat Bench Press';
async function open(page, hash = '', store = {}) {
  await page.addInitScript(s => { if (localStorage.getItem('t')) return; localStorage.setItem('t', '1'); localStorage.setItem('forge_welcomed', '1'); for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, store);
  await page.goto('./' + hash);
  await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 });
}
const stored = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem('forge_' + k)), k);
const startUpperA = async page => { await page.locator('[data-pick="upper-a"]').first().click(); await expect(page.locator('#fxTrainHero [data-start]')).toHaveAttribute('data-start', 'upper-a'); await page.locator('#fxTrainHero [data-start]').click(); };
const bench = (reps, w = 80) => [{ date: day(-7), session: 'Upper A (Push)', exercise: BENCH, weight: w, sets: reps.length, reps: reps.join(','), id: 1 }];

test.describe('App shell and workout mode', () => {
  test('tabs switch views, back button returns, no sideways scroll', async ({ page }) => {
    const errors = trackErrors(page);
    await open(page);
    for (const [name, sel] of [['Train', '#fxLifts'], ['Fuel', '#fxMeals'], ['Progress', '#fxLiftChart'], ['Health', '#hxMeds']]) {
      await page.locator('#fxNav').getByRole('button', { name, exact: true }).click();
      await expect(page.locator(sel)).toBeVisible();
      await noHorizontalScroll(page);
    }
    await page.goBack();
    await expect(page.locator('#fxLiftChart')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('adds weight only after every set hits the top of the range', async ({ page }) => {
    await open(page, '#train', { workout: bench([6, 6, 6, 6]) });
    await startUpperA(page);
    await expect(page.locator('#pxW')).toHaveValue('82.5');
    await expect(page.locator('.px-plates')).toHaveText('25 + 5 + 1.25 a side');
  });

  test('repeats the weight when a set fell short', async ({ page }) => {
    await open(page, '#train', { workout: bench([6, 6, 5, 5]) });
    await startUpperA(page);
    await expect(page.locator('#pxW')).toHaveValue('80');
    await expect(page.locator('.px-why')).toContainText('Beat 6, 6, 5, 5');
  });

  test('deload week halves the sets', async ({ page }) => {
    const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 13 * 7);
    const start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await open(page, '#train', { workout: bench([6, 6, 6, 6]), program: { start } });
    await startUpperA(page);
    await expect(page.locator('.px-sets li')).toHaveCount(2);
    await expect(page.locator('#pxW')).toHaveValue('80');
  });

  const ready = (v, d = 0, old = false) => ({ v: 2, at: Date.now(), work: [], days: [], old, rec: { v, hrv: 40, rhr: 60, day: day(d) }, strain: null, sleep: null });
  for (const [v, sets, w, why] of [[67, 4, '82.5', 'Go up 2.5 kg'], [66, 4, '80', 'You earned 82.5 kg'], [34, 4, '80', 'every set, same weight'], [33, 2, '80', 'half the sets']]) test(`recovery ${v}%: ${sets} sets at ${w} kg`, async ({ page }) => {
    await open(page, '#train', { workout: bench([6, 6, 6, 6]), whoop: ready(v) }); await page.locator('[data-pick="upper-a"]').first().click(); await expect(page.locator('#fxLifts .fx-ready')).toContainText(`recovery ${v}%`); await noHorizontalScroll(page);
    await page.locator('#fxTrainHero [data-start]').click(); await expect(page.locator('.px-sets li')).toHaveCount(sets); await expect(page.locator('#pxW')).toHaveValue(w); await expect(page.locator('.px-why')).toContainText(why);
  });

  test('recovery: the full plan can be chosen and undone, and the coach never sees the score', async ({ page }) => {
    await open(page, '#train', { workout: bench([6, 6, 6, 6]), whoop: ready(20) }); await page.locator('[data-pick="upper-a"]').first().click(); const row = page.locator('#fxLifts [data-lift="' + BENCH + '"]'), b = page.locator('#fxLifts [data-ease]');
    await expect(row).toContainText('2 ×'); const said = await page.evaluate(() => JSON.stringify(window.forgeUI.coachData())); expect(said).not.toMatch(/half the sets|Push day|Normal day|Easy day/);
    await b.click(); await expect(row).toContainText('82.5 kg'); await expect(row).toContainText('4 ×'); await page.reload(); await page.locator('[data-pick="upper-a"]').first().click(); await expect(row).toContainText('4 ×'); await b.click(); await expect(row).toContainText('2 ×');
  });

  test('recovery: an old score or a deload week changes nothing', async ({ page }) => {
    const at = async s => { await page.evaluate(s => { for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, s); await page.reload(); await page.locator('[data-pick="upper-a"]').first().click(); await expect(page.locator('#fxLifts .fx-ready')).toHaveCount(0); return page.locator('#fxLifts [data-lift="' + BENCH + '"]'); };
    await open(page, '#train', { workout: bench([6, 6, 6, 6]) }); await expect(await at({ whoop: ready(20, -1) })).toContainText('4 ×'); await expect(await at({ whoop: ready(20, 0, true) })).toContainText('4 ×');
    const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 13 * 7); const start = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); await expect(await at({ whoop: ready(20), program: { start } })).toContainText('2 ×');
  });

  test('a lighter day does not cancel a weight increase already earned', async ({ page }) => {
    const e = (n, reps, id) => ({ ...bench(reps)[0], date: day(n), id }); await open(page, '#train', { workout: [e(-7, [6, 6, 6], 2), e(-14, [6, 6, 6, 6], 1)] }); await startUpperA(page); await expect(page.locator('#pxW')).toHaveValue('82.5');
  });

  test('log, rest, reload, resume, finish: saved once in the old format', async ({ page }) => {
    test.setTimeout(60000); /* the longest flow: slow when the graphics are drawn without a GPU */
    await open(page, '#train', { workout: bench([6, 6, 5, 5]) });
    await startUpperA(page);
    await page.locator('#pxW').fill('85');
    await page.locator('[data-px="log"]').click();
    await expect(page.locator('#pxRest')).toHaveText(/2:5\d|3:00/);
    await expect(page.locator('.px-sets em')).toHaveText('Best');
    await page.reload();
    await page.locator('#fxResume').click();
    await page.locator('[data-px="skip"]').click();
    await page.locator('[data-px="log"]').click();
    await page.locator('[data-px="finish"]').first().click();
    await page.locator('[data-px="save"]').click();
    await expect(page.locator('.px-done')).toContainText('1 new best');
    await page.locator('[data-px="exit"]').click();
    const w = (await stored(page, 'workout')).filter(l => l.date === day(0));
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ session: 'Upper A (Push)', exercise: BENCH, weight: 85, sets: 2 });
    expect(w[0].reps.split(',')).toHaveLength(2);
    expect(await stored(page, 'active')).toBeNull();
    expect((await stored(page, 'workout')).length).toBe(2);
  });

  test('a set cannot be logged without a weight', async ({ page }) => {
    await open(page, '#train');
    await startUpperA(page);
    await page.locator('[data-px="log"]').click();
    await expect(page.locator('.px-plates')).toHaveText('enter the weight you lifted');
    await expect(page.locator('.px-sets .done')).toHaveCount(0);
  });

  test('saving weight twice in a day keeps one entry and its other fields', async ({ page }) => {
    await open(page, '', { body: [{ date: day(0), weight: 104, waist: 38, notes: 'x' }, { date: day(-8), weight: 105, waist: null, notes: '' }] });
    await page.locator('#fxW').fill('103.4');
    await page.locator('[data-savew]').click();
    await expect.poll(async () => (await stored(page, 'body')).find(b => b.date === day(0)).weight).toBe(103.4);
    const b = await stored(page, 'body');
    expect(b).toHaveLength(2);
    expect(b.find(x => x.date === day(0))).toMatchObject({ waist: 38, notes: 'x' });
  });

  test('meals and water add up and survive a reload', async ({ page }) => {
    await open(page);
    await page.locator('#fxFuelToday [data-meal="0"]').click();
    await page.locator('#fxFuelToday [data-water="1"]').click();
    await page.reload();
    await expect(page.locator('#fxFuelToday')).toContainText('850 / 2,380');
    await expect(page.locator('#fxFuelToday')).toContainText('0.5 of 3.5 L');
  });

  test('the workout opens on the tap itself, and nothing cuts across its controls', async ({ page }) => {
    await open(page, '#train'); await page.evaluate(() => { document.addEventListener('click', e => { if (e.target.closest('[data-start]')) window.OPEN = !document.querySelector('#fxPlayer').hidden && !!document.querySelector('#pxW'); }); }); await startUpperA(page); expect(await page.evaluate(() => window.OPEN)).toBe(true);
    await expect(page.locator('#fxPlayer')).toBeVisible(); expect(await page.locator('.fm-claws').count()).toBe(0);
  });

  test('high-to-low fly is on Upper B, and an open workout survives a program change', async ({ page }) => {
    await open(page, '#train'); const names = id => page.evaluate(i => window.forgeData.PROGRAM[i].ex.map(e => e.name), id);
    expect(await names('upper-b')).toContain('High-to-Low Cable Fly'); expect(await names('lower-b')).not.toContain('High-to-Low Cable Fly'); expect((await names('lower-b')).length).toBe(10);
    const set = (w, done) => ({ w, r: 10, done }), x = (name, done) => ({ name, why: '', range: '10-12', sets: [set(40, done)] });
    await page.evaluate(a => localStorage.setItem('forge_active', JSON.stringify(a)), { id: 'upper-b', date: day(0), start: Date.now() - 6e4, idx: 1, rest: null, ex: [x('EZ Bar Curl (wide grip)', true), x('Chest-Supported Row (machine or DB)', true)] });
    await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 15000 }); await page.locator('#fxResume').click();
    await expect(page.locator('#fxPlayer')).toContainText('Chest-Supported Row');
    const a = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_active'))); expect(a.ex.length).toBe(11); expect(a.ex[a.idx].sets[0].done).toBe(true); expect(a.gone.map(g => g.name)).toEqual(['EZ Bar Curl (wide grip)']);
  });

  test('a quick second tap during a page animation still counts', async ({ page }) => {
    await open(page, '#train'); const at = sel => page.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel), nav = v => `#fxNav [data-go="${v}"]:not(.fx-brand)`;
    const a = await at(nav('fuel')), b = await at(nav('progress')), c = await at(nav('health')); for (const p of [a, b, c]) { await page.mouse.click(...p); await page.waitForTimeout(90); }
    await expect(page.locator('body')).toHaveAttribute('data-view', 'health'); expect(await page.evaluate(() => location.hash)).toBe('#health');
  });

  test('old names of the two neck lifts still find their history', async ({ page }) => {
    await open(page, '#train', { workout: [{ date: day(-7), session: 'Upper A (Push)', exercise: 'Plate Neck Curl (prone on bench)', weight: 7.5, sets: 2, reps: '18,18', id: 3 }] });
    expect(await page.evaluate(() => Object.values(window.forgeEx).filter(e => /neck/i.test(e.name)).map(e => e.name).sort())).toEqual(expect.arrayContaining(['Plate Neck Extension (face down)']));
    const id = await page.evaluate(() => document.querySelector('[data-pick="upper-a"]') && 'upper-a'); await page.locator(`[data-pick="${id}"]`).first().click(); await expect(page.locator('#fxTrainHero [data-start]')).toHaveAttribute('data-start', id);
    const row = page.locator('#fxLifts [data-lift="Plate Neck Extension (face down)"]');
    if (!await row.count()) await page.locator('[data-pick="upper-b"]').first().click();
    await expect(row).toContainText('7.5 kg');
  });

  test('every lift has full instructions, and Start here opens it', async ({ page }) => {
    await open(page, '#train');
    expect(await page.evaluate(() => Object.values(window.forgeEx).map(e => e.name).filter(n => { const h = window.forgeHow[n.toLowerCase()]; return !h || !h.set || h.steps.length !== 4 || !h.avoid; }))).toEqual([]);
    await page.locator('[data-pick="upper-a"]').first().click(); await page.locator('#fxLifts [data-lift]').nth(1).click();
    await expect(page.locator('#fxSheet .how li')).toHaveCount(6);
    await page.goBack(); await expect(page.locator('#fxSheet')).toBeHidden(); await expect(page.locator('#fxLifts')).toBeVisible();
    await page.locator('#fxLifts [data-lift]').nth(1).click(); await page.locator('[data-startat]').click(); await expect(page.locator('#fxPlayer')).toContainText('2 of');
  });
});

test.describe('Health vault', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const addRx = async page => {
    await page.locator('#fxHealthHero [data-hx="new-rx"]').click();
    await page.setInputFiles('#hxPick', { name: 'rx.png', mimeType: 'image/png', buffer: PNG }); await expect(page.locator('#hxFiles img[src]')).toHaveCount(1);
    await page.fill('[name=doctor]', 'Dr. <b>Sample</b>'); await page.fill('[name=follow]', day(5));
    await page.click('[data-hx="addmed"]'); await page.fill('[data-med] [name=n]', 'Test tablet'); await page.locator('#fxSheet .fx-go.wide').click(); await expect(page.locator('#fxSheet')).toBeHidden();
  };

  test('prescription: saved with its photo, medicine ticked, survives reload', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#health'); await addRx(page);
    await expect(page.locator('#hxDocs')).toContainText('Dr <b>Sample</b>'); await expect(page.locator('#hxNext')).toContainText('<b>Sample</b>');
    await page.locator('[data-dose]').click(); await expect(page.locator('#fxHealthHero h1')).toHaveText('All taken');
    await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 }); await expect(page.locator('#hxMeds')).toContainText('1 of 1 taken');
    await page.locator('#hxDocs [data-hx="see"]').click(); await expect(page.locator('#fxSheet .hx-files img[src^="blob:"]')).toHaveCount(1); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('report: result is charted, out of range is flagged, delete asks twice', async ({ page }) => {
    await open(page, '#health'); await page.locator('#fxHealthHero [data-hx="new-report"]').click(); await page.locator('#fxSheet .fx-go.wide').click(); await expect(page.locator('#hxErr')).toBeVisible();
    await page.click('[data-hx="addval"]'); await page.fill('[data-val] [name=n]', 'Uric acid'); await page.fill('[data-val] [name=v]', '8,1'); await page.fill('[data-val] [name=hi]', '7.2'); await page.locator('#fxSheet .fx-go.wide').click();
    await expect(page.locator('#hxNow')).toContainText('8.1 mg/dL'); await expect(page.locator('#hxNow')).toContainText('High');
    await page.locator('#hxShelf button').click(); await page.locator('[data-hx="ask"]').click(); expect(await stored(page, 'health')).toHaveLength(1); await page.locator('[data-hx="del"]').click(); await expect(page.locator('#hxReports')).toContainText('No reports yet'); expect(await stored(page, 'health')).toHaveLength(0);
  });

  test('a half-filled form is not lost to one Back press', async ({ page }) => {
    await open(page, '#health'); await page.locator('#fxHealthHero [data-hx="new-rx"]').click(); await page.fill('[name=doctor]', 'Sample'); await page.goBack();
    await expect(page.locator('[name=doctor]')).toHaveValue('Sample'); await page.goBack(); await expect(page.locator('#fxSheet')).toBeHidden(); await expect(page.locator('#hxDocs')).toBeVisible();
  });

  test('backup brings back records and photos on an empty phone, and refuses unsafe ones', async ({ page }) => {
    await open(page, '#health'); await addRx(page); const b = await page.evaluate(() => window.forgeStore.backup()); expect(b.files).toHaveLength(1);
    await page.evaluate(async () => { localStorage.removeItem('forge_health'); for (const f of (await window.forgeStore.backup()).files) await window.forgeStore.dropFile(f.id); });
    b.health.push({ id: '"><img src=x>', type: 'rx', date: day(0), doctor: 'x' });
    await page.evaluate(async t => window.forgeStore.restore(new File([t], 'b.json')), JSON.stringify(b)); expect(await stored(page, 'health')).toHaveLength(1);
    expect(await page.evaluate(async id => (await window.forgeStore.file(id)).size, b.files[0].id)).toBe(PNG.length);
  });
});

test.describe('Private database sync', () => {
  /* a pretend Supabase that keeps its rows outside forge_* so a wiped phone can fetch them again */
  const fake = page => page.addInitScript(() => {
    const db = () => JSON.parse(localStorage.getItem('srv') || '[]'), user = { id: 'u1', email: 'a@b.test' };
    const table = t => { let from = ''; const q = { select: () => q, gte: (_, v) => { from = v; return q; }, order: () => q, range: async () => window.offline ? { error: { message: 'Failed to fetch' } } : { data: db().filter(r => r.updated_at >= from), error: null }, upsert: async rows => { if (window.offline) return { error: { message: 'Failed to fetch' } }; const all = db(); rows.forEach(r => { const n = { ...r, updated_at: new Date().toISOString() }, i = all.findIndex(x => x.id === r.id); if (i < 0) all.push(n); else all[i] = n; }); localStorage.setItem('srv', JSON.stringify(all)); return { error: null }; }, then: f => f({ data: null, error: { message: 'none' } }) }; return q; };
    const api = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user } } }) }, from: table, storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }), download: async () => ({ error: 1 }) }) } }) };
    Object.defineProperty(window, 'supabase', { get: () => api, set() {} });
  });
  const cfg = { cloud_config: { supabaseUrl: 'https://x.test', supabaseKey: 'k'.repeat(30) } };
  const sync = page => page.evaluate(async () => { await window.forgeStore.sync(); await window.forgeStore.sync(); return window.forgeStore.status().state; });
  const srv = page => page.evaluate(() => JSON.parse(localStorage.getItem('srv') || '[]').filter(r => !r.deleted));

  test('logs go up once, and a wiped phone gets them back', async ({ page }) => {
    await fake(page); await open(page, '', { ...cfg, workout: bench([6, 6]), fuel: { [day(0)]: { meals: [0], water: 2 } } });
    expect(await sync(page)).toBe('synced'); expect(await srv(page)).toHaveLength(2); await sync(page); expect(await srv(page)).toHaveLength(2);
    await page.evaluate(() => { localStorage.removeItem('forge_workout'); localStorage.removeItem('forge_fuel'); localStorage.removeItem('forge_sync'); }); await sync(page);
    expect(await stored(page, 'workout')).toHaveLength(1); expect((await stored(page, 'fuel'))[day(0)].water).toBe(2);
  });

  test('two devices: meals combine, a deleted log stays deleted', async ({ page }) => {
    await fake(page); await open(page, '', { ...cfg, workout: bench([6, 6]), fuel: { [day(0)]: { meals: [0], water: 2 } } }); await sync(page);
    await page.evaluate(d => { const r = JSON.parse(localStorage.getItem('srv')); r.forEach(x => { x.updated_at = new Date().toISOString(); if (x.kind === 'fuel') x.data = { meals: [1], water: 3 }; if (x.kind === 'workout') { x.deleted = true; x.data = null; } }); localStorage.setItem('srv', JSON.stringify(r)); const f = JSON.parse(localStorage.getItem('forge_fuel')); f[d].meals = [0, 2]; localStorage.setItem('forge_fuel', JSON.stringify(f)); }, day(0));
    await sync(page); const f = (await stored(page, 'fuel'))[day(0)]; expect(f.meals.sort()).toEqual([0, 1, 2]); expect(f.water).toBe(3); expect(await stored(page, 'workout')).toHaveLength(0);
  });

  const act = (start, n, date = day(0)) => ({ id: 'upper-a', date, start, idx: 0, rest: null, ex: [{ name: BENCH, why: '', range: '5-8', sets: [0, 1, 2, 3].map(i => ({ w: 80, r: 6, done: i < n })) }] });
  const put = (page, rows) => page.evaluate(l => { const all = JSON.parse(localStorage.getItem('srv') || '[]').filter(r => !l.some(x => x.id === r.id)); localStorage.setItem('srv', JSON.stringify(all.concat(l.map(x => ({ user_id: 'u1', deleted: false, ...x, updated_at: new Date().toISOString() }))))); }, rows);
  const doneSets = a => a.ex.reduce((t, x) => t + x.sets.filter(q => q.done).length, 0);

  test('each set goes up before the workout is saved, then the saved workout replaces it', async ({ page }) => {
    const errors = trackErrors(page); await fake(page); await open(page, '#train', { ...cfg, workout: bench([6, 6, 6, 6]) }); await startUpperA(page); await page.locator('[data-px="log"]').click();
    const up = async k => (await srv(page)).filter(r => r.kind === k); await expect.poll(async () => { const r = await up('active'); return r[0] ? doneSets(r[0].data) : 0; }, { timeout: 9000 }).toBe(1); expect(await up('sessions')).toHaveLength(0);
    await page.locator('[data-px="min"]').click(); await page.evaluate(() => { const b = document.createElement('button'); b.dataset.go = 'sync'; b.id = 'tgo'; b.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:60px;height:60px'; document.body.append(b); }); await page.locator('#tgo').click(); await expect(page.locator('#fxSyncGrid')).toContainText('Workout in progress: 1 set logged'); await expect(page.locator('#fxSyncGrid')).toContainText('Workout open'); await noHorizontalScroll(page); await page.evaluate(() => document.getElementById('tgo').remove());
    await page.locator('#fxResume').click(); await page.locator('[data-px="finish"]').first().click(); await page.locator('[data-px="save"]').click(); await page.locator('[data-px="exit"]').click(); await sync(page);
    expect(await up('active')).toHaveLength(0); expect(await up('sessions')).toHaveLength(1); expect(await up('workout')).toHaveLength(2); expect(await stored(page, 'active')).toBeNull(); expect(errors).toEqual([]);
  });

  test('a lost phone gets the open workout back, and discarding clears it everywhere', async ({ page }) => {
    await fake(page); await open(page, '#train', { ...cfg, active: act(1000, 3) }); await sync(page); await page.evaluate(() => { localStorage.removeItem('forge_active'); localStorage.removeItem('forge_sync'); }); await sync(page); expect(doneSets(await stored(page, 'active'))).toBe(3);
    await page.locator('#fxResume').click(); await page.locator('[data-px="finish"]').first().click(); await page.locator('[data-px="sure"]').click(); await page.locator('[data-px="discard"]').click(); await sync(page); expect(await srv(page)).toHaveLength(0); await sync(page); expect(await stored(page, 'active')).toBeNull();
  });

  test('two phones: an open workout is never overwritten or deleted by the other one', async ({ page }) => {
    await fake(page); await open(page, '', { ...cfg, active: act(1000, 2) }); await put(page, [{ id: 'active:2000', kind: 'active', data: act(2000, 4) }]); await sync(page);
    expect((await stored(page, 'active')).start).toBe(1000); expect((await srv(page)).map(r => r.id).sort()).toEqual(['active:1000', 'active:2000']);
    /* deleted elsewhere without being saved: stays here and goes back up */
    await put(page, [{ id: 'active:1000', kind: 'active', data: null, deleted: true }]); await sync(page); expect(doneSets(await stored(page, 'active'))).toBe(2); expect((await srv(page)).map(r => r.id)).toContain('active:1000');
    /* saved on the other phone: closed here too */
    await put(page, [{ id: 'sessions:x', kind: 'sessions', data: { date: day(0), id: 'upper-a', secs: 60, sets: 2, volume: 1, prs: [] } }, { id: 'active:1000', kind: 'active', data: null, deleted: true }]); await sync(page); expect((await stored(page, 'sessions')).length).toBe(1); expect((await stored(page, 'active') || { start: 0 }).start).not.toBe(1000);
  });

  test('extra food added on two devices is kept from both', async ({ page }) => {
    const x = (id, kcal) => ({ id, n: id, q: '', kcal, p: 0, c: 0, f: 0 }), f = l => ({ [day(0)]: { meals: [], water: 0, extra: l } }); await fake(page); await open(page, '', { ...cfg, fuel: f([x('a', 10)]) }); await sync(page);
    await page.evaluate(d => { const r = JSON.parse(localStorage.getItem('srv')); r[0].data.extra.push({ id: 'b', n: 'b', q: '', kcal: 20, p: 0, c: 0, f: 0 }); r[0].updated_at = new Date().toISOString(); localStorage.setItem('srv', JSON.stringify(r)); const l = JSON.parse(localStorage.getItem('forge_fuel')); l[d].extra.push({ id: 'c', n: 'c', q: '', kcal: 30, p: 0, c: 0, f: 0 }); localStorage.setItem('forge_fuel', JSON.stringify(l)); }, day(0));
    await sync(page); expect((await stored(page, 'fuel'))[day(0)].extra.map(e => e.id).sort()).toEqual(['a', 'b', 'c']); expect((await srv(page))[0].data.extra).toHaveLength(3);
  });

  test('supplements changed on two devices are kept from both, newest edit wins', async ({ page }) => {
    await fake(page); await page.addInitScript(() => localStorage.getItem('srv') || localStorage.setItem('srv', JSON.stringify([{ id: 'program:1', kind: 'program', deleted: false, updated_at: '2026-01-01T00:00:00Z', data: { supps: [{ id: 'd0', n: 'Whey', x: 1, at: 9 }, { id: 'other', n: 'Ashwagandha', d: '', w: 0, at: 4 }] } }]))); await open(page, '', { ...cfg, program: { week: 3, from: day(0), supps: [{ id: 'd0', n: 'Whey', d: '', w: 0, at: 5 }, { id: 'mine', n: 'Zinc', d: '', w: 0, at: 6 }] } });
    await sync(page); for (const p of [await stored(page, 'program'), (await srv(page)).find(r => r.id === 'program:1').data]) { expect(p.week).toBe(3); expect(p.supps.filter(x => !x.x).map(x => x.n).sort()).toEqual(['Ashwagandha', 'Zinc']); }
  });

  test('a list that vanished is restored, not deleted from the database', async ({ page }) => {
    const w = [1, 2, 3, 4, 5].map(i => ({ ...bench([6, 6])[0], date: day(-i), id: i })); await fake(page); await open(page, '', { ...cfg, workout: w }); await sync(page);
    await page.evaluate(() => localStorage.removeItem('forge_workout')); await sync(page); expect(await stored(page, 'workout')).toHaveLength(5); expect(await srv(page)).toHaveLength(5);
  });

  const foods = { 8901058851311: { n: 'Rolled Oats', kcal: 380, p: 13, c: 60, f: 7, serve: 40 } }, reminders = { train: { on: true, at: '18:30' }, food: { on: false, at: '21:30' } };
  test('scanned foods and reminder times go up, come back on a new phone, and an older version cannot delete them', async ({ page }) => {
    await fake(page); await open(page, '', { ...cfg, foods, reminders }); expect(await sync(page)).toBe('synced'); expect((await srv(page)).map(r => r.id).sort()).toEqual(['foods:8901058851311', 'reminders:1']);
    await page.evaluate(() => ['foods', 'reminders', 'sync'].forEach(k => localStorage.removeItem('forge_' + k))); await sync(page); expect(await stored(page, 'foods')).toEqual(foods); expect(await stored(page, 'reminders')).toEqual(reminders);
    /* lost on this phone without the sync memory being lost too */
    await page.evaluate(() => localStorage.removeItem('forge_foods')); await sync(page); expect(await stored(page, 'foods')).toEqual(foods);
    await put(page, [{ id: 'foods:8901058851311', kind: 'foods', data: null, deleted: true }, { id: 'reminders:1', kind: 'reminders', data: null, deleted: true }]); await sync(page); expect(await stored(page, 'foods')).toEqual(foods); expect(await stored(page, 'reminders')).toEqual(reminders); expect(await srv(page)).toHaveLength(2);
  });

  test('scanned foods and reminders are in the backup, and bad ones are left out', async ({ page }) => {
    await open(page, '', { foods, reminders }); const b = await page.evaluate(() => window.forgeStore.backup()); b.app.foods.bad = { n: 'x', kcal: 1 }; b.app.foods['12345678'] = { n: 'Ok', kcal: '"><img>', p: 1, c: 1, f: 1 };
    await page.evaluate(async t => { localStorage.removeItem('forge_foods'); localStorage.removeItem('forge_reminders'); await window.forgeStore.restore(new File([t], 'b.json')); }, JSON.stringify(b));
    const f = await stored(page, 'foods'); expect(Object.keys(f).sort()).toEqual(['12345678', '8901058851311']); expect(f['12345678'].kcal).toBe(0); expect(await stored(page, 'reminders')).toEqual(reminders);
  });

  test('a calorie step from each phone is kept, newest tap wins', async ({ page }) => {
    await fake(page); await page.addInitScript(d => localStorage.getItem('srv') || localStorage.setItem('srv', JSON.stringify([{ id: 'program:1', kind: 'program', deleted: false, updated_at: '2026-01-01T00:00:00Z', data: { eat: [{ ph: 0, d: -150, at: d[0], t: 1 }, { ph: 0, d: -300, at: d[1], t: 5 }] } }])), [day(-9), day(-1)]);
    await open(page, '', { ...cfg, program: { eat: [{ ph: 0, d: 0, at: day(-1), t: 9 }] } }); await sync(page); expect((await stored(page, 'program')).eat.map(x => x.d)).toEqual([-150, 0]);
  });

  test('offline sync says so and keeps every log; secret keys are refused', async ({ page }) => {
    await fake(page); await page.addInitScript(() => { window.offline = true; }); await open(page, '', { ...cfg, workout: bench([6, 6]) });
    expect(await sync(page)).toBe('error'); expect(await stored(page, 'workout')).toHaveLength(1);
    expect(await page.evaluate(() => window.forgeStore.connect('https://x.supabase.co', 'sb_secret_' + 'a'.repeat(30)))).toContain('secret');
  });
});

test.describe('Extra food', () => {
  const G = 'AIzaTest_0123456789-abcdef', cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, two = { items: [{ name: 'Samosa <img src=x onerror=alert(1)>', amount: '2 pieces', kcal: 300.4, protein: 5, carbs: 32, fat: 17 }, { name: 'Chai', amount: '1 cup', kcal: 90, protein: 2, carbs: 12, fat: 3 }] };
  const today = async page => (await stored(page, 'fuel'))[day(0)];
  const gem = (page, seen, body, status = 200) => page.route('https://generativelanguage.googleapis.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); seen.push(r.request().postDataJSON()); return r.fulfill({ status, headers: cors, json: status === 200 ? { candidates: [{ content: { parts: [{ text: 'hm', thought: true }, { text: body }] } }] } : { error: { message: 'x' } } }); });

  test('Gemini works out the calories, he fixes a number, it counts, edits and removes', async ({ page }) => {
    const seen = [], errors = trackErrors(page); await gem(page, seen, JSON.stringify(two)); await open(page, '#fuel', { workout: bench([6, 6]), fuel: { [day(0)]: { meals: [0], water: 2 } }, cloud_config: { aiKey: G } });
    const left = async () => +(await page.locator('#fxFuelHero h1').innerText()).replace(/\D/g, ''), before = await left();
    await page.locator('#fxMeals [data-food="add"]').click(); await page.locator('#fdAsk').click(); await expect(page.locator('#fdErr')).toBeVisible(); expect(seen).toHaveLength(0);
    await page.fill('[name=what]', '2 samosas and chai'); await page.locator('#fdAsk').click(); await expect(page.locator('[data-fd]')).toHaveCount(2); await expect(page.locator('#fdSum')).toHaveText('390'); await expect(page.locator('#fxSheet img')).toHaveCount(0); await noHorizontalScroll(page);
    expect(seen[0].contents).toEqual([{ role: 'user', parts: [{ text: '2 samosas and chai' }] }]); expect(JSON.stringify(seen[0])).not.toMatch(/Vishnu|Bench|80x6/); expect(seen[0].generationConfig.responseMimeType).toBe('application/json');
    await page.locator('[data-fd="1"] [name=kcal]').fill('100'); await expect(page.locator('#fdSum')).toHaveText('400'); await page.locator('[data-form="foodsave"] .fx-go').click(); await expect(page.locator('#fxSheet')).toBeHidden();
    await expect.poll(left).toBe(before - 400); let d = await today(page); expect(d.extra).toHaveLength(2); expect(d.meals).toEqual([0]); expect(d.water).toBe(2); await expect(page.locator('#fxMeals [data-food="edit"]')).toHaveCount(2);
    await page.locator('#fxMeals [data-meal="1"]').click(); await page.locator('#fxWater .fx-go').click(); expect((await today(page)).extra).toHaveLength(2);
    await page.locator('#fxMeals [data-food="edit"]').nth(1).click(); await page.locator('[name=kcal]').fill('50'); await page.locator('[data-form="foodsave"] .fx-go').click(); await expect(page.locator('#fxSheet')).toBeHidden(); expect((await today(page)).extra[1].kcal).toBe(50);
    await page.locator('#fxMeals [data-food="edit"]').first().click(); await page.locator('[data-food="remove"]').click(); await expect(page.locator('#fxSheet')).toBeHidden(); await expect(page.locator('#fxMeals [data-food="edit"]')).toHaveCount(1);
    await page.locator('#fxMeals [data-food="add"]').click(); await page.locator('[data-food="tap"][data-k="0"]').click(); await page.locator('[data-sheet="close"]').click(); await expect(page.locator('#fxSheet')).toBeHidden(); d = await today(page); expect(d.extra).toHaveLength(2); expect(d.extra[0].id).not.toBe(d.extra[1].id); expect(errors).toEqual([]);
  });

  test('a tap on a card that is still sliding in is never lost', async ({ page }) => {
    await open(page, '#today'); const b = page.locator('#fxFuelToday [data-food="add"]'); await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(900);
    /* the same slide, slowed down so the press surely lands inside it */
    await page.evaluate(() => { document.querySelector('#fxFuelToday').closest('.fx-card').animate([{ transform: 'translateY(60px)' }, { transform: 'none' }], { duration: 700, easing: 'linear' }); }); const q = await b.boundingBox();
    await page.mouse.move(q.x + 20, q.y + 10); await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up(); await expect(page.locator('#fxSheet [data-food="key"]')).toBeVisible();
  });

  test('no key: numbers can be typed, over the target says so, Today and Coach know', async ({ page }) => {
    await open(page, '#today'); await page.locator('#fxFuelToday [data-food="add"]').click(); await expect(page.locator('[data-food="key"]')).toBeVisible(); await page.fill('[name=what]', 'Biryani'); await page.locator('[data-food="self"]').click(); await expect(page.locator('[name=n]')).toHaveValue('Biryani');
    await page.locator('[data-form="foodsave"] .fx-go').click(); await expect(page.locator('#fdErr')).toBeVisible(); await page.locator('[name=kcal]').fill('9000'); await page.locator('[data-form="foodsave"] .fx-go').click(); await expect(page.locator('#fxSheet')).toBeHidden();
    await expect(page.locator('#fxFuelToday .fx-cardhead')).toContainText('kcal over'); await expect(page.locator('#fxFuelToday [data-food="edit"]')).toContainText('Biryani'); expect(await page.evaluate(() => window.forgeUI.coachData().food.extraFood[0])).toContain('9000 kcal'); await page.reload(); await expect(page.locator('#fxFuelToday [data-food="edit"]')).toHaveCount(1); await noHorizontalScroll(page);
  });

  test('setting up the key comes back to the food, a bad answer or no network is explained', async ({ page }) => {
    const seen = []; await gem(page, seen, 'sorry'); await open(page, '#fuel'); await page.locator('#fxMeals [data-food="add"]').click(); await page.fill('[name=what]', 'dosa'); await page.locator('[data-food="key"]').click(); await page.fill('[name=key]', G); await page.locator('[data-form="coach"] .fx-go').click();
    await expect(page.locator('[name=what]')).toHaveValue('dosa'); await page.locator('#fdAsk').click(); await expect(page.locator('#fdErr')).toContainText('could not work that out'); await page.unrouteAll(); await gem(page, seen, '{"items":[]}'); await page.locator('#fdAsk').click(); await expect(page.locator('#fdErr')).toContainText('could not find any food');
    await page.unrouteAll(); await page.route('https://generativelanguage.googleapis.com/**', r => r.abort()); await page.locator('#fdAsk').click(); await expect(page.locator('#fdErr')).toContainText('No connection'); await expect(page.locator('#fdAsk')).toBeEnabled();
  });

  test('when Gemini is overloaded, the lighter free model answers', async ({ page }) => {
    const hits = []; let down = /3\.8/;
    await page.route('https://generativelanguage.googleapis.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); const u = r.request().url(); hits.push(u.match(/models\/([^:]+)/)[1]); return down.test(u) ? r.fulfill({ status: 503, headers: cors, json: { error: { message: 'The model is overloaded.' } } }) : r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: '{"items":[{"name":"Dosa","amount":"1","kcal":170,"protein":4,"carbs":28,"fat":5}]}' }] } }] } }); });
    await open(page, '#fuel', { cloud_config: { aiKey: G } }); await page.locator('#fxMeals [data-food="add"]').click(); await page.fill('[name=what]', 'dosa'); await page.locator('#fdAsk').click();
    await expect.poll(() => hits.join(), { timeout: 8000 }).toBe('gemini-3.8-flash,gemini-3.5-flash-lite'); await expect(page.locator('[data-fd]')).toHaveCount(1); await expect(page.locator('#fdSum')).toHaveText('170'); await expect(page.locator('#fdErr')).toBeHidden();
    expect((await page.evaluate(() => window.forgeCoach.food('dosa')))[0].kcal).toBe(170);
    down = /./; hits.length = 0; expect(await page.evaluate(() => window.forgeCoach.food('dosa').catch(e => window.forgeCoach.why(e)))).toContain('Gemini is busy'); expect(hits.length).toBe(4);
  });

  test('calories never wait for a slow AI: the next one joins, the first proper answer wins, the rest are stopped', async ({ page }) => {
    const K = 'gsk_Test0123456789abcdefgh', hits = [], wait = {}, say = {}, dish = n => `{"items":[{"name":"${n}","amount":"1","kcal":170,"protein":4,"carbs":28,"fat":5}]}`, slow = n => new Promise(ok => setTimeout(ok, wait[n] || 0));
    await page.route('https://generativelanguage.googleapis.com/**', async r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); const n = /3\.8/.test(r.request().url()) ? 'big' : 'light'; hits.push(n); await slow(n); await r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: say[n] || dish(n) }] } }] } }).catch(() => {}); });
    await page.route('https://api.groq.com/**', async r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { ...cors, 'access-control-allow-headers': 'authorization,content-type' } }); hits.push('groq'); await slow('groq'); await r.fulfill({ headers: cors, json: { choices: [{ message: { content: dish('groq') } }] } }).catch(() => {}); });
    const run = async () => { hits.length = 0; return page.evaluate(async () => { const t = performance.now(), l = await window.forgeCoach.food('dosa'); return { n: l[0].name, by: window.forgeCoach.by(), ms: performance.now() - t }; }); };
    await open(page, '#fuel', { cloud_config: { aiKey: G, groqKey: K } }); let r = await run(); expect(r).toMatchObject({ n: 'big', by: 'Gemini' }); await page.waitForTimeout(2300); expect(hits).toEqual(['big']);
    wait.big = 9000; r = await run(); expect(r).toMatchObject({ n: 'groq', by: 'Groq' }); expect(r.ms).toBeLessThan(4000); expect(hits).toEqual(['big', 'groq']);
    wait.groq = 9000; r = await run(); expect(r).toMatchObject({ n: 'light', by: 'Gemini' }); expect(r.ms).toBeLessThan(6500); wait.big = wait.groq = 0; say.big = 'sorry'; r = await run(); expect(r).toMatchObject({ n: 'groq', by: 'Groq' }); expect(r.ms).toBeLessThan(1500);
    say.big = ''; wait.big = 9000; await page.evaluate(() => { const c = JSON.parse(localStorage.forge_cloud_config); delete c.groqKey; localStorage.forge_cloud_config = JSON.stringify(c); }); r = await run(); expect(r).toMatchObject({ n: 'light', by: 'Gemini' }); expect(r.ms).toBeLessThan(4000);
    expect(await page.evaluate(async () => { const c = new AbortController(); setTimeout(() => c.abort(), 200); return window.forgeCoach.food('dosa', c.signal).catch(e => e.name); })).toBe('AbortError');
  });

  test('Groq answers when Gemini cannot, or on its own, and never gets the name or health data', async ({ page }) => {
    const K = 'gsk_Test0123456789abcdefgh', sent = []; let gemini = 503, status = 200;
    await page.route('https://generativelanguage.googleapis.com/**', r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: cors }) : r.fulfill({ status: gemini, headers: cors, json: { error: { message: 'x' } } }));
    await page.route('https://api.groq.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { ...cors, 'access-control-allow-headers': 'authorization,content-type' } }); const b = r.request().postDataJSON(); sent.push(b); if (status !== 200) return r.fulfill({ status, headers: cors, json: { error: { message: 'x' } } });
      return b.stream ? r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: 'data: {"choices":[{"delta":{"content":"Bench "}}]}\n\ndata: {"choices":[{"delta":{"content":"today."}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n' }) : r.fulfill({ headers: cors, json: { choices: [{ message: { content: '{"items":[{"name":"Dosa","amount":"1","kcal":170,"protein":4,"carbs":28,"fat":5}]}' } }] } }); });
    const health = [{ id: 'h1', type: 'rx', date: day(-3), by: 'Dr Rao', meds: [{ name: 'Secretol', dose: '5 mg' }] }];
    await open(page, '#fuel', { cloud_config: { aiKey: G }, health, coach_health: true }); await page.evaluate(() => window.forgeCoach.setup()); await expect(page.locator('#fxSheet')).toContainText('Add a free backup'); await page.fill('[name=key]', K); await page.locator('[data-form="coach"] .fx-go').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.forge_cloud_config))).toMatchObject({ aiKey: G, groqKey: K });
    await page.fill('#coQ', 'What today?'); await page.locator('#coSend').click(); await expect(page.locator('#coLog')).toContainText('Bench today.', { timeout: 10000 });
    expect(sent[0].messages[0].content).toContain('Current FORGE data'); expect(sent[0].messages.filter(m => m.role === 'system')).toHaveLength(1); expect(sent[0].messages.at(-1)).toEqual({ role: 'user', content: 'What today?' }); expect(JSON.stringify(sent)).not.toMatch(/Vishnu|Secretol|Dr Rao/);
    gemini = 429; expect((await page.evaluate(() => window.forgeCoach.food('dosa')))[0].kcal).toBe(170); expect(sent.at(-1).response_format.json_schema.strict).toBe(true); expect(await page.evaluate(() => window.forgeCoach.by())).toBe('Groq');
    const said = () => page.evaluate(() => window.forgeCoach.food('dosa').catch(e => window.forgeCoach.why(e)));
    for (const [code, want] of [[401, 'did not accept your Groq key'], [429, 'used up the free Groq'], [503, 'Groq is busy']]) { status = code; expect(await said()).toContain(want); }
    status = 200; await page.evaluate(k => localStorage.setItem('forge_cloud_config', JSON.stringify({ groqKey: k })), K); await page.reload(); await until(page, () => !!(window.forgeCoach && window.forgeUI)); expect(await page.evaluate(() => window.forgeCoach.who())).toBe('Groq'); expect((await said())[0].kcal).toBe(170);
    const n = sent.length; await page.evaluate(k => localStorage.setItem('forge_cloud_config', JSON.stringify({ aiKey: 'sk-ant-test0123456789abcdef', groqKey: k })), K); await page.route('https://api.anthropic.com/**', r => r.fulfill({ status: 529, headers: cors, json: {} })); await page.reload(); await until(page, () => !!(window.forgeCoach && window.forgeUI)); expect(await said()).toContain('Claude is busy'); expect(sent).toHaveLength(n);
  });

  test('a Groq key saved by an older version moves to its own place', async ({ page }) => {
    await open(page, '#fuel', { cloud_config: { aiKey: 'gsk_Test0123456789abcdefgh' } }); expect(await page.evaluate(() => [window.forgeCoach.who(), JSON.parse(localStorage.forge_cloud_config).aiKey || ''])).toEqual(['Groq', '']);
  });

  test('a refused Gemini key says what Google said', async ({ page }) => {
    let a; await page.route('https://generativelanguage.googleapis.com/**', r => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 200, headers: cors }) : r.fulfill({ status: a[0], headers: cors, json: { error: { message: a[1] } } })); await open(page, '#fuel', { cloud_config: { aiKey: G } }); await page.locator('#fxMeals [data-food="add"]').click(); await page.fill('[name=what]', 'dosa');
    for (const [code, msg, want] of [[403, 'Your API key was reported as leaked. Please use another API key.', 'blocked this key'], [401, 'API key not valid. Please pass a valid API key.', 'can take a minute'], [400, 'API key not valid. Please pass a valid API key.', 'can take a minute'], [403, 'Free tier unavailable', 'Google said no: Free tier unavailable'], [429, 'quota', 'used up the free']]) { a = [code, msg]; await page.locator('#fdAsk').click(); await expect(page.locator('#fdErr')).toContainText(want); }
  });

  test('a Claude key works too', async ({ page }) => {
    let b; await page.route('https://api.anthropic.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); b = r.request().postDataJSON(); return r.fulfill({ status: 200, headers: cors, json: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(two) }] } }); });
    await open(page, '#fuel', { cloud_config: { aiKey: 'sk-ant-test-0123456789' } }); await page.locator('#fxMeals [data-food="add"]').click(); await page.fill('[name=what]', 'chai'); await page.locator('#fdAsk').click(); await expect(page.locator('[data-fd]')).toHaveCount(2); expect(b.output_config.format.type).toBe('json_schema');
  });
});

test.describe('Supplements and week', () => {
  test('add, tick, rename, delete a supplement; a weekly one says when it is next', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#fuel', { fuel: { [day(-2)]: { meals: [], water: 0, supps: ['Vitamin D3'] } } }); const g = page.locator('#fxSupps'); await expect(g.locator('li')).toHaveCount(4); await expect(g).toContainText('Taken 2 days ago. Next in 5 days');
    await g.getByRole('button', { name: 'Add supplement' }).click(); const f = page.locator('[data-form="supp"]'); await f.getByRole('button', { name: 'Add' }).click(); await expect(page.locator('#spErr')).toHaveText('Give it a name.');
    await f.locator('[name="n"]').fill('Magnesium <b>'); await f.locator('[name="d"]').fill('1 tablet, after dinner'); await f.getByRole('button', { name: 'Add' }).click(); await expect(g.locator('li')).toHaveCount(5); await expect(g).toContainText('Magnesium <b>');
    await g.getByRole('checkbox', { name: 'Magnesium' }).click(); await expect(g).toContainText('1 of 5 taken'); await g.getByRole('button', { name: 'Edit Magnesium' }).click(); await f.locator('[name="n"]').fill('Zinc'); await f.getByRole('button', { name: 'Save' }).click(); await expect(g).toContainText('1 of 5 taken');
    expect(await page.evaluate(() => window.forgeUI.coachData().food.supplements.join())).toContain('Zinc (1 tablet, after dinner), daily');
    await g.getByRole('button', { name: 'Edit Omega' }).click(); const del = page.locator('[data-suppdel]'); await del.click(); await expect(del).toHaveText('Tap again to delete'); await del.click(); await expect(g.locator('li')).toHaveCount(4); await page.reload(); await expect(g.locator('li')).toHaveCount(4); await expect(g).not.toContainText('Omega'); await expect(g).toContainText('Zinc'); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('new whey: the name changes everywhere, old ticks still count, and nothing saved is rewritten', async ({ page }) => {
    const old = { supps: [{ id: 'd0', n: 'MB Gold Whey', d: '2 scoops', w: 0, at: 5 }] }, fuel = { [day(-1)]: { meals: [], water: 0, supps: ['MB Gold Whey'] }, [day(0)]: { meals: [], water: 0, supps: ['MB Gold Whey'] } };
    await open(page, '#fuel', { fuel, program: old }); const g = page.locator('#fxSupps'), b = g.getByRole('checkbox', { name: 'MB Performance Whey' }); await expect(b).toHaveAttribute('aria-checked', 'true'); await expect(page.locator('main')).not.toContainText('Gold Whey');
    expect(await stored(page, 'fuel')).toEqual(fuel); expect((await stored(page, 'program')).supps).toEqual(old.supps);
    await b.click(); await expect(b).toHaveAttribute('aria-checked', 'false'); await b.click(); await expect(b).toHaveAttribute('aria-checked', 'true'); const f = await stored(page, 'fuel'); expect(f[day(0)].supps).toEqual(['MB Performance Whey']); expect(f[day(-1)]).toEqual(fuel[day(-1)]);
  });

  test('the week counts itself from the logs, skips missed weeks, and can be overruled', async ({ page }) => {
    const log = n => ({ ...bench([6])[0], date: day(n), id: 900 - n }); await open(page, '#plan'); const h = page.locator('#fxPlanHero h1'), week = () => page.evaluate(() => window.forgeUI.coachData().plan.week); expect(await week()).toBe(1);
    const set = async l => { await page.evaluate(l => localStorage.setItem('forge_workout', JSON.stringify(l)), l); await page.reload(); };
    await set([log(-28), log(-21), log(-20 + ((new Date().getDay() + 6) % 7) * 0), log(0)]); const trained = await page.evaluate(() => { const m = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return window.forgeUI.iso(x); }, now = m(window.forgeUI.today()); return new Set(JSON.parse(localStorage.forge_workout).map(l => m(l.date)).filter(w => w < now)).size; }); expect(trained).toBeLessThan(4); expect(await week()).toBe(1 + trained); await expect(h).toHaveText(new RegExp('week ' + (1 + trained), 'i')); await expect(page.locator('#fxPlanGrid')).toContainText('Counted from your logs');
    await page.locator('#fxWk').selectOption('9'); await page.locator('[data-setweek]').click(); expect(await week()).toBe(9); await page.locator('[data-autoweek]').click(); expect(await week()).toBe(1 + trained);
  });
});

test.describe('Coach', () => {
  const KEY = 'sk-ant-test-0123456789';
  const reply = (page, seen, blocks) => page.route('https://api.anthropic.com/**', r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    seen.push({ body: r.request().postDataJSON(), headers: r.request().headers() }); const ev = [];
    blocks.forEach((b, index) => { if (b.type === 'thinking') ev.push({ type: 'content_block_start', index, content_block: { type: 'thinking', thinking: '', signature: '' } }, { type: 'content_block_delta', index, delta: { type: 'signature_delta', signature: 'SIG' } }); else ev.push({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } }, ...b.text.match(/[^]{1,9}/g).map(text => ({ type: 'content_block_delta', index, delta: { type: 'text_delta', text } }))); });
    ev.push({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/event-stream' }, body: ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('') });
  });
  const health = [{ id: 'r1', type: 'rx', date: day(-3), doctor: 'Secretname', meds: [{ id: 'm1', name: 'Testmed', dose: '5 mg', when: ['m'], food: 'after', until: '' }], files: [] }];

  test('asks for a key first, then answers from the logs and keeps the thread intact', async ({ page }) => {
    const seen = [], errors = trackErrors(page); await reply(page, seen, [{ type: 'thinking' }, { type: 'text', text: 'Lift **82.5 kg**.\n- Rest 3 min\n<img src=x onerror=alert(1)>' }]); await open(page, '', { workout: bench([6, 6, 6, 6]), health });
    await page.locator('#fxDate ~ div [data-coach]').click(); await page.fill('[name=key]', 'nope'); await page.locator('[data-form="coach"] .fx-go').click(); await expect(page.locator('#coErr')).toBeVisible();
    await page.fill('[name=key]', KEY); await page.locator('[data-form="coach"] .fx-go').click(); await page.locator('.co-ask button').first().click();
    await expect(page.locator('.co-m strong')).toHaveText('82.5 kg'); await expect(page.locator('.co-m li')).toHaveText('Rest 3 min'); await expect(page.locator('.co-m img')).toHaveCount(0);
    await page.fill('#coQ', 'And after that?'); await page.locator('#coSend').click(); await expect.poll(() => seen.length).toBe(2);
    const [a, b] = seen.map(s => s.body); expect(a.model).toBe('claude-opus-5-6'); expect(a.system).toContain('Barbell Flat Bench Press'); expect(a.messages[1].role).toBe('system'); expect(a.messages[1].content).toContain('80x6 80x6'); expect(JSON.stringify(a)).not.toMatch(/Testmed|Secretname|sk-ant/);
    expect(b.system).toBe(a.system); expect(b.messages.slice(0, 2)).toEqual(a.messages); expect(b.messages[2].content[0]).toEqual({ type: 'thinking', thinking: '', signature: 'SIG' }); expect(b.messages).toHaveLength(4); expect(errors).toEqual([]);
    expect(JSON.stringify(await page.evaluate(() => window.forgeStore.backup()))).not.toContain('sk-ant');
  });

  test('a free Gemini key works, and never gets the name, medicines or results', async ({ page }) => {
    const seen = [], G = 'AIzaTest_0123456789-abcdef'; await page.route('https://generativelanguage.googleapis.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }); seen.push({ url: r.request().url(), body: r.request().postDataJSON() }); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'text/event-stream' }, body: [{ candidates: [{ content: { parts: [{ text: 'secret thought', thought: true }, { text: 'Rest ' }] } }] }, { candidates: [{ content: { parts: [{ text: '**3 min**' }] }, finishReason: 'STOP' }] }].map(e => 'data: ' + JSON.stringify(e) + '\r\n\r\n').join('') }); });
    await open(page, '', { workout: bench([6, 6, 6, 6]), health, coach_health: true, cloud_config: { aiKey: G } }); await page.locator('#fxDate ~ div [data-coach]').click(); await expect(page.locator('.co-hi')).toContainText('I’m Gemini'); await page.fill('#coQ', 'hi'); await page.locator('#coSend').click(); await expect(page.locator('.co-m').last()).toHaveText('Rest 3 min');
    await page.fill('#coQ', 'more'); await page.locator('#coSend').click(); await expect.poll(() => seen.length).toBe(2); expect(seen[0].url).not.toContain(G); expect(JSON.stringify(seen)).not.toMatch(/Testmed|Secretname|Vishnu|You are Claude/); expect(seen[0].body.contents[1].parts[0].text).toContain('80x6 80x6'); expect(seen[1].body.contents.map(c => c.role)).toEqual(['user', 'user', 'model', 'user']);
  });

  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, both = { cloud_config: { aiKey: 'AIzaTest_0123456789-abcdef', groqKey: 'gsk_Test0123456789abcdefgh' } }, sse = l => l.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join('');
  const gem = (page, seen, wait, answer) => page.route('https://generativelanguage.googleapis.com/**', async r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); const b = r.request().postDataJSON(); b.url = r.request().url(); seen.push(b); await new Promise(f => setTimeout(f, wait)); await r.fulfill(answer(b)).catch(() => {}); });
  const good = () => ({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([{ candidates: [{ content: { parts: [{ text: 'From Gemini' }] }, finishReason: 'STOP' }] }]) });
  const groqs = (page, seen, status = 200) => page.route('https://api.groq.com/**', r => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); seen.push(1); return r.fulfill(status === 200 ? { status, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([{ choices: [{ delta: { content: 'From Groq' } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }]) } : { status, headers: cors, json: { error: { message: 'x' } } }); });
  const say = async page => { await page.locator('#fxDate ~ div [data-coach]').click(); await page.fill('#coQ', 'hi'); await page.locator('#coSend').click(); };

  test('slow Gemini: Groq answers instead, and the late answer never shows', async ({ page }) => {
    const g = [], q = [], errors = trackErrors(page); await gem(page, g, 9000, good); await groqs(page, q); await open(page, '', both); await say(page); await expect(page.locator('.co-m').last()).toHaveText('From Groq', { timeout: 7000 }); await expect(page.locator('.co-t')).toHaveText(/^Groq, \d+\.\d s$/); await page.waitForTimeout(5500); await expect(page.locator('.co-m')).toHaveCount(2); await expect(page.locator('.co-m').last()).toHaveText('From Groq'); expect(errors).toEqual([]);
  });
  test('quick Gemini: short thinking is asked for, and Groq is never used', async ({ page }) => {
    const g = [], q = []; await gem(page, g, 300, good); await groqs(page, q); await open(page, '', both); await say(page); await expect(page.locator('.co-m').last()).toHaveText('From Gemini'); await page.waitForTimeout(4500); expect(q).toHaveLength(0); expect(g[0].generationConfig.thinkingConfig.thinkingLevel).toBe('minimal'); expect(g[0].url).toContain('flash-lite'); await expect(page.locator('.co-t')).toHaveText(/^Gemini, /);
  });
  test('light Gemini model busy: the bigger one answers straight away', async ({ page }) => {
    const g = []; await gem(page, g, 0, b => /lite/.test(b.url) ? { status: 503, headers: cors, json: { error: { message: 'busy' } } } : good()); await open(page, '', { cloud_config: { aiKey: both.cloud_config.aiKey } }); await say(page); await expect(page.locator('.co-m').last()).toHaveText('From Gemini'); expect(g).toHaveLength(2); expect(g[1].generationConfig.thinkingConfig.thinkingLevel).toBe('low');
  });
  test('slow Gemini and Groq used up: still waits for Gemini', async ({ page }) => {
    const g = [], q = []; await gem(page, g, 6500, good); await groqs(page, q, 429); await open(page, '', both); await say(page); await expect(page.locator('.co-m').last()).toHaveText('From Gemini', { timeout: 12000 }); expect(q).toHaveLength(1);
  });
  test('a model that refuses the thinking setting is asked again without it', async ({ page }) => {
    const g = []; await gem(page, g, 0, b => b.generationConfig && b.generationConfig.thinkingConfig ? { status: 400, headers: cors, json: { error: { message: 'Thinking level is not supported' } } } : good()); await open(page, '', { cloud_config: { aiKey: both.cloud_config.aiKey } }); await say(page); await expect(page.locator('.co-m').last()).toHaveText('From Gemini'); expect(g).toHaveLength(2);
  });

  test('medicines are shared only after opting in, never the doctor', async ({ page }) => {
    const seen = []; await reply(page, seen, [{ type: 'text', text: 'ok' }]); await open(page, '', { health, cloud_config: { aiKey: KEY } });
    await page.locator('#fxDate ~ div [data-coach]').click(); await page.locator('[data-co="set"]').click(); await page.check('[name=health]'); await page.locator('[data-form="coach"] .fx-go').click(); await page.fill('#coQ', 'hi'); await page.locator('#coSend').click();
    await expect.poll(() => seen.length).toBe(1); const t = JSON.stringify(seen[0].body); expect(t).toContain('Testmed'); expect(t).not.toContain('Secretname'); await noHorizontalScroll(page);
  });

  test('a failed question says why and can be asked again', async ({ page }) => {
    await page.route('https://api.anthropic.com/**', r => r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json: { error: { message: 'x' } } })); await open(page, '', { cloud_config: { aiKey: KEY } });
    await page.locator('#fxDate ~ div [data-coach]').click(); await page.fill('#coQ', 'hi'); await page.locator('#coSend').click(); await expect(page.locator('.co-m.bad')).toBeVisible(); const seen = []; await page.unrouteAll(); await reply(page, seen, [{ type: 'text', text: 'Hello' }]);
    await page.locator('[data-co="again"]').click(); await expect(page.locator('.co-m').last()).toHaveText('Hello'); expect(seen[0].body.messages).toHaveLength(2); await expect(page.locator('.co-m')).toHaveCount(2);
    await page.goBack(); await expect(page.locator('#fxSheet')).toBeHidden();
  });
});

test.describe('Motion graphics', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('forge_welcomed', '1')));
  const ink = sel => `(() => { const c = document.querySelector('${sel}'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 2] + d[i + 3]) | 0; return h; })()`;
  const open = async (page, hash = '') => { await page.goto('./' + hash); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 }); };

  test('every lift in the program has its own animation', async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => [...new Set(Object.values(window.forgeEx).map(e => e.name))].filter(n => !window.forgeMotion.knows(n)))).toEqual([]);
  });

  test('the athlete moves, and holds still with reduced motion', async ({ page }) => {
    await open(page, '#train'); const c = '#fxTrainHero .fx-stage canvas'; await expect(page.locator(c)).toBeVisible();
    await page.waitForTimeout(400); const a = await page.evaluate(ink(c)); await page.waitForTimeout(700); expect(await page.evaluate(ink(c))).not.toBe(a);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(400);
    const s = await page.evaluate(ink(c)); await page.waitForTimeout(500); expect(await page.evaluate(ink(c))).toBe(s);
  });

  test('eating a meal drains the fuel tank', async ({ page }) => {
    await open(page, '#fuel'); const level = () => page.locator('#fxFuelHero .fm-tank').evaluate(c => +c.dataset.level); expect(await level()).toBe(1);
    await page.locator('#fxMeals .tk[data-meal="0"]').click(); expect(await level()).toBeLessThan(.7); await expect(page.locator('#fxFuelHero h1')).toHaveText('1,530');
  });

  const openWith = async (page, hash, data) => { await page.addInitScript(d => { for (const k in d) if (!localStorage.getItem('forge_' + k)) localStorage.setItem('forge_' + k, JSON.stringify(d[k])); }, data); await open(page, hash); };
  const week = { workout: [[BENCH, 80], ['Cable Fly (mid-height)', 20]].map(([exercise, weight], i) => ({ date: day(0), session: 'Upper A (Push)', exercise, weight, sets: 3, reps: '8,8,8', id: i + 1 })) };
  test('muscle map: sets and lifts per muscle, picked from the list or by tapping the body', async ({ page }) => {
    const errors = trackErrors(page); await openWith(page, '#progress', week); const info = page.locator('#fxMuscle'); await expect(info).toContainText('Chest'); await expect(info).toContainText('6 of 12 sets'); await expect(info).toContainText('3 sets at 80 kg');
    await page.locator('[data-muscle="quads"]').click(); await expect(info).toContainText('Quads'); await expect(info).toContainText('Still to come'); await expect(page.locator('[data-muscle="quads"]')).toHaveAttribute('aria-pressed', 'true');
    const m = page.locator('#fxMap'); await m.scrollIntoViewIfNeeded(); await expect(m).toHaveClass(/is-on/, { timeout: 15000 }); await page.locator('[data-side="0"]').click(); await page.waitForTimeout(1200);
    const b = await m.boundingBox(); for (const y of [.30, .33, .27, .36]) { await page.mouse.click(b.x + b.width * .5, b.y + b.height * y); if (!/Quads/.test(await info.textContent())) break; } await expect(info).not.toContainText('Quads'); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('body timeline: the slider moves the week and the weight, and it plays', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#plan'); const n = page.locator('#fxRoadNow'), to = v => page.locator('#fxRoad').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v), fat = () => page.evaluate(() => document.querySelector('#fxFuture').forgeFat);
    await expect(n).toContainText('You are here'); await to(0); await expect(n).toContainText('107.0'); expect(await fat()).toBe(1); await to(32); await expect(n).toContainText('Week 32'); await expect(n).toContainText('92.5'); expect(await fat()).toBe(0);
    await to(0); await page.locator('[data-road]').click(); await expect(n).toContainText('Week 32', { timeout: 15000 }); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('new best: shows the weight, never blocks a tap, then clears', async ({ page }) => {
    await openWith(page, '#train', { workout: bench([6, 6, 5, 5]) }); await startUpperA(page);
    /* the moment lasts under 3 seconds, so record it as it appears instead of racing it */
    await page.evaluate(() => { new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('fm-best')) window.sawBest = { text: n.textContent, pe: getComputedStyle(n).pointerEvents, w: n.querySelector('strong').offsetWidth }; }))).observe(document.body, { childList: true }); });
    await page.locator('#pxW').fill('102.5'); await page.locator('[data-px="log"]').click(); await until(page, () => window.sawBest); const n = await page.evaluate(() => window.sawBest);
    expect(n.text).toContain('102.5'); expect(n.text).toContain('22.5 kg heavier than ever'); expect(n.pe).toBe('none'); expect(n.w).toBeLessThanOrEqual(page.viewportSize().width); await expect(page.locator('.fm-best')).toHaveCount(0, { timeout: 12000 });
  });

  test('the week as a story: tap forward and back, keys work, Done closes it', async ({ page }) => {
    const errors = trackErrors(page), put = (n, w) => ({ ...bench([6, 6], w)[0], date: '2026-12-' + n, id: n }); await fake(page, 'install', { time: new Date('2026-12-27T10:00:00') });
    await openWith(page, '#progress', { workout: [put(15, 80), put(22, 85)], body: [{ date: '2026-12-15', weight: 105 }, { date: '2026-12-22', weight: 104.5 }], whoop_days: { slept: { '2026-12-22': 7 }, need: {}, rec: {} } });
    await page.locator('#fxReport [data-story]').click(); const s = page.locator('.st-card'), next = page.locator('.st-go.r'); await expect(s).toContainText('Your week'); await next.click(); await expect(s).toContainText('Body weight'); await next.click(); await expect(s).toContainText(BENCH); await page.locator('.st-go.l').click(); await expect(s).toContainText('Body weight');
    await page.keyboard.press('ArrowRight'); await next.click(); await expect(s).toContainText('Chest'); await next.click(); await expect(s).toContainText('7h 00m'); await next.click(); await expect(s).toContainText('One thing to fix'); await expect(next).toBeHidden(); await s.getByRole('button', { name: 'Done' }).click(); await expect(page.locator('.st')).toHaveCount(0); await expect(page.locator('#fxReport')).toBeVisible(); expect(errors).toEqual([]);
  });

  test('the panther follows recovery, and reduced motion keeps every new graphic still', async ({ page }) => {
    const mood = async v => { await page.evaluate(([v, d]) => localStorage.setItem('forge_whoop', JSON.stringify({ v: 2, at: Date.now(), rec: { v, day: d } })), [v, day(0)]); return page.evaluate(() => window.forgeUI.mood()); };
    await page.emulateMedia({ reducedMotion: 'reduce' }); await openWith(page, '#progress', week); expect([await mood(80), await mood(50), await mood(10)]).toEqual([1, 0, -1]); await page.locator('#fxMap').scrollIntoViewIfNeeded(); await expect(page.locator('#fxMap')).toHaveClass(/is-on/, { timeout: 15000 });
    await page.evaluate(() => { location.hash = 'plan'; }); await page.locator('[data-road]').click(); await expect(page.locator('#fxRoadNow')).toContainText('Week 32'); await page.evaluate(() => window.forgeMotion.set({ w: 80, r: 5 })); await expect(page.locator('.fm-best')).toHaveCount(0);
  });

  test('form check: every lift has a drawn mistake, and both athletes show', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#train'); expect(await page.evaluate(() => Object.values(window.forgeEx).filter(e => window.forgeHow[e.name.toLowerCase()] && !window.forgeAthlete.flaw(e.name)).map(e => e.name))).toEqual([]);
    await page.locator('#fxPick [data-pick]').first().click(); /* Monday: Saturday has no lifts */
    await page.locator('#fxLifts [data-lift]').first().click(); await page.getByRole('button', { name: 'Check my form' }).click(); for (const s of ['#fcGood', '#fcBad']) await expect(page.locator(s)).toHaveClass(/is-on/, { timeout: 15000 });
    await expect(page.locator('.fc[data-side="Bad"] span')).not.toBeEmpty(); await page.locator('[data-fc="0"]').click(); await expect(page.locator('[data-fc="0"]')).toHaveAttribute('aria-pressed', 'true'); await page.locator('[data-fcturn="90"]').click(); await page.waitForTimeout(1200);
    expect(await page.evaluate(() => { const c = document.querySelector('#fcGood canvas'), d = document.querySelector('#fcBad canvas'); return c.toDataURL() === d.toDataURL(); })).toBe(false); await noHorizontalScroll(page); await page.getByRole('button', { name: 'Got it' }).click(); await expect(page.locator('.fc')).toHaveCount(0); expect(errors).toEqual([]);
  });

  test('form check opens inside a workout and returns to the same set', async ({ page }) => {
    await open(page, '#train'); await startUpperA(page); await page.locator('#pxW').fill('62.5'); await page.locator('[data-px="form"]').click(); await expect(page.locator('#fcBad')).toBeVisible(); await page.getByRole('button', { name: 'Got it' }).click(); await expect(page.locator('#pxW')).toHaveValue('62.5'); await expect(page.locator('[data-px="log"]')).toBeVisible();
  });

  const endRest = async (page, ms) => { await page.evaluate(ms => { const a = JSON.parse(localStorage.getItem('forge_active')); a.rest.end = Date.now() + ms; localStorage.setItem('forge_active', JSON.stringify(a)); }, ms); await page.reload(); await page.locator('[data-resume]:visible').first().click(); };
  test('rest: he breathes inside the ring, then the next lift comes in', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#train'); await startUpperA(page); await page.locator('#pxW').fill('60'); await page.locator('[data-px="log"]').click(); const st = page.locator('.px-stage'); await expect(st).toHaveClass(/resting/); await expect(page.locator('.px-breath')).toHaveText(/Breathe (in|out)/);
    await endRest(page, 10000); await expect(page.locator('.px-breath')).toHaveText('Next: 60 kg × ' + await page.locator('#pxR').inputValue(), { timeout: 12000 }); await expect(st).toHaveClass(/soon/);
    await page.locator('[data-px="skip"]').click(); await expect(st).not.toHaveClass(/resting/); await expect(page.locator('.px-breath')).toBeEmpty(); expect(errors).toEqual([]);
  });

  test('strength levels: from body weight and best lift, and a level-up is announced', async ({ page }) => {
    const errors = trackErrors(page); await openWith(page, '#train', { workout: bench([6, 6, 5, 5]), body: [{ date: day(-1), weight: 100 }] }); await startUpperA(page);
    await page.evaluate(() => { new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('fm-best')) window.sawBest = n.textContent; }))).observe(document.body, { childList: true }); });
    await page.locator('#pxW').fill('102.5'); await page.locator('#pxR').fill('1'); await page.locator('[data-px="log"]').click(); await until(page, () => window.sawBest); expect(await page.evaluate(() => window.sawBest)).toContain('Level 4: Stalker');
    await page.locator('[data-px="min"]').click(); await page.evaluate(() => { location.hash = 'progress'; }); const b = page.locator('#fxLevels li').first(); await expect(b).toContainText('Hunter'); await expect(b).toContainText('Level 3 of 6'); await expect(b).toContainText('4 kg more for Stalker'); await expect(page.locator('#fxLevels li').nth(1)).toContainText('Not started'); expect(errors).toEqual([]);
  });

  test('strength levels ask for body weight when there is none', async ({ page }) => { await openWith(page, '#progress', { workout: bench([6, 6]) }); await expect(page.locator('#fxLevels')).toContainText('Log your weight'); });

  test('progress photos: add two, compare, hide, delete, and stay out of Health', async ({ page }) => {
    const errors = trackErrors(page), pic = async c => Buffer.from((await page.evaluate(c => { const k = document.createElement('canvas'); k.width = 300; k.height = 400; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 300, 400); return k.toDataURL('image/png'); }, c)).split(',')[1], 'base64');
    await openWith(page, '#progress', { body: [{ date: day(-30), weight: 106 }, { date: day(0), weight: 103.5 }] }); const box = page.locator('#fxPhotos');
    const add = async (d, c) => { await box.getByRole('button', { name: 'Add photo' }).click(); await page.getByRole('button', { name: 'Save photo' }).click(); await expect(page.locator('#phErr')).toContainText('Choose a photo'); await page.locator('[data-form="photo"] input[type="file"]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: await pic(c) }); await page.locator('[data-form="photo"] input[type="date"]').fill(d); await page.getByRole('button', { name: 'Save photo' }).click(); await expect(page.locator('[data-form="photo"]')).toHaveCount(0); };
    await add(day(-30), '#884422'); await expect(box).toContainText('Add a second one'); await add(day(0), '#224488'); await expect(box.locator('.ph-sum')).toContainText('−2.5 kg'); await expect(box.locator('img')).toHaveCount(2);
    await page.locator('#phCut').focus(); await page.keyboard.press('ArrowRight'); expect(await box.locator('.ph-box').evaluate(e => e.style.getPropertyValue('--cut'))).toBe('51%'); const r = await box.locator('.ph-box').boundingBox(); await page.locator('.ph-box').click({ position: { x: r.width * .25, y: 60 } }); expect(await box.locator('.ph-box').evaluate(e => Math.round(parseFloat(e.style.getPropertyValue('--cut'))))).toBe(25);
    await noHorizontalScroll(page); await page.evaluate(() => { location.hash = 'health'; }); await expect(page.locator('#hxDocs')).toBeVisible(); await expect(page.locator('[data-view="health"] [data-pic]')).toHaveCount(0); await page.evaluate(() => { location.hash = 'progress'; }); await expect(box.locator('.ph-hide')).toBeVisible(); await expect(box.locator('img')).toHaveCount(0);
    await box.getByRole('button', { name: 'All photos' }).click(); const del = page.locator('.ph-list button').first(); await del.click(); await expect(del).toHaveText('Delete for good?'); await del.click(); await expect(page.locator('.ph-list li')).toHaveCount(1); expect(await page.evaluate(() => JSON.parse(localStorage.getItem('forge_health')).length)).toBe(1); expect(errors).toEqual([]);
  });

  test('progress photos survive a backup, and fit a narrow phone', async ({ page }) => {
    await open(page, '#progress'); await page.setViewportSize({ width: 344, height: 740 });
    const n = await page.evaluate(async () => {
      const S = window.forgeStore, k = document.createElement('canvas'); k.width = k.height = 50; const f = await S.addFile(new File([await new Promise(q => k.toBlob(q, 'image/jpeg'))], 'p.jpg', { type: 'image/jpeg' }));
      S.put('health', [{ id: S.uid(), type: 'photo', date: '2026-01-05', pose: 'front', files: [f] }]); const b = await S.backup(); S.put('health', []); await S.dropFile(f.id); const gone = !(await S.file(f.id).catch(() => null));
      await S.restore(new File([typeof b === 'string' ? b : JSON.stringify(b)], 'b.json')); const h = S.get('health', []); return [gone, h.length, h[0] && h[0].type, h[0] && !!(await S.file(h[0].files[0].id))];
    }); expect(n).toEqual([true, 1, 'photo', true]); await page.locator('[data-ph="show"]').click(); await expect(page.locator('#fxPhotos img')).toBeVisible();
    for (const f of ['fxLevels', 'fxRecs']) await unfold(page, f); for (const s of ['#fxLevels', '#fxPhotos', '#fxRecs']) expect(await page.locator(s).evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true); await noHorizontalScroll(page);
  });

  const listen = page => page.addInitScript(() => { window.heard = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: u => window.heard.push(u.text), cancel() {}, getVoices: () => [] } }); });
  test('spoken cues: silent until turned on, then rest, next set and go', async ({ page }) => {
    test.setTimeout(60000);
    const errors = trackErrors(page), heard = () => page.evaluate(() => window.heard.join(' | ')); await listen(page); await open(page, '#train'); await startUpperA(page); await page.locator('#pxW').fill('60'); await page.locator('[data-px="log"]').click(); await expect(page.locator('[data-px="skip"]')).toBeVisible(); expect(await heard()).toBe('');
    await page.locator('[data-px="skip"]').click(); const v = page.locator('[data-px="voice"]'); await v.click(); await expect(v).toHaveAttribute('aria-pressed', 'true'); await page.locator('[data-px="log"]').click(); await expect.poll(heard).toMatch(/Voice on \| Rest \d+ (minutes?|seconds)/);
    await endRest(page, 10000); await expect.poll(heard, { timeout: 12000 }).toMatch(/Next, set 3\. 60 kilos, \d+ reps/); await expect.poll(heard, { timeout: 15000 }).toMatch(/Go$/);
    expect((await heard()).match(/Next, set 3/g).length).toBe(1); await v.click(); await expect(v).toHaveAttribute('aria-pressed', 'false'); expect(errors).toEqual([]);
  });

  test('pace me: counts in, counts every rep, then stops', async ({ page }) => {
    const errors = trackErrors(page); await listen(page); await open(page, '#train'); await startUpperA(page); await page.locator('[data-px="voice"]').click(); await page.locator('#pxW').fill('60'); await page.locator('#pxR').fill('2'); await page.locator('[data-px="pace"]').click(); await expect(page.locator('[data-px="pace"]')).toHaveText('Stop'); await expect(page.locator('.px-breath')).toHaveText('Rep 1 of 2', { timeout: 8000 }); await expect(page.locator('.px-breath')).toHaveText('Set done. Log it.', { timeout: 20000 });
    const h = await page.evaluate(() => window.heard); expect(h.slice(1, 4)).toEqual(['3', '2', '1']); expect(h.join(' ')).toContain('Ease'); expect(h.join(' ')).toContain('Drive'); expect(h.some(x => /^1\. Last one/.test(x))).toBe(true); expect(h[h.length - 1]).toBe('2. Set done. Log it.'); await expect(page.locator('[data-px="pace"]')).toHaveText('Pace me');
    await page.locator('[data-px="pace"]').click(); await page.locator('[data-px="log"]').click(); await expect(page.locator('.px-stage')).toHaveClass(/resting/); await expect(page.locator('[data-px="pace"]')).toBeHidden(); expect(errors).toEqual([]);
  });

  test('warm-up sets follow the working weight and are never logged', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#train'); await startUpperA(page); const w = page.locator('.px-warm'); await expect(w).toBeHidden(); await page.locator('#pxW').fill('97.5'); await page.locator('[data-dw="1"]').click(); await w.locator('summary').click();
    await expect(w.locator('b')).toHaveText(['20 kg × 10', '50 kg × 5', '70 kg × 3', '85 kg × 1']); await expect(w.locator('li').nth(2)).toContainText('25 per side'); await w.locator('button').first().click(); await expect(w.locator('button').first()).toHaveAttribute('aria-pressed', 'true'); await noHorizontalScroll(page);
    await page.locator('[data-px="log"]').click(); await expect(page.locator('.px-warm')).toBeHidden(); const a = await page.evaluate(() => JSON.parse(localStorage.getItem('forge_active')).ex[0]); expect(a.sets.filter(s => s.done).length).toBe(1); expect(errors).toEqual([]);
  });

  test('warm-up calculator in the menu', async ({ page }) => {
    await open(page, '#more'); await page.locator('[data-warmcalc]').click(); await page.locator('#wuW').fill('140'); await expect(page.locator('#wuOut b')).toHaveText(['20 kg × 10', '70 kg × 5', '97.5 kg × 3', '120 kg × 1']); await page.locator('[data-wkind="db"]').click(); await page.locator('#wuW').fill('30'); await expect(page.locator('#wuOut b')).toHaveText(['15 kg × 8', '22.5 kg × 4']); await page.locator('#wuW').fill(''); await expect(page.locator('#wuOut')).toContainText('Enter your working weight'); await noHorizontalScroll(page);
  });

  test('month recap: right numbers, a story to the end, and a share card', async ({ page }) => {
    const errors = trackErrors(page), row = (date, weight, id) => ({ date, session: 'Upper A (Push)', exercise: 'Barbell Flat Bench Press', weight, sets: 2, reps: '5,5', id }); await openWith(page, '#progress', { workout: [row('2025-03-20', 60, 1), row('2025-04-02', 60, 2), row('2025-04-10', 65, 3), row('2025-04-30', 70, 4), row('2025-05-01', 90, 5)], body: ['01', '08', '20', '29'].map((d, i) => ({ date: '2025-04-' + d, weight: 106 - i })) });
    const c = page.locator('#fxMonth'); await page.locator('#fxMonthPick').selectOption('2025-04'); await expect(c).toContainText('3 days trained'); await expect(c).toContainText('1,950 kg lifted'); await expect(c).toContainText('1 lift up'); const r = await page.evaluate(() => { const r = window.forgeWeek.month('2025-04'); return [r.change, r.up[0].d, r.part]; }); expect(r[0]).toBeCloseTo(-2, 5); expect(r[1]).toBeCloseTo(11.667, 2); expect(r[2]).toBe(false);
    await c.getByRole('button', { name: 'Play April' }).click(); await expect(page.locator('.st-month .on')).toHaveCount(3); for (let i = 0; i < 12 && await page.locator('[data-step-to="1"]').isVisible(); i++) await page.locator('[data-step-to="1"]').click(); await expect(page.locator('.st-end')).toBeVisible(); await noHorizontalScroll(page); await page.locator('.st-end [data-sharemo]').click(); await expect(page.locator('#shGo')).toBeEnabled({ timeout: 20000 }); await expect(page.locator('#shPic canvas')).toHaveAttribute('aria-label', /April: 3 days/); expect(errors).toEqual([]);
  });

  test('month recap opens on a month with workouts, not one with only weigh-ins', async ({ page }) => {
    await openWith(page, '#progress', { workout: [{ date: '2025-04-10', session: 'Upper A (Push)', exercise: 'Barbell Flat Bench Press', weight: 60, sets: 1, reps: '5', id: 1 }], body: [{ date: '2025-03-02', weight: 106 }, { date: '2025-05-02', weight: 105 }] }); await expect(page.locator('#fxMonthPick')).toHaveValue('2025-04'); await expect(page.locator('#fxMonth')).toContainText('1 day trained');
  });

  const LCODE = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], OFF = '**/world.openfoodfacts.org/**';
  test('scan a barcode: camera reads it, only the number is sent, and the food counts', async ({ page }) => {
    const errors = trackErrors(page), asked = []; await page.route(OFF, r => { asked.push(r.request().url()); return r.fulfill({ json: { product: { product_name: 'Test Oats', brands: 'Acme', serving_quantity: 40, nutriments: { 'energy-kcal_100g': 380, proteins_100g: 13, carbohydrates_100g: 60, fat_100g: 7 } } }, headers: { 'access-control-allow-origin': '*' } }); });
    await page.addInitScript(L => { const R = L.map(s => [...s].map(c => 1 - c).join('')), G = R.map(s => [...s].reverse().join('')), c = '8901058851311', F = 'LGLGGL', bits = '101' + [...c.slice(1, 7)].map((d, i) => (F[i] === 'L' ? L : G)[d]).join('') + '01010' + [...c.slice(7)].map(d => R[d]).join('') + '101';
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { const k = document.createElement('canvas'); k.width = 1280; k.height = 720; const x = k.getContext('2d'), draw = () => { x.fillStyle = '#ddd'; x.fillRect(0, 0, 1280, 720); x.fillStyle = '#222'; [...bits].forEach((b, i) => { if (b === '1') x.fillRect(400 + i * 5, 220, 5, 280); }); }; draw(); const id = setInterval(draw, 60); const s = k.captureStream(20); window.cam = s; s.getTracks()[0].addEventListener('ended', () => clearInterval(id)); return s; } } }); }, LCODE);
    await open(page, '#fuel'); await page.locator('[data-scan="open"]:visible').first().click(); await expect(page.locator('.sc-item h1')).toHaveText('Acme Test Oats', { timeout: 15000 }); expect(asked.length).toBe(1); expect(asked[0]).toContain('/8901058851311.json'); expect(await page.evaluate(() => window.cam.getTracks()[0].readyState)).toBe('ended');
    await expect(page.locator('#scK')).toHaveText('152'); await page.locator('#scG').fill('100'); await expect(page.locator('#scK')).toHaveText('380'); await noHorizontalScroll(page); await page.getByRole('button', { name: 'Add to today' }).click(); await expect(page.locator('main')).toContainText('Acme Test Oats'); const x = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('forge_fuel')))[0].extra[0]); expect(x).toMatchObject({ kcal: 380, p: 13, c: 60, f: 7, q: '100 g' }); expect(errors).toEqual([]);
  });

  test('scan: no camera, a wrong number, and an unknown product remembered from its label', async ({ page }) => {
    let calls = 0; await page.route(OFF, r => { calls++; return r.fulfill({ status: 404, json: { status: 0 }, headers: { 'access-control-allow-origin': '*' } }); }); await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined })); await open(page, '#fuel'); await page.locator('[data-scan="open"]:visible').first().click(); await expect(page.locator('#scSay')).toContainText('No camera'); const find = async c => { await page.locator('[name="code"]').fill(c); await page.getByRole('button', { name: 'Find it' }).click(); };
    await find('8901058851312'); await expect(page.locator('#scErr')).toContainText('does not check out'); expect(calls).toBe(0); await find('8901058851311'); await expect(page.locator('#fxSheet h1')).toHaveText('Not in the database'); await page.locator('[name="n"]').fill('Local <b>chikki</b>'); await page.locator('[name="kcal"]').fill('5000'); await page.getByRole('button', { name: 'Next', exact: true }).click(); await expect(page.locator('#scErr')).toContainText('more than 100 g'); await page.locator('[name="kcal"]').fill('500'); await page.getByRole('button', { name: 'Next', exact: true }).click(); await expect(page.locator('#scK')).toHaveText('500'); await expect(page.locator('.sc-item h1')).toHaveText('Local <b>chikki</b>');
    await page.getByRole('button', { name: 'Scan another' }).click(); await find('8901058851311'); await expect(page.locator('#scK')).toHaveText('500'); expect(calls).toBe(1); await noHorizontalScroll(page);
  });

  test('reminders: a valid calendar file with only what was picked', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#more'); await page.locator('[data-notify]').click(); await page.locator('#fxSheet [data-remind]').click(); await noHorizontalScroll(page); await page.locator('.rm-row label').nth(4).click(); await page.locator('[name="trainAt"]').fill('17:15'); const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to calendar' }).click()]); expect(d.suggestedFilename()).toBe('forge-reminders.ics'); const t = require('fs').readFileSync(await d.path(), 'utf8');
    expect(t.match(/BEGIN:VEVENT/g).length).toBe(3); expect(t.match(/BEGIN:VALARM/g).length).toBe(3); expect(t).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,TH,FR,SA'); expect(t).toMatch(/DTSTART:\d{8}T171500\r\n/); expect(t).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU'); expect(t.split('\r\n').every(l => l.length <= 75)).toBe(true); await page.locator('[data-notify]').click(); await page.locator('#fxSheet [data-remind]').click(); await expect(page.locator('[name="trainAt"]')).toHaveValue('17:15'); expect(errors).toEqual([]);
  });

  const stale = [[-42, 60], [-35, 62.5], [-28, 65], [-21, 65], [-14, 65], [-7, 65]].map(([d, w], i) => ({ date: day(d), session: 'Upper A (Push)', exercise: 'Barbell Flat Bench Press', weight: w, sets: 3, reps: d < -28 ? '6,6,6' : d === -28 ? '5,5,5' : '4,4,4', id: 900 + i }));
  test('stuck lift: spotted after three weeks, reset lowers the next weight, a new best frees it', async ({ page }) => {
    const errors = trackErrors(page); await openWith(page, '#progress', { workout: stale }); const c = page.locator('#fxStuck'); await expect(c).toContainText('Barbell Flat Bench Press'); await expect(c).toContainText('3 weeks at the same best'); await noHorizontalScroll(page); await c.locator('[data-stuck]').click(); await expect(page.locator('#fxSheet [data-sk="yes"]')).toContainText('57.5 kg'); await page.locator('[data-sk="yes"]').click(); await expect(page.locator('#fxSheet')).toContainText('Set for next time'); await page.locator('[data-sheet="close"]').click(); await expect(c).toBeHidden();
    await page.evaluate(() => { location.hash = 'train'; }); await startUpperA(page); await expect(page.locator('#pxW')).toHaveValue('57.5'); await expect(page.locator('#pxR')).toHaveValue('6'); await expect(page.locator('.px-why')).toContainText('Reset'); expect(errors).toEqual([]);
  });
  test('stuck lift: not shown while a lift is still improving', async ({ page }) => { await openWith(page, '#progress', { workout: stale.map((l, i) => ({ ...l, weight: 60 + i * 2.5, reps: '5,5,5' })) }); await expect(page.locator('#fxLevels')).toBeVisible(); await expect(page.locator('#fxStuck')).toBeHidden(); });

  test('swap a lift: same muscle, logged under its own name, the plan stays the same', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#train'); await startUpperA(page); await page.locator('#pxW').fill('60'); await page.locator('[data-px="log"]').click(); await page.locator('[data-px="skip"]').click(); await page.locator('[data-px="swap"]').click(); const n = page.locator('[data-swpick]'); expect(await n.count()).toBeGreaterThan(0); await expect(page.locator('#swStage')).toHaveClass(/is-on/, { timeout: 15000 });
    await page.locator('[data-swpick="DB Floor Press"]').click(); await expect(page.locator('#swStage')).toHaveClass(/is-on/, { timeout: 15000 }); await noHorizontalScroll(page); await page.getByRole('button', { name: 'Swap for today' }).click(); await expect(page.locator('.px-name h1')).toHaveText('DB Floor Press'); await page.reload(); await page.locator('[data-resume]:visible').first().click(); await expect(page.locator('.px-name h1')).toHaveText('DB Floor Press');
    await page.locator('#pxW').fill('22.5'); await page.locator('[data-px="log"]').click(); await page.locator('[data-px="finish"]').click(); await page.locator('[data-px="save"]').click(); await expect(page.locator('.px-done')).toBeVisible(); await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('forge_workout') || '[]').map(l => l.exercise + ' ' + l.weight).sort())).toEqual(['Barbell Flat Bench Press 60', 'DB Floor Press 22.5']); expect(errors).toEqual([]);
  });

  test('pec deck lifts replace the cable flies, old cable logs still count, cables are the swap', async ({ page }) => {
    const errors = trackErrors(page); await openWith(page, '#train', { workout: [{ date: day(0), session: 'Upper A (Push)', exercise: 'Cable Fly (mid-height)', weight: 20, sets: 3, reps: '10,10,10', id: 1 }] });
    const r = await page.evaluate(() => { const n = id => window.forgeData.PROGRAM[id].ex.map(e => e.name), v = window.forgeAthlete, U = window.forgeUI; return { a: n('upper-a'), b: n('upper-b'), swap: [U.altsFor('Pec Deck Fly', [])[0].name, U.altsFor('Reverse Pec Deck Fly', [])[0].name], groups: ['pec deck fly', 'reverse pec deck fly'].map(k => window.forgeEx[k].groups[0]), ok: ['Pec Deck Fly', 'Reverse Pec Deck Fly'].every(k => v.knows(k) && v.flaw(k) && window.forgeHow[k.toLowerCase()].steps) }; });
    expect(r.a).toContain('Pec Deck Fly'); expect(r.a).not.toContain('Cable Fly (mid-height)'); expect(r.b).toContain('Reverse Pec Deck Fly'); expect(r.b).not.toContain('Standing Cable Reverse Fly'); expect(r.b).toContain('High-to-Low Cable Fly'); expect(r.swap).toEqual(['Cable Fly (mid-height)', 'Standing Cable Reverse Fly']); expect(r.groups).toEqual(['chest', 'delts']); expect(r.ok).toBe(true);
    await page.evaluate(() => { location.hash = 'progress'; }); await expect(page.locator('#fxLift')).toContainText('Cable Fly (mid-height)'); expect(errors).toEqual([]);
  });

  test('every lift with a muscle partner offers a sensible swap', async ({ page }) => { await open(page, '#train'); const bad = await page.evaluate(() => Object.values(window.forgeEx).flatMap(e => window.forgeUI.altsFor(e.name, []).filter(a => a.groups[0] !== e.groups[0] || a.name === e.name).map(a => e.name + ' > ' + a.name))); expect(bad).toEqual([]); });

  test('share card: draws a real picture on the phone and sends nothing', async ({ page }) => {
    const errors = trackErrors(page), sent = []; await openWith(page, '#progress', { ...week, body: [{ date: day(0), weight: 104.3 }] }); page.on('request', q => { if (q.method() !== 'GET') sent.push(q.url()); });
    await unfold(page, 'fxRecs'); await page.locator('[data-sharelift]').first().click(); const go = page.locator('#shGo'); await expect(go).toBeEnabled({ timeout: 20000 }); const c = page.locator('#shPic canvas'); expect(await c.evaluate(e => [e.width, e.height])).toEqual([1080, 1920]); await expect(c).toHaveAttribute('aria-label', /Personal best: \d/); expect(await c.getAttribute('aria-label')).not.toContain('104.3');
    await page.locator('[data-shsize="0"]').click(); await expect.poll(() => c.evaluate(e => e.height), { timeout: 20000 }).toBe(1350); await expect(go).toBeEnabled(); await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }); }); const [d] = await Promise.all([page.waitForEvent('download'), go.click()]); expect(d.suggestedFilename()).toBe('forge.png'); await noHorizontalScroll(page); expect(sent).toEqual([]); expect(errors).toEqual([]);
  });

  test('graphics never block taps', async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => { window.forgeMotion.claws('#fff'); return getComputedStyle(document.querySelector('.fm-claws')).pointerEvents; })).toBe('none');
  });
});

test.describe('WHOOP', () => {
  const rec = (n, v) => ({ created_at: day(-n) + 'T03:00:00Z', score_state: 'SCORED', score: { recovery_score: v, hrv_rmssd_milli: 41.6, resting_heart_rate: 58, spo2_percentage: 96.4 } });
  const DATA = { workout: [{ id: 'w1', sport_name: 'weightlifting', start: day(-1) + 'T03:00:00Z', end: day(-1) + 'T04:05:00Z', score_state: 'SCORED', score: { strain: 9.87, average_heart_rate: 118 } }], recovery: [rec(0, 71), rec(1, 44), rec(2, 20)], cycle: [{ score_state: 'SCORED', score: { strain: 12.34, average_heart_rate: 77 } }], sleep: [{ nap: true, score_state: 'SCORED', score: { sleep_performance_percentage: 5 } }, { nap: false, score_state: 'SCORED', score: { sleep_performance_percentage: 83, sleep_efficiency_percentage: 91, stage_summary: { total_slow_wave_sleep_time_milli: 5.4e6, total_rem_sleep_time_milli: 7.2e6, total_light_sleep_time_milli: 1.44e7, total_awake_time_milli: 1.8e6 } } }] };

  /* the real server function, with a pretend Supabase and a pretend WHOOP behind it */
  const server = () => {
    const src = require('module').stripTypeScriptTypes(require('fs').readFileSync(require('path').join(__dirname, '../supabase/functions/whoop/index.ts'), 'utf8'));
    const w = { row: null, hist: {}, slow: 0, refresh: 'r1', access: 'a1', used: [], env: { SUPABASE_URL: 'https://db', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', WHOOP_CLIENT_ID: 'cid', WHOOP_CLIENT_SECRET: 'shh' }, sent: [] }; let handler, n = 1;
    const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s }), id = '11111111-1111-1111-1111-111111111111';
    const fetch = async (url, o = {}) => {
      url = String(url); w.sent.push(url);
      if (url.startsWith('https://db/auth')) return o.headers.Authorization === 'Bearer good' ? J({ id }) : J({}, 401);
      if (url.endsWith('/rpc/forge_cron_ok')) return J(JSON.parse(o.body).key === 'cronkey'); if (url.includes('forge_whoop_data')) { JSON.parse(o.body).forEach(x => { w.hist[x.kind + x.id] = x; }); return J({}, 201); } if (url.startsWith('https://db/rest')) { if (o.method === 'POST') { w.row = { ...w.row, ...JSON.parse(o.body) }; return J({}, 201); } if (o.method === 'DELETE') { w.row = null; return new Response(null, { status: 204 }); } return J(w.row ? [{ ...w.row }] : []); }
      if (url.endsWith('/oauth2/token')) { const b = o.body; if (b.get('client_secret') !== 'shh') return J({}, 401); const ok = b.get('grant_type') === 'refresh_token' ? b.get('refresh_token') === w.refresh : b.get('code') === 'c1' && b.get('redirect_uri') === 'https://me.test/forge/'; if (!ok) return J({}, 400); n++; w.refresh = 'r' + n; w.access = 'a' + n; return J({ access_token: w.access, refresh_token: w.refresh, expires_in: 3600 }); }
      if (o.method === 'DELETE') return new Response(null, { status: 204 });
      if (o.headers.Authorization !== 'Bearer ' + w.access) return J({}, 401); const at = +new URL(url).searchParams.get('nextToken') || 0; if (w.slow && at === w.slow) { w.slow = 0; return J({}, 429); } if (url.includes('limit=25')) return J({ records: Array.from({ length: 25 }, (_, i) => ({ id: 's' + (at * 25 + i), cycle_id: at * 25 + i, start: '2026-01-01T00:00:00Z' })), next_token: at < 5 ? String(at + 1) : '' }); return J({ records: DATA[url.includes('recovery') ? 'recovery' : url.includes('cycle') ? 'cycle' : url.includes('workout') ? 'workout' : 'sleep'] });
    };
    new Function('Deno', 'fetch', src)({ env: { get: k => w.env[k] }, serve: h => { handler = h; } }, fetch);
    w.ask = async (body, who = 'good') => (await handler(new Request('https://fn/whoop', { method: 'POST', headers: { Authorization: 'Bearer ' + who }, body: JSON.stringify(body) }))).json(); w.cron = async key => { const r = await handler(new Request('https://fn/whoop', { method: 'POST', headers: { 'x-forge-cron': key }, body: '{"do":"hourly"}' })); return [r.status, await r.json()]; }; return w;
  };
  const connect = async w => { const { url } = await w.ask({ do: 'start', redirect: 'https://me.test/forge/' }); const u = new URL(url); expect(u.searchParams.get('scope')).toContain('offline'); expect(url).not.toContain('shh'); return w.ask({ do: 'finish', code: 'c1', state: u.searchParams.get('state') }); };

  test('server: connects, never returns a token, refuses strangers and wrong states', async () => {
    const w = server(); expect(await w.ask({ do: 'data' }, 'bad')).toEqual({ error: 'signin' }); expect(await w.ask({ do: 'data' })).toEqual({ connected: false });
    await w.ask({ do: 'start', redirect: 'https://me.test/forge/' }); expect(await w.ask({ do: 'finish', code: 'c1', state: 'forged' })).toEqual({ error: 'expired' });
    expect(await connect(w)).toEqual({ connected: true }); const d = await w.ask({ do: 'data' }); expect(d.recovery).toHaveLength(3); expect(JSON.stringify(d)).not.toMatch(/"(access|refresh)|shh/);
    expect(await w.ask({ do: 'disconnect' })).toEqual({ connected: false }); expect(w.row).toBeNull(); expect(w.sent.some(u => u.endsWith('/user/access'))).toBe(true);
    w.env.WHOOP_CLIENT_SECRET = ''; expect(await w.ask({ do: 'data' })).toEqual({ error: 'secrets' });
  });

  test('server: keys saved without WHOOP_ in front, or with a stray space, still work', async () => {
    const w = server(); delete w.env.WHOOP_CLIENT_ID; delete w.env.WHOOP_CLIENT_SECRET; w.env.CLIENT_ID = 'cid '; w.env.CLIENT_SECRET = ' shh\n'; expect(new URL((await w.ask({ do: 'start', redirect: 'https://me.test/forge/' })).url).searchParams.get('client_id')).toBe('cid');
    expect((await w.ask({ do: 'finish', code: 'c1', state: w.row.state })).connected).toBe(true); w.env.CLIENT_SECRET = ''; expect(await w.ask({ do: 'data' })).toEqual({ error: 'secrets' });
  });

  test('server: renews an expired sign-in, also when two devices ask at once', async () => {
    const w = server(); await connect(w); w.row.expires_at = '2020-01-01T00:00:00Z'; const both = await Promise.all([w.ask({ do: 'data' }), w.ask({ do: 'data' })]); expect(both.map(b => b.connected)).toEqual([true, true]);
    w.access = 'revoked-early'; expect((await w.ask({ do: 'data' })).connected).toBe(true);
    w.row.expires_at = '2020-01-01T00:00:00Z'; w.refresh = 'gone'; expect(await w.ask({ do: 'data' })).toEqual({ connected: false, again: true });
  });

  test('server: the hourly job saves new scores, renews the sign-in, and refuses a wrong key', async () => {
    const w = server(); expect(await w.cron('cronkey')).toEqual([200, { saved: 0, failed: 0 }]); await connect(w); w.sent.length = 0;
    expect(await w.cron('guess')).toEqual([401, { error: 'signin' }]); expect(w.sent.some(u => u.includes('whoop.com'))).toBe(false); expect(Object.keys(w.hist)).toHaveLength(0);
    w.access = 'gone'; const [code, r] = await w.cron('cronkey'); expect(code).toBe(200); expect(r.failed).toBe(0); expect(r.saved).toBeGreaterThan(0); expect(Object.keys(r)).toEqual(['saved', 'failed']);
    expect(w.sent.filter(u => u.includes('limit=25')).every(u => u.includes('start='))).toBe(true); expect([...new Set(Object.values(w.hist).map(x => x.kind))].sort()).toEqual(['cycle', 'recovery', 'sleep', 'workout']);
  });

  test('server: copies the whole history in pages, waits when WHOOP says slow down', async () => {
    const w = server(); await connect(w); w.slow = 2; const a = await w.ask({ do: 'pull', kind: 'sleep' }); expect(a).toEqual({ connected: true, saved: 50, next: '2', wait: true });
    const b = await w.ask({ do: 'pull', kind: 'sleep', next: a.next }); expect(b).toEqual({ connected: true, saved: 100, next: '' }); expect(Object.keys(w.hist)).toHaveLength(150); expect(await w.ask({ do: 'pull', kind: 'constructor' })).toEqual({ error: 'unknown' });
    await w.ask({ do: 'pull', kind: 'recovery', since: '2026-01-01T00:00:00Z' }); expect(w.sent.some(u => u.includes('start=2026-01-01'))).toBe(true); expect(w.hist.recovery0).toBeTruthy(); await w.ask({ do: 'disconnect' }); expect(Object.keys(w.hist).length).toBeGreaterThan(150);
  });

  const fake = (page, cfg) => page.addInitScript(([D, cfg]) => {
    if (!localStorage.getItem('forge_cloud_config')) localStorage.setItem('forge_cloud_config', JSON.stringify(cfg)); window.asked = []; localStorage.setItem('forge_welcomed', '1');
    const none = { data: [], error: null }, t = () => { const q = { select: () => q, gte: () => q, order: () => q, range: async () => none, upsert: async () => none, then: f => f(none) }; return q; };
    const invoke = async (n, { body }) => { window.asked.push(body); const m = localStorage.getItem('wh') || 'off'; if (m === 'missing') return { error: { context: { status: 404 } } }; if (body.do === 'finish') { localStorage.setItem('wh', 'on'); return { data: { connected: true } }; } if (body.do === 'pull') return { data: { connected: true, saved: 7, next: '' } }; if (body.do === 'disconnect') { localStorage.setItem('wh', 'off'); return { data: { connected: false } }; } return { data: m === 'on' ? { connected: true, ...D } : { connected: false } }; };
    const api = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.test' } } } }) }, from: t, functions: { invoke }, storage: { from: () => ({}) } }) }; Object.defineProperty(window, 'supabase', { get: () => api, set() {}, configurable: true });
  }, [DATA, cfg]);
  const cfg = { supabaseUrl: 'https://x.test', supabaseKey: 'k'.repeat(30) }, go = async (page, u) => { await page.goto(u); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 }); };

  test('page: comes back from WHOOP, shows scores, wipes the old secret, disconnect asks twice', async ({ page }) => {
    const errors = trackErrors(page); await fake(page, { ...cfg, whoopClientSecret: 'old', whoopToken: 'old' }); await go(page, './#whoop'); const g = page.locator('#fxWhoopGrid'); await expect(g).toContainText('Connect WHOOP');
    await page.evaluate(() => localStorage.setItem('forge_whoop_wait', '1')); await go(page, './?code=c1&state=s1'); await expect(g).toContainText('71%'); await expect(g).toContainText('Recovered'); await expect(g).toContainText('83%'); await expect(g).toContainText('12.3'); await expect(g.locator('.wh-days li')).toHaveCount(3); await expect(g).toContainText('Weightlifting'); await expect(g).toContainText('65 min'); await expect(g).toContainText('saved in your private database'); expect(await page.evaluate(() => window.asked.filter(a => a.do === 'pull').map(a => a.kind))).toEqual(['recovery', 'cycle', 'sleep', 'workout']);
    expect(page.url()).not.toContain('code='); expect(await page.evaluate(() => window.asked[0])).toEqual({ do: 'finish', code: 'c1', state: 's1' }); expect(await page.evaluate(() => localStorage.getItem('forge_cloud_config'))).not.toContain('old'); await noHorizontalScroll(page);
    await g.locator('[data-whoop="out"]').click(); await expect(g).toContainText('71%'); await g.locator('[data-whoop="out"]').click(); await expect(g).toContainText('Connect WHOOP'); expect(errors).toEqual([]);
  });

  test('Today shows the ring with fresh numbers, and tapping it opens everything', async ({ page }) => {
    const errors = trackErrors(page); await fake(page, cfg); await page.addInitScript(() => localStorage.setItem('wh', 'on')); await go(page, './'); const c = page.locator('#fxWhoop'); await expect(c).toContainText('71%'); await expect(c).toContainText('12.3 of 21'); await expect(c).toContainText('7h 30m'); await expect(c).toContainText('Updated now'); await expect(c.locator('.wh-ring .ar')).toHaveCount(3);
    await page.evaluate(() => { location.hash = 'train'; }); await page.locator('[data-pick="upper-a"]').first().click(); await expect(page.locator('#fxLifts .fx-ready')).toContainText('Push, recovery 71%'); await page.evaluate(() => { location.hash = 'today'; }); await expect(c.locator('.wh-card')).toBeVisible();
    await c.locator('.wh-card').click(); const g = page.locator('#fxWhoopGrid'); await expect(g).toBeVisible(); await expect(g).toContainText('Blood oxygen'); await page.locator('[data-whmetric="hrv"]').click(); await expect(page.locator('[data-whmetric="hrv"]')).toHaveAttribute('aria-pressed', 'true'); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('today\'s recovery is found when WHOOP lists old scores first', async ({ page }) => {
    await fake(page, cfg); await page.addInitScript(([d0, d1, d9, D]) => {
      localStorage.setItem('wh', 'on'); const rec = (id, d, v) => ({ cycle_id: id, created_at: d + 'T03:00:00Z', score_state: 'SCORED', score: { recovery_score: v, hrv_rmssd_milli: 37, resting_heart_rate: 62 } }), cyc = (id, d) => ({ ...D.cycle[0], id, start: d + 'T00:00:00Z' }); let pulled = false;
      const rows = () => ({ data: pulled ? [rec(-9, d1, 56), rec(-5, d0, 73)].map(x => ({ kind: 'recovery', at: x.created_at, data: x })) : [], error: null }), q = { select: () => q, gte: () => q, order: () => q, range: async () => rows(), upsert: async () => rows(), then: f => f({ data: [], error: null }) };
      const invoke = async (n, { body }) => { if (body.do === 'pull') { if (body.kind === 'recovery') pulled = true; return { data: { connected: true, saved: 1, next: '' } }; } return { data: { ...D, connected: true, recovery: [rec(2032, d9, 34)], cycle: [cyc(2032, d9), cyc(-9, d1), cyc(-5, d0)] } }; };
      const api = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.test' } } } }) }, from: () => q, functions: { invoke }, storage: { from: () => ({}) } }) }; Object.defineProperty(window, 'supabase', { get: () => api, set() {}, configurable: true });
    }, [day(0), day(-1), day(-9), DATA]);
    await go(page, './'); const c = page.locator('#fxWhoop'); await expect(c).toContainText('73%'); await expect(c).toContainText('Recovered'); await expect(c).not.toContainText('34%'); await expect(c).not.toContainText('Last score');
  });

  test('Today without WHOOP offers to connect it', async ({ page }) => { await go(page, './'); await expect(page.locator('#fxWhoop')).toContainText(/Connect your WHOOP|Sign in to see your WHOOP/); await noHorizontalScroll(page); });

  test('the FORGE database is built in, can be replaced, and stays off once turned off', async ({ page }) => {
    await go(page, './'); const at = () => page.evaluate(() => window.forgeStore.config().supabaseUrl || ''); expect(await at()).toContain('pmrcgctoriuysqfsmnjd'); expect(await page.evaluate(() => window.forgeStore.config().supabaseKey)).toMatch(/^sb_publishable_/);
    await page.evaluate(() => window.forgeStore.disconnect()); await page.reload(); expect(await at()).toBe('');
    await page.evaluate(() => window.forgeStore.connect('https://mine.supabase.co', 'k'.repeat(30))); expect(await at()).toBe('https://mine.supabase.co');
  });

  test('page: without a server it explains the setup', async ({ page }) => {
    await go(page, './#whoop'); await expect(page.locator('#fxWhoopGrid')).toContainText('Sign in to your database first');
    await fake(page, cfg); await page.evaluate(() => { localStorage.setItem('wh', 'missing'); localStorage.removeItem('forge_cloud_config'); }); await page.reload(); await expect(page.locator('#fxWhoopGrid .fx-num li')).toHaveCount(5); await noHorizontalScroll(page);
    expect((await page.request.get('./supabase/functions/whoop/index.ts')).ok()).toBe(true);
  });
});

test.describe('Weekly report', () => {
  /* the clock is set, so the week never depends on the day the test runs: 2026-12-27 is a Sunday, 12-23 a Wednesday */
  const at = async (page, date, store, hash = '#progress') => { await fake(page, 'install', { time: new Date(date + 'T10:00:00') }); await open(page, hash, store); };
  const lift = (date, w, r = '6,6', exercise = BENCH) => ({ date, session: 'Upper A (Push)', exercise, weight: w, sets: 2, reps: r, id: date + exercise });
  const days = (from, n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['2026-12-' + (from + i), f(i)]));
  const all = { meals: [0, 1, 2, 3, 4, 5, 6], water: 6 }, good = { workout: [14, 15, 17, 18, 21, 22, 24, 25].map(d => lift('2026-12-' + d, d < 20 ? 80 : 82.5)), body: [14, 16, 21, 23].map(d => ({ date: '2026-12-' + d, weight: d < 20 ? 105 : 104.4 })), fuel: days(21, 6, () => all), whoop_days: { slept: days(21, 7, () => 7.5), need: days(21, 7, () => 7.8), rec: days(21, 7, () => 60) } };

  test('Sunday: sums up this week, right numbers, on Today too', async ({ page }) => {
    const errors = trackErrors(page); await at(page, '2026-12-27', good); const g = page.locator('#fxReport');
    await expect(g).toContainText('21 Dec to 27 Dec'); await expect(g).toContainText('4 of 5'); await expect(g).toContainText('−0.6 kg'); await expect(g).toContainText('1 up'); await expect(g).toContainText('+3 kg'); await expect(g).toContainText('New best'); await expect(g).toContainText('6 days logged'); await expect(g).toContainText('7h 30m'); await expect(g).toContainText('Recovery 60%'); await expect(g).toContainText('Nothing to fix'); await noHorizontalScroll(page);
    await page.evaluate(() => { location.hash = 'today'; }); await expect(page.locator('#fxReportToday')).toContainText('Nothing to fix'); await page.locator('#fxReportToday [data-go]').click(); await expect(g).toBeVisible(); expect(errors).toEqual([]);
  });

  test('midweek: shows the last full week, and leaves Today alone', async ({ page }) => {
    await at(page, '2026-12-23', good); await expect(page.locator('#fxReport')).toContainText('14 Dec to 20 Dec'); await expect(page.locator('#fxReport')).toContainText('105 kg');
    await page.evaluate(() => { location.hash = 'today'; }); await expect(page.locator('#fxPlan')).toBeVisible(); await expect(page.locator('#fxReportToday')).toBeHidden();
  });

  test('picks the biggest gap as the one thing to fix', async ({ page }) => {
    const fixOf = async s => { await page.evaluate(s => { for (const k in s) localStorage.setItem('forge_' + k, JSON.stringify(s[k])); }, { ...good, ...s }); await page.reload(); return page.locator('#fxReport .wk-fix'); };
    await at(page, '2026-12-27', good); await expect(await fixOf({ whoop_days: { slept: days(21, 7, () => 5), need: days(21, 7, () => 8) } })).toContainText('Go to bed 60 minutes earlier');
    await expect(await fixOf({ fuel: days(21, 6, () => ({ meals: [0], water: 1 })) })).toContainText('Eat more protein'); await expect(await fixOf({ workout: good.workout.slice(0, 5) })).toContainText('You trained 1 of 5 days');
    await expect(await fixOf({ fuel: days(21, 2, () => all) })).toContainText('Food was logged on 2 days'); await expect(await fixOf({ body: [14, 16, 21, 23].map(d => ({ date: '2026-12-' + d, weight: d < 20 ? 105 : 103 })) })).toContainText('Slow the weight loss');
  });

  test('today\'s unfinished food is left out, and an empty week says so', async ({ page }) => {
    await at(page, '2026-12-27', { fuel: days(26, 2, i => i ? { meals: [0], water: 0 } : all) }); await expect(page.locator('#fxReport')).toContainText('1 day logged');
    await page.evaluate(() => localStorage.setItem('forge_fuel', '{}')); await page.reload(); await expect(page.locator('#fxReport')).toContainText('Nothing logged that week'); await page.evaluate(() => { location.hash = 'today'; }); await expect(page.locator('#fxPlan')).toBeVisible(); await expect(page.locator('#fxReportToday')).toBeHidden();
  });

  test('sleep comes from the WHOOP history in the private database, and goes when WHOOP is disconnected', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('forge_cloud_config', JSON.stringify({ supabaseUrl: 'https://x.test', supabaseKey: 'k'.repeat(30) })); let on = true;
      const rows = ['24', '25', '26', '27'].map(d => ({ kind: 'sleep', at: `2026-12-${d}T01:00:00Z`, data: { nap: false, score_state: 'SCORED', end: `2026-12-${d}T06:00:00`, score: { stage_summary: { total_slow_wave_sleep_time_milli: 72e5, total_rem_sleep_time_milli: 72e5, total_light_sleep_time_milli: 72e5 }, sleep_needed: { baseline_milli: 288e5 } } } }));
      const q = { select: () => q, gte: () => q, order: () => q, range: async () => ({ data: rows, error: null }), upsert: async () => ({ data: [], error: null }), then: f => f({ data: [], error: null }) }, invoke = async (n, { body }) => { if (body.do === 'disconnect') on = false; return { data: on ? { connected: true, recovery: [], cycle: [], sleep: [], workout: [], saved: 0, next: '' } : { connected: false } }; };
      const api = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'a@b.test' } } } }) }, from: () => q, functions: { invoke }, storage: { from: () => ({}) } }) }; Object.defineProperty(window, 'supabase', { get: () => api, set() {}, configurable: true });
    });
    await at(page, '2026-12-27', {}); await expect(page.locator('#fxReport')).toContainText('6h 00m'); await expect(page.locator('#fxReport')).toContainText('needed 8h 00m');
    await page.evaluate(() => { location.hash = 'whoop'; }); const o = page.locator('[data-whoop="out"]'); await o.click(); await o.click(); await expect(page.locator('#fxWhoopGrid')).toContainText('Connect WHOOP'); expect(await stored(page, 'whoop_days')).toBeNull();
  });
});

test.describe('Layout', () => {
  test('no text overlaps or leaves the screen on any tab', async ({ page, isMobile }) => {
    test.setTimeout(90000); await open(page, '', { whoop: { v: 2, at: Date.now(), work: [], days: [], rec: { v: 50, hrv: 40, rhr: 60, day: day(0) }, strain: null, sleep: null }, body: Array.from({ length: 12 }, (_, i) => ({ date: day(-i), weight: 105 + i / 10 })), workout: bench([6, 6, 5]), fuel: { [day(0)]: { meals: [0], water: 3, extra: [{ id: 'x', n: 'Chicken biryani with extra raita and salan', q: '1 full plate, about 450 g', kcal: 900, p: 40, c: 90, f: 30 }] } } });
    for (const w of isMobile ? [320, 360, 430] : [1280]) { await page.setViewportSize({ width: w, height: 780 }); for (const v of ['today', 'train', 'fuel', 'progress', 'health', 'more', 'plan', 'waist', 'sync', 'whoop', 'log']) {
      await page.evaluate(v => { location.hash = v; }, v); await page.waitForTimeout(650);
      const bad = await page.evaluate(() => { const T = [], out = [], k = document.createTreeWalker(document.querySelector('main'), 4); while (k.nextNode()) { const e = k.currentNode.parentElement, s = getComputedStyle(e); if (!k.currentNode.data.trim() || !e.offsetParent || s.visibility === 'hidden' || e.closest('option, select, svg, [aria-hidden="true"], details:not([open]) > :not(summary)')) continue; const r = document.createRange(); r.selectNodeContents(k.currentNode); for (const q of r.getClientRects()) if (q.width > 2 && q.height > 4) T.push([e, k.currentNode.data.trim().slice(0, 24), q.left, q.right, q.top + q.height * .22, q.bottom - q.height * .22]); }
        T.forEach((a, i) => { if (a[3] > innerWidth + 1 || a[2] < -1) out.push('off: ' + a[1]); for (let j = i + 1; j < T.length; j++) { const b = T[j]; if (a[0] !== b[0] && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 3 && Math.min(a[5], b[5]) - Math.max(a[4], b[4]) > 3) out.push(a[1] + ' / ' + b[1]); } }); return out; });
      expect(bad, v + ' at ' + w).toEqual([]);
    } }
  });
});

test.describe('Calorie target', () => {
  /* three trained weeks, then a weigh-in every other day and food every day. per: kilos a week, meals: which were ticked */
  const make = (per, { meals = [0, 1, 2], extra = 0, food = 14, weigh = 21, program } = {}) => ({ workout: [-21, -14, -7].map((n, i) => ({ ...bench([6, 6])[0], date: day(n), id: i + 1 })), ...(program ? { program } : {}),
    body: Array.from({ length: Math.ceil(weigh / 2) }, (_, i) => ({ id: i + 1, date: day(-2 * i), weight: +(105 + per * -2 * i / 7 + (i % 2 ? .3 : -.3)).toFixed(1) })), fuel: Object.fromEntries(Array.from({ length: food }, (_, i) => [day(-1 - i), { meals, water: 0, ...(extra ? { extra: [{ id: 'e', n: 'Biryani', q: '', kcal: extra, p: 0, c: 0, f: 0 }] } : {}) }])) });
  const card = page => page.locator('#fxTune');

  test('too slow: suggests one step, changes nothing until approved, then meals, totals and Coach follow', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#fuel', make(-.1)); await expect(card(page)).toContainText('Try 2,230 kcal'); await expect(card(page)).toContainText('Leave out the rotte at lunch'); expect(await stored(page, 'program')).toBeNull(); await expect(page.locator('#fxFuelHero h1')).toHaveText('2,380'); await noHorizontalScroll(page);
    await page.locator('#fxNav [data-go="today"]').last().click(); await page.locator('.tn-tip[data-to="fxTune"]').click(); await expect(card(page)).toBeInViewport();
    await page.locator('[data-tune="yes"]').click(); await expect(page.locator('#fxFuelHero h1')).toHaveText('2,230'); await expect(page.locator('#fxKcal')).toHaveText('2,230'); await expect(card(page)).toContainText('Still learning');
    await page.locator('[data-mealinfo="1"]').click(); await expect(page.locator('#fxMeals .mx.open .fx-dots')).not.toContainText('rotte'); await expect(page.locator('#fxMeals')).toContainText('715 kcal');
    const N = await page.evaluate(() => { const n = window.forgeTune.target(0), k = re => n.meals.reduce((s, m) => s + +m.macros.match(re)[1], 0); return [n.cal, k(/(\d+)\s*kcal/), n.carbs, k(/C:\s*(\d+)/), n.protein, k(/P:\s*(\d+)/), window.forgeUI.coachData().food.target]; }); expect(N[0]).toBe(N[1]); expect(N[2]).toBe(N[3]); expect(N[4]).toBe(N[5]); expect(N[6]).toContain('2230 kcal');
    await page.reload(); await expect(page.locator('#forgeLoader')).toHaveCount(0, { timeout: 6000 }); await expect(page.locator('#fxFuelHero h1')).toHaveText('2,230'); await page.locator('[data-tune="back"]').click(); await expect(page.locator('#fxFuelHero h1')).toHaveText('2,380'); expect(errors).toEqual([]);
  });

  test('every step in every phase keeps meals equal to the target', async ({ page }) => {
    await open(page, '#fuel'); const bad = await page.evaluate(d => { const out = []; for (let ph = 0; ph < 7; ph++) for (const s of [-300, -150, 0, 150, 300]) { localStorage.setItem('forge_program', JSON.stringify({ eat: [{ ph, d: s, at: d, t: 1 }] })); const n = window.forgeTune.target(ph), b = window.forgeAPI.NUTRITION['p' + (ph + 1)], k = re => n.meals.reduce((t, m) => t + +m.macros.match(re)[1], 0), same = JSON.stringify(n.meals.map(m => m.desc)) === JSON.stringify(b.meals.map(m => m.desc)); if (n.cal !== b.cal + s || k(/(\d+)\s*kcal/) !== n.cal || k(/C:\s*(\d+)/) !== n.carbs || same !== (s === 0)) out.push([ph, s]); } return out; }, day(0)); expect(bad).toEqual([]);
  });

  for (const [name, per, o, want] of [['on plan', -.75, {}, 'On track'], ['too fast', -1.6, {}, 'Try 2,530 kcal'], ['slow but eating over', -.1, { extra: 500 }, 'Hit this target first'], ['slow but barely logged', -.1, { meals: [0] }, 'Log everything first'], ['fast because he eats too little', -1.6, { meals: [0, 1], extra: 300 }, 'Eat the full target first'], ['too few food days', -.1, { food: 5 }, '5 of 10'], ['too few weigh-ins', -.1, { weigh: 6 }, '3 of 5']])
    test(`${name}: ${want}`, async ({ page }) => { await open(page, '#fuel', make(per, o)); await expect(card(page)).toContainText(want); if (!/^Try/.test(want)) await expect(page.locator('[data-tune="yes"]')).toHaveCount(0); });

  test('Not now waits a week, and the step stops at 300 kcal', async ({ page }) => {
    await open(page, '#fuel', make(-.1)); await page.locator('[data-tune="no"]').click(); await expect(card(page)).toContainText('Left as it is'); await page.evaluate(d => localStorage.setItem('forge_eat_skip', JSON.stringify(d)), day(-7)); await page.reload(); await expect(card(page)).toContainText('Try 2,230');
    await page.evaluate(d => localStorage.setItem('forge_program', JSON.stringify({ eat: [{ ph: 0, d: -300, at: d, t: 1 }] })), day(-20)); await page.reload(); await expect(card(page)).toContainText('Time to ask someone');
  });
});

test.describe('Blood tests', () => {
  const rep = (n, ago, v, u = 'mg/dL', hi = 7.2) => ({ id: 'r' + ago + n.replace(/\W/g, ''), type: 'report', date: day(-ago), files: [], title: 'Blood test', kind: 'Blood test', from: '', notes: '', values: [{ n, v, u, lo: 3.5, hi }] });

  test('type a whole test: only filled rows are saved, wrong numbers are explained, results chart', async ({ page }) => {
    const errors = trackErrors(page); await open(page, '#health', { health: [rep('Uric acid', 90, 8.1)] }); await page.locator('#hxTrend [data-hx="labs"]').click(); const row = n => page.locator('.lb-row', { hasText: n });
    await page.locator('#fxSheet .fx-go.wide').click(); await expect(page.locator('#lbErr')).toContainText('at least one');
    await row('Uric acid').locator('input').first().fill('6,9'); await expect(row('Uric acid').locator('[name^=hi]')).toHaveValue('7.2'); await row('HbA1c').locator('input').first().fill('abc'); await page.locator('#fxSheet .fx-go.wide').click(); await expect(page.locator('#lbErr')).toContainText('HbA1c'); await noHorizontalScroll(page);
    await row('HbA1c').locator('input').first().fill('5.4'); await page.locator('#fxSheet .fx-go.wide').click(); await expect(page.locator('#fxSheet')).toBeHidden(); const h = await stored(page, 'health'); expect(h).toHaveLength(2); expect(h[1].values.map(v => [v.n, v.v, v.hi])).toEqual([['Uric acid', 6.9, 7.2], ['HbA1c', 5.4, null]]);
    await expect(page.locator('#hxNow')).toContainText('In range'); await expect(page.locator('#hxNow')).toContainText('Down 1.2'); await expect(page.locator('#hxChart svg')).toBeVisible(); await page.locator('[data-hx="test"][data-n="HbA1c"]').click(); await expect(page.locator('#hxNow')).toContainText('5.4 %'); await noHorizontalScroll(page); expect(errors).toEqual([]);
  });

  test('values in another unit are never joined into one line', async ({ page }) => {
    await open(page, '#health', { health: [rep('Fasting glucose', 200, 5.6, 'mmol/L', 6), rep('fasting glucose', 100, 101, 'mg/dL', 100), rep('Fasting glucose', 5, 95, 'mg/dL', 100)] }); await expect(page.locator('#hxChart')).toContainText('Upper limit 100'); await expect(page.locator('#hxNow')).toContainText('Down 6'); await expect(page.locator('#hxNow')).toContainText('In range'); await expect(page.locator('#hxChart svg circle.raw')).toHaveCount(0); await expect(page.locator('.hx-tests')).toHaveCount(0);
  });
});
