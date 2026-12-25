/* The coach's two smaller helpers: one change to the weekly sets, and "what if" for the week 32 forecast.
   The arithmetic is in forge-rules.js. This file reads the logs, shows the reason, and changes the plan only on a tap. */
(() => {
'use strict';
const U = () => window.forgeUI, X = () => window.forgeUI.act, A = () => window.forgeAct, R = () => window.forgeRules, D = () => window.forgeStore, $ = s => document.querySelector(s), one = v => String(Math.round(v * 10) / 10), DATE = /^\d{4}-\d\d-\d\d$/;

/* ───────── weekly sets: one change at most ───────── */
let m = null, hold = false;
function data(want) {
  const G = window.forgePast.growth(want), P = X().planned(), vol = (D().get('program', null) || {}).vol, t = U().today(), days = D().get('workout', []).map(l => l && l.date).filter(d => DATE.test(d) && d <= t).sort(), ats = vol && typeof vol === 'object' ? Object.values(vol).map(v => v && v.at).filter(d => DATE.test(d)) : [];
  /* an undone or finished change still counts as recent, so FORGE does not ask again the next day */
  A().log().filter(x => x.k === 'sets').forEach(x => ats.push(x.day)); const no = D().get('sets_skip', ''); if (DATE.test(no)) ats.push(no); ats.sort();
  const rows = Object.keys(want).map(g => { const by = {}; P.filter(e => e.groups[0] === g).forEach(e => { const k = X().key(e.name), b = by[k] = by[k] || { name: e.name, sets: e.sets, times: 0, d: e.base ? e.sets - e.base.sets : 0 }; b.times++; }); return { g, plan: want[g], week: G[g] ? G[g].week : 0, state: G[g] ? G[g].state : 'none', lifts: Object.values(by).filter(l => !X().hurts(l.name)) }; });
  const p = U().plan(); return { rows, deload: p.deload, days: days.length ? U().daysAgo(days[0]) : 0, since: ats.length ? U().daysAgo(ats.pop()) : null, cut: /cut/i.test(U().PHASES[p.phase][2]) };
}
const wants = () => X().planned().reduce((w, e) => { const g = e.groups[0]; if (g) w[g] = (w[g] || 0) + e.sets; return w; }, {});
const name = g => U().gname(g), low = g => name(g).toLowerCase();
function reason(r) { const [a, b] = R().RANGE[r.g]; return { over: `${name(r.g)}: ${r.plan} sets a week, above the ${a} to ${b} that usually helps. Less work, better recovery.`, tired: `${name(r.g)}: getting weaker although you do all ${r.plan} sets. One set less gives it room to recover.`, under: `${name(r.g)}: ${r.plan} sets a week, below the ${a} to ${b} that usually helps.`, stuck: `${name(r.g)}: holding steady on ${r.plan} sets a week. One more is still inside the ${a} to ${b} that usually helps.` }[r.why]; }
const ask = r => ({ do: 'sets', lift: r.lift, d: r.d, why: reason(r) });
/* for the Sunday review */
function pick() { const r = R().sets(data(wants())); return r.s === 'change' ? ask(r) : null; }
function sets(want) {
  const el = $('#fxSetTip'); if (!el) return; const r = R().sets(data(want));
  /* an answered card stays until the page is left, so Undo is right there */
  if (hold) return; if (m && m.id) return draw(); m = null; if (r.s === 'change') { const q = ask(r), c = A().make(q); if (!c.no) { m = { q, c }; return draw(); } }
  const say = { finish: () => `<b>Finish the planned sets first.</b> ${name(r.g)}: about ${one(r.week)} of ${r.plan} sets a week in the last four weeks. Adding more would not help yet.`, ok: () => '<b>Your weekly sets look right.</b> Every muscle gets enough work, so there is nothing to change.', settling: () => '<b>Letting the last change settle.</b> FORGE looks again two weeks after a change.', deload: () => '<b>Deload week.</b> Fewer sets are the plan, so nothing is judged this week.', wait: () => '<b>Too early to judge your sets.</b> FORGE needs three weeks of workouts.' }[r.s]; el.innerHTML = say ? `<p class="st-say">${say()}</p>` : '';
}
function draw() { const el = $('#fxSetTip'); if (el) el.innerHTML = m ? A().card(m, 0) : ''; }

/* ───────── what if ───────── */
let W = { miss: 0, kcal: 0 }, F = null;
const day = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), span = (a, b, u) => { a = Math.round(a * 2) / 2; b = Math.round(b * 2) / 2; return a === b ? `about ${a} ${u}` : `${a} to ${b} ${u}`; };
function answer() {
  const u = U(), p = u.plan(), END = window.forgeReturn.END, now = u.weekOf(u.today()), n = R().missed(W.miss), end = i => X().dayAt(X().monday(u.today()), (END - p.week + i) * 7 + 6), last = u.PHASES[p.phase][1], food = R().food(W.kcal, last - now), at = Math.max(now, END - n), changed = n || W.kcal, w = F.weight, L = F.lifts.filter(l => !l.need), rows = [], row = (t, a, b, s) => rows.push(`<li><span>${t}<small>${s}</small></span><em>${a}</em><b>${a === b ? 'No change' : b}</b></li>`);
  row('Week 32 ends', day(end(0)), day(end(n)), n ? 'The plan waits for you' : 'If you train every week');
  if (w.need) rows.push(`<li><span>Weight<small>Needs ${w.need} recent weigh-ins, you have ${w.have}.${W.kcal ? ` The food change alone is about ${one(Math.min(Math.abs(food.a), Math.abs(food.b)))} to ${one(Math.max(Math.abs(food.a), Math.abs(food.b)))} kg ${W.kcal < 0 ? 'lighter' : 'heavier'} by week ${last}.` : ''}</small></span></li>`);
  else row('Weight on ' + day(end(0)).replace(/ \d{4}$/, ''), span(w.lo(END), w.hi(END), 'kg'), span(w.lo(END) + food.a, w.hi(END) + food.b, 'kg'), W.kcal ? `The new target counts until week ${last}` : n ? 'Follows your food, not your workouts' : 'From your own weigh-ins');
  L.slice(0, 2).forEach(l => row(l.name + ' max', span(l.lo(END), l.hi(END), 'kg'), span(l.lo(at), l.hi(at), 'kg'), n ? `${n} week${n > 1 ? 's' : ''} less practice` : W.kcal < 0 ? 'Less food can slow it. That is not in this number' : 'Same date'));
  return `<ul class="wi-r" aria-live="polite">${rows.join('')}</ul><p class="fx-note">${changed ? 'Nothing is saved. This only shows the effect.' : 'Pick one above to see the effect. Nothing is saved.'}</p>`;
}
const seg = (k, t, L) => `<h3 id="wi-${k}">${t}</h3><div class="fx-seg wi-s" role="group" aria-labelledby="wi-${k}">${L.map(([v, s, off]) => `<button data-wi="${k}" data-v="${v}" aria-pressed="${W[k] === v}" ${off ? 'disabled' : ''}>${s}</button>`).join('')}</div>`;
function whatIf(f) {
  F = f; const T = window.forgeTune, N = T.target(U().plan().phase), d = N.base ? N.cal - N.base : 0; W = { miss: 0, kcal: 0 };
  return `<section class="wi"><h2>What if</h2>${seg('miss', 'I miss some weeks', [[0, 'None'], [1, '1'], [2, '2'], [3, '3'], [4, '4']])}${seg('kcal', `I change my ${N.cal.toLocaleString('en-US')} kcal target`, [-300, -150, 0, 150, 300].map(v => [v, v ? (v < 0 ? '−' : '+') + Math.abs(v) : 'Same', Math.abs(d + v) > T.MOST]))}<div id="wiOut">${answer()}</div></section>`;
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-wi]'); if (w && F) { W[w.dataset.wi] = +w.dataset.v; document.querySelectorAll(`[data-wi="${w.dataset.wi}"]`).forEach(b => b.setAttribute('aria-pressed', b === w)); $('#wiOut').innerHTML = answer(); return; }
  const b = e.target.closest('#fxSetTip [data-ac]'); if (!b || !m) return; const k = b.dataset.ac, focus = () => { const x = $('#fxSetTip [data-ac]') || $('#fxSetTip .ac'); if (x) { if (!x.matches('button')) x.tabIndex = -1; x.focus({ preventScroll: true }); } };
  /* applying redraws the whole page, so the card waits for its own turn */
  if (k === 'yes') { hold = true; try { A().tap(m, () => { draw(); focus(); }); } finally { hold = false; } } if (k === 'no') { m.no = true; D().put('sets_skip', U().today()); draw(); focus(); } if (k === 'undo' && A().undo(m.id)) { U().toast('Undone'); draw(); focus(); }
});
window.addEventListener('hashchange', () => { m = null; });
/* the jump bar on Progress: one tap to a part, and it marks where he is */
const PART = ['fxReport', 'fxStr', 'fxBody', 'fxMapCard']; let tick = 0;
const mark = () => { tick = 0; if (document.body.dataset.view !== 'progress') return; let on = ''; PART.forEach(i => { if ($('#' + i).getBoundingClientRect().top < innerHeight * .45) on = i; }); document.querySelectorAll('[data-jumpto]').forEach(b => { if (b.dataset.jumpto === on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); };
addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(mark); }, { passive: true });
document.addEventListener('click', e => { const b = e.target.closest('[data-jumpto]'); if (!b) return; let y = 0, x = $('#' + b.dataset.jumpto); while (x) { y += x.offsetTop; x = x.offsetParent; } scrollTo({ top: y - $('#fxJump').offsetHeight - 8, behavior: 'instant' }); });
window.forgeTips = { sets, pick, whatIf };
})();
