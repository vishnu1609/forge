/* Train against your past self: last session beside you, a quick bar race after every set, the body your own logs describe, and which muscles are growing.
   Everything comes from the logs on this phone. Measured, estimated and planned numbers are always named, and with too little to go on it says so. */
(function () {
'use strict';
const U = () => window.forgeUI, $ = s => document.querySelector(s), DAY = 864e5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mean = l => l.reduce((s, x) => s + x, 0) / l.length;
const gap = (a, b) => Math.round((U().parse(b) - U().parse(a)) / DAY), nice = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), one = v => U().kg(Math.round(v * 10) / 10), plural = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`;

/* ───────── last session, set by set ───────── */
function last(name, i) { const h = U().history(name).find(x => x.date < U().today()), s = h && h.sets[i]; return h ? { date: h.date, n: h.sets.length, set: s && s.r > 0 ? s : null } : null; }
const says = (s, m) => (s.w ? one(s.w) + ' kg × ' : '') + s.r + (m ? ' m' : s.w ? '' : ' reps');
/* what changed, heaviest news first. up: 1 better, 0 the same, -1 less, null when more weight came with fewer reps */
function diff(now, was, m) {
  const w = Math.round(((now.w || 0) - (was.w || 0)) * 100) / 100, r = (now.r || 0) - (was.r || 0), sign = v => (v > 0 ? '+' : '−'), kgs = w ? `${sign(w)}${U().kg(Math.abs(w))} kg` : '', reps = r ? `${sign(r)}${Math.abs(r)} ${m ? 'm' : Math.abs(r) === 1 ? 'rep' : 'reps'}` : '';
  return { text: [kgs, reps].filter(Boolean).join(', ') || 'Same as last time', up: w * r < 0 ? null : Math.sign(w || r) };
}
/* the ghost beside him and the line that says what is different */
function ghost(st, name, i, s, m) {
  let c = st.querySelector('.px-past'); if (!c) { c = document.createElement('p'); c.className = 'px-past'; st.append(c); }
  const L = last(name, i), q = L && L.set; st.forgeGhost = q ? { reps: q.r, w: q.w, load: window.forgeUI.loadFor(name, q.w) } : null;
  const ready = s && s.r && (s.w != null || !q || !q.w), d = q && ready ? diff(s, q, m) : null; c.hidden = !L; if (!L) { c.textContent = ''; return; }
  c.dataset.up = d ? d.up == null ? 'mix' : d.up : ''; c.innerHTML = q ? `<b>${d ? d.up === 0 ? 'Same' : d.text : 'Last time'}</b><span>Last time ${says(q, m)}</span>` : `<b>Extra set</b><span>You did ${L.n} on ${nice(L.date)}</span>`;
}
/* after a set: today against last time, gone again in under two seconds. It never takes a tap */
let raceId;
function race(st, name, i, s, m) {
  document.querySelectorAll('.px-race').forEach(x => x.remove()); clearTimeout(raceId); const L = last(name, i), q = L && L.set; if (!q || !st) return null;
  const body = !(s.w && q.w), a = body ? s.r : s.w * s.r, b = body ? q.r : q.w * q.r, top = Math.max(a, b) || 1, unit = body ? m ? 'm' : 'reps' : 'kg', d = diff(s, q, m), el = document.createElement('div'); el.className = 'px-race'; el.setAttribute('role', 'status'); el.dataset.up = d.up == null ? 'mix' : d.up;
  const bar = (t, v, c) => `<div class="${c}"><span>${t}</span><i style="--to:${(v / top).toFixed(3)}"></i><b>${Math.round(v).toLocaleString('en-US')} ${unit}</b></div>`;
  el.innerHTML = `<p>${d.text}</p>${bar('Today', a, 'now')}${bar(nice(L.date), b, 'was')}`; st.append(el); raceId = setTimeout(() => el.remove(), 1800); return el;
}

/* ───────── the body the logs describe ─────────
   Fat follows weight along the plan's 107 to 92.5 kg. The belly follows the tape when there is one, and the chest sits between the two. */
const WAIST = [[0, 35], [4, 34], [8, 33], [16, 32], [24, 31], [28, 30], [32, 30]], along = (P, w) => { const i = Math.max(1, P.findIndex(p => p[0] >= w)), [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * clamp((w - a[0]) / (b[0] - a[0]), 0, 1); };
function shape(w, waist) { const fat = clamp((w - 92.5) / 14.5, 0, 1.2), belly = waist ? clamp((waist - 30) / 5, 0, 1.3) : fat; return [fat, belly, (fat + belly) / 2, fat]; }
const sane = { weight: [40, 250], waist: [18, 70] };
const list = f => U().bodyLog(f).filter(p => p.date <= U().today() && p.y >= sane[f][0] && p.y <= sane[f][1]);
/* the value on a day: logged that week, or a line drawn between two entries. Outside the logs it is unknown */
function on(P, d) { if (!P.length) return null; const near = P.filter(p => Math.abs(gap(p.date, d)) <= 3); if (near.length) return { y: mean(near.map(p => p.y)), how: 'Measured' }; const i = P.findIndex(p => p.date > d); if (i < 1) return i < 0 ? { y: P[P.length - 1].y, how: 'old', date: P[P.length - 1].date } : null; const a = P[i - 1], b = P[i]; return { y: a.y + (b.y - a.y) * gap(a.date, d) / gap(a.date, b.date), how: 'Estimated' }; }
const dayAt = (d, n) => { const x = U().parse(d); x.setDate(x.getDate() + n); return U().iso(x); };
const waistPart = (s, w) => s == null ? 'no waist logged' : `waist ${one(s)} in${w ? ', ' + w : ''}`;
/* one body: numbers, shape, and where each number came from */
function make(name, w, s, how, from) { return { name, w, s, how, from, shape: shape(w, s) }; }
function start() {
  const W = list('weight'), S = list('waist'); if (!W.length) return make('Day one', 107, null, 'Plan', 'No weigh-ins yet, so this is where the plan starts');
  const d = W[0].date, s = S.find(p => Math.abs(gap(p.date, d)) <= 14); return make('Day one', W[0].y, s ? s.y : null, 'Measured', `${nice(d)}, ${waistPart(s && s.y)}`);
}
function today() {
  const W = list('weight'), S = list('waist'), t = U().today(), w = on(W, t); if (!w) { const e = U().expect(U().plan().week); return make('Today', e, null, 'Plan', 'No weigh-ins yet, so this is only what the plan expects'); }
  const l = W[W.length - 1], old = gap(l.date, t), s = S[S.length - 1], fresh = s && gap(s.date, t) <= 28 ? s : null; return make('Today', w.y, fresh ? fresh.y : null, 'Measured', `${old > 0 ? `last weighed ${old === 1 ? 'yesterday' : plural(old, 'day') + ' ago'}` : 'weighed today'}, ${fresh ? waistPart(fresh.y) : s ? `waist last measured ${nice(s.date)}` : 'no waist logged'}`);
}
/* ahead: your own forecast when the logs support one, or the plan carried on from today */
function ahead(wk) {
  const F = window.forgeReturn.forecast(), n = U().plan().week, T = today(), P = window.forgeUI.expect, W = F.weight, S = F.waist, mid = f => (f.lo(wk) + f.hi(wk)) / 2, name = wk >= 32 ? 'Week 32' : `Week ${Math.round(wk)}`, planW = T.how === 'Plan' ? P(wk) : T.w + P(wk) - P(n), planS = T.s == null ? null : T.s + along(WAIST, wk) - along(WAIST, n);
  if (W && !W.need && !F.over) { const s = S && !S.need ? mid(S) : planS; return make(name, mid(W), s, 'Estimated', `From ${plural(W.n, 'weigh-in')}${wk >= 32 ? `, ${Math.round(W.lo(wk))} to ${Math.round(W.hi(wk))} kg` : ''}`); }
  return make(name, planW, planS, 'Plan', T.how === 'Plan' ? 'What the plan expects, not a forecast' : 'Your weight today, if the plan goes to plan');
}
const goal = () => make('Week 32 goal', 92.5, 30, 'Goal', 'The plan aims for 91 to 94 kg');
/* any moment from day one (0) to week 32 (1). Now sits where the plan week is */
const nowAt = () => clamp(U().plan().week / 32, .06, .94);
function moment(u) {
  const n = nowAt(); if (Math.abs(u - n) < .012) return today(); if (u > n) return ahead(U().plan().week + (32 - U().plan().week) * (u - n) / (1 - n));
  const W = list('weight'), S = list('waist'); if (!W.length) return start(); const len = gap(W[0].date, U().today()), d = dayAt(W[0].date, Math.round(len * u / n)), w = on(W, d) || { y: W[0].y, how: 'Measured' }, s = on(S, d), ok = s && s.how !== 'old' ? s : null; if (len < 1) return today();
  return make(nice(d), w.y, ok ? ok.y : null, w.how === 'Measured' ? 'Measured' : 'Estimated', `${w.how === 'Measured' ? 'Logged that week' : w.how === 'old' ? `Last weighed ${nice(w.date)}` : 'Between two weigh-ins'}, ${waistPart(ok && ok.y, ok && ok.how === 'Estimated' ? 'estimated' : '')}`);
}
const HOW = { Measured: 'm', Estimated: 'e', Plan: 'p', Goal: 'p' };
const fig = (id, b) => `<figure class="tw-f" id="${id}"><div class="fx-stage" data-demo="idle" data-quiet></div><figcaption>${cap(b)}</figcaption></figure>`;
const cap = b => `<b>${b.name}</b><strong>${b.how === 'Measured' || b.how === 'Goal' ? '' : '<small>about</small> '}${one(b.w)} kg</strong><em class="${HOW[b.how]}">${b.how}</em>`;
function openTwin() {
  const A = start(), T = today(), G = goal(), any = list('weight').length, tape = list('waist').length, turn = { yaw: .35 };
  U().openSheet(`<div class="tw">${any ? '' : '<p class="rt-ld">Nothing here is measured yet. Save a weigh-in and your own body replaces the plan’s.</p>'}<div class="tw-3">${fig('twA', A)}${fig('twB', T)}${fig('twC', G)}</div><p class="tw-say" id="twSay" aria-live="polite"></p>
    <label class="tw-sl"><span>Slide the middle one through time</span><input type="range" id="twAt" min="0" max="1" step="0.005" value="${nowAt()}" style="--now:${nowAt() * 100}%"><i aria-hidden="true"><u>Day one</u><u style="left:${nowAt() * 100}%">Now</u><u>Week 32</u></i></label>
    <details class="fx-more"><summary>How the body is worked out</summary><p>His overall size follows your weight. His belly follows your waist${tape ? '' : ', but none is logged yet, so it is a guess from your weight. A tape check fixes that'}. Chest is between the two, arms follow weight. It shows size only, it cannot see muscle. Drag any of them and all three turn together.</p></details></div>`, { title: 'Then, now and week 32', kind: 'upper' });
  const put = (id, b) => { const st = $(`#${id} .fx-stage`); st.forgeFat = b.shape; st.forgeTurn = turn; st.forgePad = .84; if (st.forgeRedo) st.forgeRedo(); };
  const at = u => { const b = moment(u); put('twB', b); $('#twB figcaption').innerHTML = cap(b); $('#twSay').textContent = `${b.name}: ${b.from}.`; $('#twAt').setAttribute('aria-valuetext', `${b.name}, ${b.how === 'Measured' ? '' : 'about '}${one(b.w)} kilos, ${b.how.toLowerCase()}`); };
  put('twA', A); put('twC', G); at(nowAt()); $('#twAt').addEventListener('input', e => at(+e.target.value)); if (window.forgeMotion) window.forgeMotion.scan();
}

/* ───────── growth: is each muscle getting stronger, and is it getting enough sets ───────── */
const WEEKS = 8, STATE = { up: ['Getting stronger', '↑'], flat: ['Holding steady', '→'], down: ['Slipping', '↓'], none: ['Not enough yet', '·'] };
function slope(P) { const X = mean(P.map(p => p[0])), Y = mean(P.map(p => p[1])), d = P.reduce((s, p) => s + (p[0] - X) ** 2, 0); return d ? P.reduce((s, p) => s + (p[0] - X) * (p[1] - Y), 0) / d / Y * 100 : 0; }
function growth(want) {
  const t = U().today(), from = dayAt(t, -7 * WEEKS), by = {}, lifts = [...new Map(Object.values(window.forgeEx || {}).map(e => [e.name, e])).values()];
  /* four full weeks. Before today's workout they end yesterday, or a steady week would look like a missed set */
  const m = dayAt(t, lifts.some(e => U().history(e.name).some(h => h.date === t)) ? -27 : -28);
  Object.keys(want).forEach(g => { by[g] = { lifts: [], sets: 0, first: null, want: want[g] }; });
  lifts.forEach(e => { const b = by[e.groups && e.groups[0]]; if (!b) return; const H = U().history(e.name).filter(h => h.date <= t && h.date >= from); H.forEach(h => { if (h.date >= m) b.sets += h.sets.length; if (!b.first || h.date < b.first) b.first = h.date; });
    const P = H.map(h => [h.date, Math.max(...h.sets.map(s => s.w > 0 && s.r > 0 ? U().e1rm(s.w, Math.min(s.r, 20)) : 0))]).filter(p => p[1] > 0).reverse(); if (P.length >= 3 && gap(P[0][0], P[P.length - 1][0]) >= 14) b.lifts.push({ name: e.name, n: P.length, pct: slope(P.map(p => [gap(P[0][0], p[0]) / 7, p[1]])) }); });
  Object.values(by).forEach(b => { const w = b.first ? clamp(Math.ceil((gap(b.first, t) + 1) / 7), 1, 4) : 4; b.week = b.sets / w; const n = b.lifts.reduce((s, l) => s + l.n, 0); b.n = n; b.pct = n ? b.lifts.reduce((s, l) => s + l.pct * l.n, 0) / n : null; b.state = b.pct == null ? 'none' : b.pct > .4 ? 'up' : b.pct < -.4 ? 'down' : 'flat'; b.enough = b.week >= b.want * .8; }); return by;
}
/* colour is the strength trend, brightness is the weekly sets. No trend, no colour */
function light(by) { const lit = {}, tone = {}; Object.keys(by).forEach(g => { const b = by[g]; if (b.state === 'none') return; lit[g] = .55 + .45 * clamp(b.week / (b.want || 1), 0, 1); tone[g] = { up: 1, flat: .5, down: 0 }[b.state]; }); return { lit, tone }; }
const setsLine = b => `${one(b.week)} sets a week, plan is ${b.want}`;
function rows(by, names, pick, esc, name) { return names.slice().sort((a, b) => (by[a].state === 'none') - (by[b].state === 'none')).map(g => { const b = by[g]; return `<button class="fx-vol gr" data-muscle="${g}" data-state="${b.state}" aria-pressed="${g === pick}"><span>${name(g)}</span><span class="gs"><i aria-hidden="true">${STATE[b.state][1]}</i>${{ up: 'Stronger', flat: 'Steady', down: 'Slipping', none: 'Too early' }[b.state]}</span><b>${one(b.week)}<em> of ${b.want}</em></b></button>`; }).join(''); }
function info(b, name) {
  const esc = U().esc, L = b.lifts.slice().sort((x, y) => y.n - x.n), pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}% a week`;
  const next = b.state === 'none' ? 'Needs one lift with 3 sessions over at least 2 weeks. Nothing is guessed until then.' : b.state === 'up' ? b.enough ? 'Stronger, with enough sets. Keep going.' : 'Stronger even on fewer sets than planned.' : b.enough ? b.state === 'down' ? 'Sets are there, strength is not. Check sleep, food and rest.' : 'Sets are there. Try for one more rep.' : 'Below the planned sets. Finish those first.';
  return `<div class="mm-top" data-state="${b.state}"><h3>${name}</h3><p>${STATE[b.state][0]}</p></div>${L.length ? `<ul class="fx-recs">${L.slice(0, 3).map(l => `<li><span>${esc(l.name)}<i>${plural(l.n, 'session')}</i></span><b>${pc(l.pct)}</b></li>`).join('')}</ul>` : ''}<p class="fx-note">${setsLine(b)}. ${next}${L.length ? ' Strength is an estimated one-rep max, last 8 weeks.' : ''}</p>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-twin]')) openTwin(); });
window.forgePast = { last, diff, ghost, race, shape, start, today, ahead, goal, moment, growth, light, rows, info, openTwin };
})();
