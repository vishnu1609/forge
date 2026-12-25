/* A baseline picture for every lift in all 4 phases: lower, stretch, lift, squeeze. A broken pose, a missing limb or a lost machine fails the build.
   Drawn by Chrome's software renderer, so a Mac and a Linux build server draw the same picture. After a wanted change: npm run baselines, look at them, commit. */
const { test, expect } = require('@playwright/test'), { until } = require('../time'); const PHASES = [.5, 1, .25, 0];
let page; test.setTimeout(120000);
test.beforeAll(async ({ browser }) => { test.setTimeout(120000); page = await (await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL })).newPage(); await page.addInitScript(() => localStorage.setItem('forge_welcomed', '1')); await page.goto('./#log'); await until(page, () => !!(window.forgeStarted && window.forgeAthlete)); });
test.afterAll(async () => { await page.context().close(); });
const draw = (name, bad) => page.evaluate(async ([name, P, bad]) => {
  const W = 150, H = 180, A = window.forgeAthlete, ex = window.forgeEx[name.toLowerCase()] || { name, groups: [] }, c = document.createElement('canvas'); c.width = W * 4; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#17171b'; x.fillRect(0, 0, W * 4, H);
  for (let i = 0; i < 4; i++) { const t = document.createElement('canvas'); t.width = W; t.height = H; let ok = false; for (let n = 0; n < 200 && !ok; n++) { if (A.failed()) throw new Error('no graphics'); ok = A.draw(t.getContext('2d'), W, H, bad ? { ...ex, name: bad } : ex, { k: P[i], K: [.11, .67, .84], K2: [1, .18, .47], work: 1, spin: 0, pad: 1 }); if (!ok) await new Promise(r => setTimeout(r, 50)); } x.drawImage(t, i * W, 0); }
  return c.toDataURL('image/png').split(',')[1];
}, [name, PHASES, bad]);
const LIFTS = require('./lifts.json'), fs = require('fs'), POSES = require('path').join(__dirname, 'poses.json');
test('every joint of every lift is where it was, to one hundredth of his height', async ({}, info) => {
  const now = await page.evaluate(([L, P]) => Object.fromEntries(L.map(n => { const K = window.forgeAthlete.kit, mv = K.moveFor(n); return [n, P.map(k => K.skeleton(mv, k, 0).J.map(j => j.map(v => +v.toFixed(3))))]; })), [LIFTS, PHASES]);
  if (info.config.updateSnapshots === 'all') fs.writeFileSync(POSES, JSON.stringify(now).replace(/\]\]\],/g, ']]],\n') + '\n'); const was = JSON.parse(fs.readFileSync(POSES, 'utf8')), off = [];
  for (const n of LIFTS) PHASES.forEach((k, i) => { const d = Math.max(...now[n][i].map((j, q) => Math.hypot(...j.map((v, a) => v - was[n][i][q][a])))); if (!(d < .01)) off.push(`${n}, ${['lower', 'stretch', 'lift', 'squeeze'][i]}: ${d.toFixed(3)}`); }); expect(off).toEqual([]);
});
test('the list below covers every lift in the app', async () => { expect(await page.evaluate(() => [...new Set(Object.values(window.forgeEx).map(e => e.name))].sort())).toEqual(LIFTS); });
for (const n of LIFTS) test(n, async () => { expect(Buffer.from(await draw(n), 'base64')).toMatchSnapshot(n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png', { threshold: .2, maxDiffPixelRatio: .002 }); });
