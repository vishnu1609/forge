/* FORGE barcode scan. The camera picture is read on the phone and never leaves it.
   Only the barcode number goes to Open Food Facts, a free public food database. Products typed in by hand are remembered on this phone. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, $ = s => document.querySelector(s), esc = s => U().esc(s);

/* ───────── reading the bars: EAN-13, UPC-A and EAN-8 ───────── */
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), G = L.map(p => [...p].reverse());
const FIRST = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const valid = c => /^(\d{8}|\d{13})$/.test(c) && [...c].reverse().reduce((s, d, i) => s + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
const upc = c => c.length === 12 ? '0' + c : c;
function digit(r, i, both, fat) {
  const w = r[i] + r[i + 1] + r[i + 2] + r[i + 3]; let best = null, e = .62;
  for (const [set, P] of both ? [['L', L], ['G', G]] : [['L', L]]) for (let d = 0; d < 10; d++) { let s = 0; for (let k = 0; k < 4; k++) s += Math.abs((r[i + k] + (k % 2 ? -fat : fat)) * 7 / w - P[d][k]); if (s < e * 2) { e = s / 2; best = { d, set, w }; } }
  return best;
}
const even = (r, i, n, m) => { for (let k = 0; k < n; k++) if (r[i + k] < m * .45 || r[i + k] > m * 1.75) return false; return true; };
/* r: widths of bars and gaps, starting with a gap */
function runs(r) {
  for (let i = 1; i + 42 < r.length; i += 2) {
    const m = (r[i] + r[i + 1] + r[i + 2]) / 3; if (r[i - 1] < m * 5 || !even(r, i, 3, m)) continue; const fat = ((r[i] + r[i + 2]) / 2 - r[i + 1]) / 2;
    for (const n of [6, 4]) {
      const end = i + 3 + n * 4 + 5 + n * 4; if (end + 2 >= r.length || !even(r, i + 3 + n * 4, 5, m) || !even(r, end, 3, m)) continue; let a = '', par = '', ok = true;
      for (let k = 0; k < n * 2 && ok; k++) { const q = digit(r, i + 3 + k * 4 + (k >= n ? 5 : 0), n === 6 && k < n, k < n ? fat : -fat); if (!q || Math.abs(q.w / 7 - m) > m * .4) ok = false; else { a += q.d; if (k < n) par += q.set; } }
      if (!ok) continue; const c = n === 6 ? FIRST.indexOf(par) + a : a; if (valid(c)) return c;
    }
  }
  return null;
}
function row(g, o, n, step, side, R, soft) {
  /* three neighbouring lines averaged, then each point is compared with the light around it, so noise, shadows and glare matter less */
  const v = new Float32Array(n), at = (i, k) => g[o + i * step + k * side] || 0; for (let i = 0; i < n; i++) v[i] = (at(i, -2) + at(i, 0) + at(i, 2)) / 3;
  if (soft) { let a = v[0]; for (let i = 1; i < n - 1; i++) { const b = v[i]; v[i] = (a + 2 * b + v[i + 1]) / 4; a = b; } }
  /* halfway between the darkest and brightest nearby */
  const mid = new Float32Array(n), B = 8, m = Math.ceil(n / B), mn = new Float32Array(m).fill(999), mx = new Float32Array(m); for (let i = 0; i < n; i++) { const k = i / B | 0; if (v[i] < mn[k]) mn[k] = v[i]; if (v[i] > mx[k]) mx[k] = v[i]; }
  const K = Math.round(R / B), cen = []; for (let k = 0; k < m; k++) { let a = 999, b = 0; for (let q = Math.max(0, k - K); q <= Math.min(m - 1, k + K); q++) { a = Math.min(a, mn[q]); b = Math.max(b, mx[q]); } cen.push((a + b) / 2); } for (let i = 0; i < n; i++) { const f = Math.max(0, Math.min(m - 1.001, i / B - .5)), k = f | 0; mid[i] = cen[k] + (cen[Math.min(m - 1, k + 1)] - cen[k]) * (f - k); }
  /* an edge needs real contrast to count, and sits where the line crossed its surroundings, measured to a fraction of a pixel */
  let hi = 0, lo = 255; for (let i = 0; i < n; i += 3) { if (v[i] > hi) hi = v[i]; if (v[i] < lo) lo = v[i]; } const need = Math.max(4, (hi - lo) * .06);
  const r = []; let dark = false, from = 0, was = 0, down = 0, up = 0;
  for (let i = 0; i < n; i++) {
    const q = v[i] - mid[i]; if (i && was >= 0 && q < 0) down = i - 1 + was / (was - q); if (i && was <= 0 && q > 0) up = i - 1 + was / (was - q); was = q;
    if (dark ? q > need : q < -need) { const t = Math.max(from + .2, dark ? up : down); r.push(t - from); from = t; dark = !dark; }
  }
  r.push(n - from + R); r[0] += R; return r;
}
function decode(img) {
  const { width: w, height: h, data: d } = img, g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  const hit = {}, read = r => { let c = runs(r); if (!c) { if (r.length % 2 === 0) r.push(20); c = runs(r.reverse()); } return c; }, look = (o, n, s) => { const side = s === 1 ? w : 1; let c = null; for (const [R, soft] of [[40, 0], [24, 0], [40, 1], [72, 1]]) if ((c = read(row(g, o, n, s, side, R, soft)))) break; if (c) { hit[c] = (hit[c] || 0) + 1; return hit[c] > 1 ? c : null; } return null; };
  for (let k = 1; k < 24; k++) { const y = Math.round(h * (.5 + (k % 2 ? 1 : -1) * (k >> 1) / 26)), c = look(y * w, w, 1); if (c) return c; }
  for (let k = 1; k < 16; k++) { const x = Math.round(w * (.5 + (k % 2 ? 1 : -1) * (k >> 1) / 20)), c = look(x, h, w); if (c) return c; }
  return null;
}

/* ───────── product ───────── */
const n0 = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return n >= 0 && n < 1e4 ? n : 0; };
const mine = () => D().get('foods', {});
async function lookup(code) {
  const own = mine()[code]; if (own) return { ...own, code, own: true };
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,nutriments,serving_quantity`, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 404) return null; if (!r.ok) throw new Error('down');
    const j = await r.json(), p = j && j.product; if (!p) return null; const q = p.nutriments || {}, kcal = n0(q['energy-kcal_100g']) || n0(q['energy_100g']) / 4.184; if (!kcal && !n0(q.proteins_100g) && !n0(q.carbohydrates_100g)) return { code, n: String(p.product_name || '').slice(0, 60), blank: true };
    const brand = String(p.brands || '').split(',')[0].trim(), name = String(p.product_name || '').trim(); return { code, n: ((brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand + ' ' : '') + (name || 'Packaged food')).trim().slice(0, 60), kcal, p: n0(q.proteins_100g), c: n0(q.carbohydrates_100g), f: n0(q.fat_100g), serve: Math.min(2000, n0(p.serving_quantity)) };
  } finally { clearTimeout(t); }
}

/* ───────── camera ───────── */
let stream = null, loop = 0, item = null, session = 0;
function off() { session++; clearTimeout(loop); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }
const sheet = (h, t) => U().openSheet(h, { title: t, kind: 'upper', form: true, end: () => { off(); window.forgeFood.flush(); } });
const byHand = (msg, code) => `${msg ? `<p class="fx-err" role="alert">${msg}</p>` : ''}<form class="fx-form" data-form="scancode">${U().field('Or type the number under the bars', `<input name="code" type="text" inputmode="numeric" maxlength="13" autocomplete="off" value="${esc(code || '')}">`)}<p class="fx-err" id="scErr" role="alert" hidden></p><button class="fx-quiet wide">Find it</button></form><p class="fx-note">The camera picture stays on your phone. Only the number goes to Open Food Facts.</p>`;
async function open(msg) {
  off(); const me = session; sheet(`<div class="sc-cam"><video playsinline muted autoplay></video><i class="sc-box" aria-hidden="true"><u></u></i><p id="scSay" role="status">Starting the camera</p></div>${byHand(msg)}`, 'Scan a barcode'); const say = t => { const e = $('#scSay'); if (e) e.textContent = t; };
  let s; try { if (!navigator.mediaDevices) throw new Error(); s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); } catch (e) { if (me === session) { say(e && e.name === 'NotAllowedError' ? 'Camera is blocked. Allow it in your phone’s settings, or type the number.' : 'No camera here. Type the number instead.'); const b = $('.sc-cam'); if (b) b.classList.add('off'); } return; }
  const v = $('.sc-cam video'); if (me !== session || !v) return s.getTracks().forEach(t => t.stop()); stream = s; v.srcObject = s; v.play().catch(() => {}); say('Hold the bars inside the frame');
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let last = '', native = null; try { if ('BarcodeDetector' in window) native = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }); } catch { native = null; }
  const step = async () => {
    if (me !== session) return; let code = null;
    if (v.videoWidth) { const w = Math.min(960, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth), sy = v.videoHeight * .2; c.width = w; c.height = Math.round(h * .6); x.drawImage(v, 0, sy, v.videoWidth, v.videoHeight * .6, 0, 0, w, c.height); code = decode(x.getImageData(0, 0, w, c.height)); if (!code && native) { try { const r = await native.detect(v); code = r[0] && upc(r[0].rawValue); if (code && !valid(code)) code = null; } catch { native = null; } } }
    if (me !== session) return; if (code && code === last) { hit(code); return; } if (code) last = code; loop = setTimeout(step, 90);
  }; step();
}
async function hit(code) {
  const b = $('.sc-cam'); if (b) { const v = b.querySelector('video'); v.pause(); b.classList.add('hit'); } try { navigator.vibrate && navigator.vibrate(40); } catch { /* unsupported */ }
  const s = $('#scSay'); if (s) s.textContent = 'Got it. Looking it up'; clearTimeout(loop); await find(code);
}
async function find(code) {
  const me = session; let r; try { r = await lookup(code); } catch { if (me === session) open('Could not reach the food database. Check your internet and try again.'); return; } if (me !== session) return; off();
  if (!r || r.blank) return label(code, r && r.n); item = r; amount();
}
const part = (k, g) => Math.round(item[k] * g / 100);
function amount() {
  const g = item.serve || 100, quick = [...new Set([item.serve, 50, 100, 200].filter(Boolean))].slice(0, 4);
  sheet(`<div class="sc-item"><h1>${esc(item.n)}</h1><p class="sc-kcal"><b id="scK">0</b><span>kcal</span></p><div class="sc-mac">${[['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat']].map(([k, t]) => `<div data-k="${k}"><i><u></u></i><b></b><span>${t}</span></div>`).join('')}</div></div>
    <form class="fx-form" data-form="scanadd">${U().field('How much, in grams or ml', `<input name="g" id="scG" type="text" inputmode="decimal" value="${g}">`)}<div class="sc-quick">${quick.map(q => `<button type="button" data-scan="g" data-g="${q}">${q === item.serve ? '1 serving, ' : ''}${q} g</button>`).join('')}</div><p class="fx-err" id="scErr" role="alert" hidden></p><button class="fx-go wide">Add to today</button></form><button class="fx-quiet wide" data-scan="open">Scan another</button>
    <p class="fx-note">${item.own ? 'From the label you typed in.' : 'From Open Food Facts, which anyone can edit. Check it against the label.'} <button class="fx-text" data-scan="fix">Fix the numbers</button></p>`, 'Packaged food'); totals();
}
function totals() { const g = n0(($('#scG') || {}).value), m = part('p', g) * 4 + part('c', g) * 4 + part('f', g) * 9 || 1; if (!$('#scK')) return; $('#scK').textContent = part('kcal', g).toLocaleString('en-US'); document.querySelectorAll('.sc-mac > div').forEach(d => { const k = d.dataset.k, v = part(k, g); d.querySelector('b').textContent = v + ' g'; d.style.setProperty('--v', (v * (k === 'f' ? 9 : 4) / m).toFixed(3)); }); }
function label(code, name, old) {
  const o = old || {}; item = { code }; sheet(`<h1>${old ? 'Fix the numbers' : 'Not in the database'}</h1><p class="sh-sub">Copy the “per 100 g” column from the label. FORGE remembers it for next time.</p><form class="fx-form" data-form="scanlabel">${U().field('Name', `<input name="n" maxlength="60" autocomplete="off" value="${esc(o.n || name || '')}">`)}<div class="hx-two">${[['kcal', 'Calories'], ['p', 'Protein, g'], ['c', 'Carbs, g'], ['f', 'Fat, g']].map(([k, t]) => U().field(t, `<input name="${k}" type="text" inputmode="decimal" placeholder="0" value="${o[k] ? Math.round(o[k] * 10) / 10 : ''}">`)).join('')}</div><p class="fx-err" id="scErr" role="alert" hidden></p><button class="fx-go wide">Next</button></form><button class="fx-quiet wide" data-scan="open">Scan again</button>`, 'Packaged food');
}
const fail = t => { const e = $('#scErr'); if (e) { e.textContent = t; e.hidden = false; } };
document.addEventListener('click', e => { const b = e.target.closest('[data-scan]'); if (!b) return; const k = b.dataset.scan; if (k === 'open') open(); if (k === 'g') { $('#scG').value = b.dataset.g; totals(); } if (k === 'fix') label(item.code, '', item); });
document.addEventListener('input', e => { if (e.target.id === 'scG') totals(); });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form^="scan"]'); if (!f) return; e.preventDefault(); const v = k => f.elements[k].value.trim();
  if (f.dataset.form === 'scancode') { const c = upc(v('code').replace(/\D/g, '')); if (!valid(c)) return fail('That number does not check out. Look again at all the digits.'); const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Looking it up'; find(c); }
  if (f.dataset.form === 'scanlabel') { if (!v('n')) return fail('Give it a name.'); if (!n0(v('kcal'))) return fail('Enter the calories per 100 g.'); if (n0(v('kcal')) > 950 || n0(v('p')) + n0(v('c')) + n0(v('f')) > 105) return fail('That is more than 100 g can hold. Check you used the per 100 g column.'); const r = { n: v('n').slice(0, 60), kcal: n0(v('kcal')), p: n0(v('p')), c: n0(v('c')), f: n0(v('f')), serve: item.serve || 0 }, code = item.code; D().put('foods', { ...mine(), [code]: r }); U().dirty(false); item = { ...r, code, own: true }; amount(); }
  if (f.dataset.form === 'scanadd') { const g = n0(v('g')); if (!(g > 0 && g <= 3000)) return fail('Enter an amount from 1 to 3,000.'); const k = part('kcal', g); window.forgeFood.add({ n: item.n, q: Math.round(g * 10) / 10 + ' g', kcal: k, p: part('p', g), c: part('c', g), f: part('f', g) }); U().dirty(false); U().closeSheet(true); U().toast(k + ' kcal added'); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) { off(); if ($('.sc-cam')) open(); } });
window.forgeScan = { open, decode, valid };
})();
