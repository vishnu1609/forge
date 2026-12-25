/* FORGE share card: draws a picture on the phone. Nothing is uploaded; it only leaves when you pick an app to share to.
   It never shows body weight, food, sleep, WHOOP data or your photos. */
(function () {
'use strict';
const U = () => window.forgeUI, BLUE = '#1dacd6', ROSE = '#ff2d78', rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255), wait = ms => new Promise(r => setTimeout(r, ms));
let spec = null, tall = true, file = null, n = 0, cat = null;
const face = () => cat || (cat = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'icons/panther-face.png'; }));
async function athlete(w, h, name, o) {
  const A = window.forgeAthlete, c = document.createElement('canvas'); c.width = w; c.height = h; if (!A) return null; const ex = (window.forgeEx || {})[name.toLowerCase()] || { name, groups: [] };
  for (let i = 0; i < 50 && !A.failed(); i++) { if (A.draw(c.getContext('2d'), w, h, ex, o)) return c; await wait(100); } return null;
}
async function paint(s, H) {
  const W = 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), K = s.kind === 'lower' ? ROSE : BLUE, eye = s.kind === 'lower' ? '#7fe0fb' : ROSE, disp = getComputedStyle(document.querySelector('.fx-go') || document.body).fontFamily;
  await Promise.all(['900 200px', '800 60px'].map(f => document.fonts.load(f + ' ' + disp).catch(() => {}))); await document.fonts.load('500 40px "Space Grotesk"').catch(() => {});
  const floor = H - (H > 1500 ? 640 : 520); x.fillStyle = '#050506'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W / 2, floor * .5, 40, W / 2, floor * .5, W * .95); g.addColorStop(0, K + '4d'); g.addColorStop(1, K + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const f = await face(); if (f) { const m = document.createElement('canvas'), w = 1000, h = Math.round(w * f.naturalHeight / f.naturalWidth); m.width = w; m.height = h; const y = m.getContext('2d'); y.drawImage(f, 0, 0, w, h); y.globalCompositeOperation = 'source-in'; y.fillStyle = K; y.fillRect(0, 0, w, h); y.globalCompositeOperation = 'source-atop'; y.fillStyle = eye; [[.136, .385, .15, .078], [.56, .405, .125, .082]].forEach(([a, b, p, q]) => { y.beginPath(); y.ellipse(a * w, b * h, p * w, q * h, 0, 0, 7); y.fill(); }); x.globalAlpha = .34; x.drawImage(m, (W - w) / 2 + 40, 60); x.globalAlpha = 1; }
  const top = 130, ah = floor - top + 70, a = await athlete(W, ah, s.lift, { k: s.lift === 'idle' ? 0 : s.k, K: rgb(K), K2: rgb(ROSE), work: 1, lit: s.lit, map: !!s.lit, pad: 1.02, spin: 0 }); if (a) x.drawImage(a, 0, top);
  const fade = x.createLinearGradient(0, floor - 170, 0, floor + 90); fade.addColorStop(0, '#05050600'); fade.addColorStop(1, '#050506'); x.fillStyle = fade; x.fillRect(0, floor - 170, W, 260); x.fillStyle = '#050506'; x.fillRect(0, floor + 89, W, H);
  const fit = (t, size, weight, max) => { do { x.font = `${weight} ${size}px ${disp}`; size -= 4; } while (x.measureText(t).width > max && size > 30); return size + 4; };
  x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.font = `900 76px ${disp}`; x.fillText('FORGE', 72, 128); x.textAlign = 'right'; x.font = '500 34px "Space Grotesk", sans-serif'; x.fillStyle = '#c4c4cc'; x.fillText(s.date, W - 72, 122); x.textAlign = 'left';
  let y = floor + 20; x.fillStyle = K; x.font = `800 64px ${disp}`; x.fillText(s.top, 72, y); const uw = s.unit ? 190 : 0, z = fit(s.big, 300, 900, W - 144 - uw); y += z * .80 + 14; x.fillStyle = '#fff'; x.fillText(s.big, 66, y); if (s.unit) { const bw = x.measureText(s.big).width; x.font = `900 ${Math.round(z * .34)}px ${disp}`; x.fillStyle = K; x.fillText(s.unit, 66 + bw + 18, y); }
  s.lines.filter(Boolean).forEach((l, i) => { const q = i ? 44 : 62; y += i ? 62 : 86; if (i) { x.font = `500 ${q}px "Space Grotesk", sans-serif`; let k = q; while (x.measureText(l).width > W - 144 && k > 26) x.font = `500 ${k -= 2}px "Space Grotesk", sans-serif`; } else fit(l, q, 800, W - 144); x.fillStyle = i ? '#c4c4cc' : '#fff'; x.fillText(l, 72, y); });
  return c;
}
async function draw() {
  const me = ++n, box = document.getElementById('shPic'), go = document.getElementById('shGo'); if (!box) return; file = null; go.disabled = true; go.textContent = 'Drawing your card';
  let c, b; try { c = await paint(spec, tall ? 1920 : 1350); b = await new Promise(r => c.toBlob(r, 'image/png')); } catch (e) { console.warn('FORGE share', e); } if (me !== n || !box.isConnected) return;
  if (!b) { go.textContent = 'The card could not be drawn'; return; }
  c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${spec.top}: ${spec.big}${spec.unit ? ' ' + spec.unit : ''}. ${spec.lines.filter(Boolean).join('. ')}`); box.replaceChildren(c); file = new File([b], 'forge.png', { type: 'image/png' }); go.disabled = false; let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch { /* unsupported */ } go.textContent = can ? 'Share' : 'Save picture';
}
function open(s) {
  spec = s; U().openSheet(`<div class="shc"><div id="shPic" class="${tall ? 'tall' : ''}"></div><div class="fx-seg" role="group" aria-label="Size"><button data-shsize="1" aria-pressed="${tall}">Story</button><button data-shsize="0" aria-pressed="${!tall}">Post</button></div><button class="fx-go wide" id="shGo" data-shgo disabled></button><p class="fx-note">Made on your phone. It never includes your weight, food, sleep, WHOOP data or photos.</p></div>`, { title: 'Share', kind: s.kind }); draw();
}
async function send() { if (!file) return; try { if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = 'forge.png'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
const nice = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function lift(name) {
  const h = U().history(name), b = U().best(h); if (!h.length) return U().toast('Log this lift first'); const r = b.r[b.w], on = h.filter(d => d.sets.some(s => s.w === b.w && s.r === r)).pop(), e = (window.forgeEx || {})[name.toLowerCase()] || {}, m = !!e.meters;
  open({ kind: e.kind || 'upper', lift: name, k: /squat|lunge|deadlift|rdl|press \(narrow/i.test(name) ? .85 : .12, top: 'Personal best', big: b.w ? U().kg(b.w) : String(r), unit: b.w ? 'kg' : m ? 'm' : 'reps', lines: [name.replace(/\s*\(.*/, ''), b.w ? `${r} ${m ? 'metres' : r === 1 ? 'rep' : 'reps'}${e.db ? ', each hand' : ''}` : ''], date: nice(on ? on.date : U().today()) });
}
function week() {
  const r = window.forgeWeek.build(); if (r.empty) return U().toast('Nothing logged that week'); const m = U().muscles(r.D.from, r.D.to), top = Object.keys(m).filter(g => U().gname(g)).sort((a, b) => m[b] - m[a]), u = r.up[0];
  open({ kind: 'upper', lift: 'idle', k: 0, lit: Object.fromEntries(top.map(g => [g, Math.min(1, .25 + .75 * m[g] / m[top[0]])])), top: 'My week', big: `${r.days} of 5`, unit: '', lines: ['workouts done', u ? `${u.name.replace(/\s*\(.*/, '')} up ${U().kg(Math.round(u.d * 10) / 10)} kg` : '', top.length ? 'Most trained: ' + top.slice(0, 2).map(g => U().gname(g).toLowerCase()).join(' and ') : ''], date: `${U().shortDate(r.D.from)} to ${U().shortDate(r.D.to)}` });
}
function month(r) {
  if (r.empty) return; const u = r.up[0], m = U().muscles(r.D.from, r.last), top = Object.keys(m).filter(g => U().gname(g)).sort((a, b) => m[b] - m[a]);
  open({ kind: 'upper', lift: 'idle', k: 0, lit: Object.fromEntries(top.map(g => [g, Math.min(1, .25 + .75 * m[g] / m[top[0]])])), top: r.title.split(' ')[0] + (r.part ? ' so far' : ''), big: String(r.on.length), unit: r.on.length === 1 ? 'day' : 'days', lines: ['trained', u ? `${u.name.replace(/\s*\(.*/, '')} up ${U().kg(Math.round(u.d * 10) / 10)} kg` : '', r.volume ? `${Math.round(r.volume).toLocaleString('en-US')} kg lifted` : ''], date: r.title });
}
document.addEventListener('click', e => { const s = e.target.closest('[data-shsize]'); if (s) { tall = s.dataset.shsize === '1'; document.querySelectorAll('[data-shsize]').forEach(b => b.setAttribute('aria-pressed', b === s)); document.getElementById('shPic').classList.toggle('tall', tall); draw(); } if (e.target.closest('[data-shgo]')) send(); });
window.forgeShare = { open, lift, week, month };
})();
