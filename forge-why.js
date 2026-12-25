/* Why is a lift stuck, and what goes with better workouts. Worked out on this phone from the logs. Sleep and food comparisons are never given to the coach. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, A = () => window.forgeAct, $ = s => document.querySelector(s), kg = v => U().kg(v), mean = l => l.reduce((s, x) => s + x, 0) / l.length, DAY = 864e5;
const nice = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), cap = s => s[0].toUpperCase() + s.slice(1);

/* ───────── a stuck lift: the workouts behind it, and one fix ───────── */
let m = null, info = null;
function stuck(name) {
  const x = U().act.stuck(name), c = x && A().make({ do: 'reset', lift: name }); if (!x || c.no) return U().toast('That lift is not stuck any more');
  const h = U().history(name).filter(y => y.sets.some(s => s.w > 0)), n = x.v.length - 1 - x.i; info = { x, n, rows: h.slice(0, Math.min(5, n + 1)).reverse(), best: h[n], cut: /cut/i.test(U().PHASES[U().plan().phase][2]) }; m = { q: { do: 'reset', lift: name }, c }; draw(true);
}
const line = y => { const w = [...new Set(y.sets.map(s => s.w))]; return w.map(k => (w.length > 1 ? (k ? kg(k) + ' kg × ' : '') : '') + y.sets.filter(s => s.w === k).map(s => s.r).join(', ')).join(' / ') + ' reps'; };
function draw(first) {
  const { x, n, rows, best, cut } = info, c = m.c, on = m.id && !(A().find(m.id) || {}).undone, two = x.w < x.from;
  const html = `<div class="rt sk"><h1>Stuck at ${kg(x.from)} kg</h1><p class="rt-ld">${n} workouts without beating your best from ${nice(best.date)}, ${x.weeks} weeks before the last one.${cut ? ' You are losing weight, so holding your strength is already good.' : ''}</p>${rows.map(y => `<div class="ck"><span>${nice(y.date)}<small>${line(y)}</small></span><b class="${y === best ? '' : 'w'}">${kg(Math.max(...y.sets.map(s => s.w)))} kg</b></div>`).join('')}
    <h2 class="sp-h">${on ? 'Set for next time' : 'Try this next time'}</h2><div class="rt-fc"><div><h2>${U().esc(c.b[0])}, ${U().esc(c.b[1].replace(' clean reps', ''))}</h2></div><p>${two ? 'Lighter once, with every rep clean. Then build back up past ' + kg(x.from) + ' kg. A short step back often gets a lift moving again.' : 'Keep the weight and make every rep clean.'}</p></div><div class="rt-bt">${on ? '<button class="fx-quiet" data-sk="undo">Undo</button>' : `<button class="fx-go" data-sk="yes">Use ${kg(x.w)} kg</button><button class="fx-quiet" data-sk="no">Keep ${kg(x.from)} kg</button>`}</div></div>`;
  if (first) return U().openSheet(html, { title: cap(A().lift(x.name)), kind: U().act.lift(x.name).kind }); const s = $('#fxSheet .sk'); if (!s) return; s.outerHTML = html; const b = $('.sk [data-sk]'); if (b) b.focus({ preventScroll: true });
}

/* ───────── patterns: the share of sets that reached the target reps, on two kinds of days ───────── */
const NEED = 8, BACK = 120;
function workouts() {
  const from = U().iso(new Date(Date.now() - BACK * DAY)), by = {}; D().get('workout', []).forEach(l => { const e = l && l.date >= from && l.date <= U().today() && U().act.lift(l.exercise); if (!e || e.meters || !(e.lo > 0)) return; (String(l.reps || '').match(/\d+/g) || []).forEach(r => { const o = by[l.date] = by[l.date] || [0, 0]; o[1]++; if (+r >= e.lo) o[0]++; }); });
  return Object.keys(by).filter(d => by[d][1] >= 4).sort().map(d => ({ d, hit: by[d][0] / by[d][1] * 100 }));
}
function protein(d) {
  const f = D().get('fuel', {})[d]; if (!f) return null; const q = { water: 0, ...f, meals: Array.isArray(f.meals) ? f.meals : [] }; if (!q.meals.length && !window.forgeFood.list(q).length) return null;
  const w = Math.min(32, Math.floor(U().weekOf(d)) + 1), ph = Math.max(0, U().PHASES.findIndex(p => w >= p[0] && w <= p[1])), N = window.forgeTune.target(ph, d); return U().eatenToday(N, q).pro >= N.protein * .9;
}
/* clear = at least 10 points apart, and twice what chance alone would explain */
function split(W, f) {
  const a = [], b = []; W.forEach(w => { const y = f(w.d); if (y != null) (y ? a : b).push(w.hit); }); const o = { a: a.length, b: b.length, ok: a.length >= NEED && b.length >= NEED }; if (!o.ok) return o;
  const v = l => { const q = mean(l); return l.reduce((s, x) => s + (x - q) ** 2, 0) / (l.length - 1) / l.length; }; o.A = mean(a); o.B = mean(b); o.gap = o.A - o.B; o.clear = Math.abs(o.gap) >= 10 && Math.abs(o.gap) > 2 * Math.sqrt(v(a) + v(b)); return o;
}
function patterns() { const W = workouts(), S = (D().get('whoop_days', {}) || {}).slept || {}; return { n: W.length, sleep: split(W, d => typeof S[d] === 'number' ? S[d] >= 7 : null), food: split(W, d => protein(U().act.dayAt(d, -1))) }; }
const KIND = [['sleep', 'Sleep the night before', '7 hours or more', 'Under 7 hours', 'Sleep helps most', 'Better sleep, better sets', 'workouts with sleep from WHOOP'], ['food', 'Protein the day before', 'Target reached', 'Below target', 'Protein helps most', 'More protein, better sets', 'workouts with food logged the day before']];
function show(first) {
  const p = patterns(), G = KIND.filter(k => p[k[0]].clear && p[k[0]].gap > 0).sort((a, b) => p[b[0]].gap - p[a[0]].gap), any = KIND.some(k => p[k[0]].ok), many = n => `${n} workout${n === 1 ? '' : 's'}`;
  const head = !any ? 'Too early to say' : G.length ? G[0][G.length > 1 ? 4 : 5] : 'No clear pattern';
  const bar = (t, n, v) => `<div class="pr"><span>${t}, ${many(n)}</span>${v == null ? '' : `<b>${Math.round(v)}%</b>`}</div><div class="rt-br"><i style="width:${v == null ? Math.min(100, n / NEED * 100) : v}%"></i></div>`;
  const html = `<div class="rt pt-s"><h1>${head}</h1><p class="rt-ld">${any ? `From your last ${many(p.n)}. How often your sets reached the target reps.` : `FORGE compares how often your sets reach the target reps. It needs ${NEED} workouts of each kind first.`}</p>${KIND.map(([k, t, a, b, , , src]) => { const o = p[k]; return `<div class="rt-fc"><div><h2>${t}</h2></div>${bar(a, o.a, o.ok ? o.A : null)}${bar(b, o.b, o.ok ? o.B : null)}<p>${!o.ok ? `Counts only ${src}. Needs ${NEED} on each side.` : !o.clear ? 'Too close to call.' : `A clear gap${o.gap < 0 ? ', but the other way round' : ''}. Seen together, not proof that one causes the other.`}</p></div>`; }).join('')}<p class="fx-note">The last ${BACK} days. Protein counts as reached from 90% of your target. This stays out of the coach.</p></div>`;
  if (first) U().openSheet(html, { title: 'Your patterns', kind: 'upper' }); else if ($('#fxSheet .pt-s')) $('#fxSheet .pt-s').outerHTML = html;
}
/* the phone keeps a month of sleep. The rest is in the private database, so fetch it once when this page opens */
async function older() {
  try {
    const c = await D().signedIn(); if (!c) return; const { data, error } = await c.sb.from('forge_whoop_data').select('data').eq('kind', 'sleep').gte('at', new Date(Date.now() - BACK * DAY).toISOString()).order('at').range(0, 999); if (error || !Array.isArray(data) || !data.length) return;
    const got = window.forgeWhoop.nights(data.map(r => r.data)), T = D().get('whoop_days', {}); localStorage.setItem('forge_whoop_days', JSON.stringify({ ...T, slept: { ...got, ...(T.slept || {}) } })); show(false);
  } catch { /* what is on the phone still counts */ }
}
document.addEventListener('click', e => {
  const s = e.target.closest('[data-stuck]'); if (s) return stuck(s.dataset.stuck); if (e.target.closest('[data-patterns]')) { show(true); return older(); }
  const b = e.target.closest('[data-sk]'); if (!b || !m) return; const k = b.dataset.sk; if (k === 'yes') A().tap(m, () => m.c.no ? U().closeSheet(true) : draw()); if (k === 'no') { U().closeSheet(true); U().toast('Left as it was'); } if (k === 'undo') { if (A().undo(m.id)) { m = { q: m.q, c: m.c }; U().toast('Undone'); } draw(); }
});
window.forgeWhy = { patterns, split };
})();
