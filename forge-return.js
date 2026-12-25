/* Reasons to come back: how steady the last four weeks were, where weight, waist and the main lifts are heading, and the panther marking a real milestone.
   Everything is worked out on this phone from the logs. When there is too little to go on, it says so instead of guessing. */
(function () {
'use strict';
const U = () => window.forgeUI, $ = s => document.querySelector(s), read = (k, d) => { try { const v = JSON.parse(localStorage.getItem('forge_' + k)); return v == null ? d : v; } catch { return d; } };
const nice = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), wday = d => U().parse(d).toLocaleDateString('en-GB', { weekday: 'long' }), mean = l => l.reduce((s, x) => s + x, 0) / l.length, DAY = 864e5;
const gap = (a, b) => Math.round((U().parse(b) - U().parse(a)) / DAY), days = () => [...new Set([...read('workout', []), ...read('sessions', [])].map(l => l && l.date).filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && d <= U().today()))].sort();

/* ───────── consistency: this week and the three before it ───────── */
function consist() {
  const A = U().act, t = U().today(), did = days(), on = new Set(did), m = A.monday(t), D = Array.from({ length: 28 }, (_, i) => A.dayAt(m, i - 21)), out = D.map(d => ({ d, k: 'x', s: d > t ? 'still to come' : 'before you started' }));
  out.forEach((o, i) => {
    if (!did.length || o.d < did[0] || o.d > t) return; const id = A.idOn(o.d); if (on.has(o.d)) { o.k = 't'; o.s = 'trained'; return; } if (o.d === t) { if (id) o.s = 'today'; else { o.k = 'r'; o.s = 'planned rest'; } return; }
    if (!id) { o.k = 'r'; o.s = 'planned rest'; return; }
    /* the same workout done on another day of that week is not a miss */
    const w = D.slice(i - i % 7, i - i % 7 + 7).find(d => d <= t && A.doneOn(d) === id); if (w) { o.k = 'r'; o.s = `rest, done on ${wday(w)} instead`; } else { o.k = 'm'; o.s = 'missed'; }
  });
  const miss = out.filter(o => o.k === 'm'), last = miss.pop(); if (last) { last.k = 'g'; last.s = 'missed, forgiven'; }
  const all = out.filter(o => o.k !== 'x').length, kept = out.filter(o => o.k === 't' || o.k === 'r').length; return { D: out, all, kept, free: last, missed: miss.length, score: all >= 7 ? Math.round((kept + (last ? 1 : 0)) / all * 100) : null };
}
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>', NAME = { t: 'Trained', r: 'Planned rest', g: 'Missed, forgiven', m: 'Missed' };
function openConsist() {
  const c = consist(), row = i => { const w = c.D.slice(i, i + 7), a = +w[0].d.slice(8), b = +w[6].d.slice(8); return `<span>${a}–${b}</span>${w.map(o => `<i class="${o.k}" role="img" aria-label="${wday(o.d)} ${nice(o.d)}: ${o.s}">${o.k === 't' ? TICK : o.k === 'r' ? 'R' : ''}</i>`).join('')}`; };
  const grid = `<div class="rt-gd"><em></em>${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<em aria-hidden="true">${d}</em>`).join('')}${[0, 7, 14, 21].map(row).join('')}</div><div class="rt-key" aria-hidden="true">${Object.keys(NAME).filter(k => c.D.some(o => o.k === k)).map(k => `<span><i class="${k}"></i>${NAME[k]}</span>`).join('')}</div>`;
  const top = c.score == null ? `<h1>Too early to say</h1><p class="rt-ld">${c.all ? `Your score starts after 7 days on the plan. This is day ${c.all}.` : 'Your score starts with your first workout.'}</p>` : `<div class="rt-sc"><b>${c.score}</b><p>out of 100, last 4 weeks.<br>You kept ${c.kept === c.all ? `all ${c.all}` : `${c.kept} of ${c.all}`} days${c.free ? ', and one is forgiven' : ''}.</p></div>`;
  const say = c.free && !c.missed ? `${wday(c.free.d)} did not happen, and that is fine. One missed day in any 4 weeks costs nothing.` : 'Rest days count as kept. You planned them, and you grow on them.';
  U().openSheet(`<div class="rt">${top}${c.all ? grid : ''}<p class="rt-ld">${say}</p></div>`, { title: 'Consistency', kind: 'upper' });
}

/* ───────── forecast to week 32 ─────────
   Weight and waist: the plan already expects a certain change each week, with a break and a small bulk in it. The logs show what share of that change really happens, and that share is carried forward.
   Lifts: the gain per week over the last ten weeks, fading as the weeks go on. The range covers how much the logs scatter. */
const WAIST = [[0, 35], [4, 34], [8, 33], [16, 32], [24, 31], [28, 30], [32, 30]], along = (P, w) => { const i = Math.max(1, P.findIndex(p => p[0] >= w)), [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (w - a[0]) / (b[0] - a[0]); };
const MAIN = [['Squat', /barbell back squat/i], ['Bench press', /barbell.*bench press/i], ['Romanian deadlift', /barbell romanian/i], ['Hip thrust', /hip thrust/i]], END = 32;
function line(P) { const X = mean(P.map(p => p[0])), Y = mean(P.map(p => p[1])), S = P.reduce((s, p) => s + (p[0] - X) ** 2, 0); if (S < 1e-6) return null; const k = P.reduce((s, p) => s + (p[0] - X) * (p[1] - Y), 0) / S, e = Math.sqrt(P.reduce((s, p) => s + (p[1] - Y - k * (p[0] - X)) ** 2, 0) / Math.max(1, P.length - 2) / S); return { k, e }; }
/* enough entries, over three weeks, and a recent one */
function ready(P, n) { const t = U().today(), l = P[P.length - 1]; if (P.length < n) return { have: P.length }; const last = gap(l.date, t); if (last > 21) return { have: n, why: 'old', last: l.date }; const s = gap(P[0].date, l.date); return s < 21 ? { have: n, why: 'short', left: 21 - s } : null; }
const recent = (P, w) => { const from = U().iso(new Date(Date.now() - w * 7 * DAY)); return P.filter(p => p.date >= from && p.date <= U().today()); };
function weekly(P) { const by = {}; P.forEach(p => { const m = U().act.monday(p.date); (by[m] = by[m] || []).push(p); }); return Object.keys(by).sort().map(m => { const l = by[m]; return [Math.max(0, mean(l.map(p => p.w))), mean(l.map(p => p.y))]; }); }
function body(f, need, path, least) {
  const u = U(), first = days()[0], start = first && u.act.monday(first), every = u.bodyLog(f).filter(p => p.date <= u.today()), P = recent(every, 10).map(p => ({ ...p, w: u.weekOf(p.date) })), no = ready(P, need); if (no) return { need, ...no, have: Math.min(no.have, need) };
  const now = u.weekOf(u.today()), Q = P.filter(p => start && p.date >= start), xs = Q.map(p => path(p.w)); if (Q.length < need || Math.max(...xs) - Math.min(...xs) < (f === 'weight' ? 1 : .5)) return { need, have: need, why: 'flat' };
  const L = line(Q.map((p, i) => [xs[i], p.y])), k = Math.max(-1, Math.min(1.5, L.k)), l = P[P.length - 1], y = f === 'weight' ? mean(P.filter(p => gap(p.date, l.date) < 7).map(p => p.y)) : l.y, togo = path(END) - path(now), half = Math.max(least, 2 * L.e * Math.abs(togo), Math.abs(k * togo) * .25), mid = w => y + k * (path(w) - path(now)), h = w => half * (w - now) / (END - now);
  return { n: Q.length, now, y, past: weekly(Q), fast: L.k > 1.5, up: L.k < 0 && togo < 0, lo: w => mid(w) - h(w), hi: w => mid(w) + h(w) };
}
function strength(re) {
  const u = U(), names = [...new Set(read('workout', []).map(l => l && l.exercise).filter(n => n && re.test(n)))], H = names.map(n => u.history(n)).sort((a, b) => b.length - a.length)[0] || [], P = recent(H.filter(h => h.sets.some(s => s.w > 0)).map(h => ({ date: h.date, y: Math.max(...h.sets.map(s => u.e1rm(s.w, s.r))) })).reverse(), 10).map(p => ({ ...p, w: u.weekOf(p.date) })), no = ready(P, 5); if (no) return { need: 5, ...no, have: Math.min(no.have, 5) };
  const now = u.weekOf(u.today()), t0 = P[0].date, L = line(P.map(p => [gap(t0, p.date) / 7, p.y])), y = mean(P.slice(-3).map(p => p.y)), cap = y * .02, a = Math.max(-cap, Math.min(cap, L.k - L.e)), b = Math.max(-cap, Math.min(cap, L.k + L.e)), fade = (n, h) => h / Math.LN2 * (1 - 2 ** (-n / h)), G = w => [a, b].flatMap(p => [y + p * fade(w - now, 12), y + p * fade(w - now, 4)]), h = w => (w - now) / (END - now);
  return { n: P.length, now, y, past: weekly(P), lo: w => Math.min(...G(w)) - h(w), hi: w => Math.max(...G(w)) + h(w) };
}
function forecast() { const W = body('weight', 6, U().expect, 1), S = body('waist', 4, w => along(WAIST, w), .5); return { over: U().weekOf(U().today()) >= END - 1, weight: W, waist: S, lifts: MAIN.map(([name, re]) => ({ name, ...strength(re) })) }; }
const ends = f => [Math.round(f.lo(END)), Math.round(f.hi(END))], span = (f, u) => { const [a, b] = ends(f); return a === b ? `about ${a} ${u}` : `${a} to ${b} ${u}`; };
function chart(f, name, unit, goal) {
  const X = w => 6 + w / END * 308, W = Array.from({ length: 9 }, (_, i) => f.now + (END - f.now) * i / 8), all = [...f.past.map(p => p[1]), f.y, ...W.map(f.lo), ...W.map(f.hi), ...(goal ? [goal] : [])], mn = Math.min(...all), mx = Math.max(...all), Y = v => 12 + (mx - v) / (mx - mn || 1) * 74, pt = (w, v) => `${X(w).toFixed(1)} ${Y(v).toFixed(1)}`, x = X(f.now), past = [...f.past.filter(p => p[0] < f.now - .3), [f.now, f.y]];
  return `<svg viewBox="0 0 320 112" role="img" aria-label="${name}: now about ${U().kg(Math.round(f.y * 10) / 10)} ${unit}, ${span(f, unit)} by week 32"><path class="bd" d="M${W.map(w => pt(w, f.hi(w))).join('L')}L${W.slice().reverse().map(w => pt(w, f.lo(w))).join('L')}Z"/>${goal ? `<path class="gl" d="M6 ${Y(goal).toFixed(1)}H314"/>` : ''}<path class="ln" d="M${past.map(p => pt(p[0], p[1])).join('L')}"/><circle cx="${x.toFixed(1)}" cy="${Y(f.y).toFixed(1)}" r="5"/>${x > 70 ? '<text x="6" y="108">Week 1</text>' : ''}<text x="${Math.max(18, x).toFixed(1)}" y="108" text-anchor="middle">Now</text>${x < 245 ? '<text x="314" y="108" text-anchor="end">Week 32</text>' : ''}</svg>`;
}
const box = (t, v, c, p) => `<section class="rt-fc"><div><h2>${t}</h2><b>${v}</b></div>${c}<p>${p}</p></section>`;
const wait = (t, f, s, one) => box(t, `${f.have} of ${f.need}`, `<div class="rt-br" aria-hidden="true"><i style="width:${f.have / f.need * 100}%"></i></div>`, f.why === 'old' ? `Your last ${one} was on ${nice(f.last)}, too long ago to forecast from. A few new ones bring this back.` : f.why === 'short' ? `Enough entries, but they cover too few days. The forecast can start in about ${f.left} ${f.left === 1 ? 'day' : 'days'}.` : f.why === 'flat' ? 'These come from weeks when the plan expects almost no change, so there is no pace to go on yet.' : s);
const plural = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`;
function openForecast() {
  const F = forecast(), { weight: W, waist: S } = F, on = F.lifts.filter(l => !l.need), off = F.lifts.filter(l => l.need).sort((a, b) => b.have - a.have), any = !W.need || !S.need || on.length; let h = '';
  if (F.over) h = '<h1>Week 32</h1><p class="rt-ld">This is the end of the plan, so there is nothing left to forecast. Your real numbers are on Progress.</p>';
  else {
    if (!any) h = '<h1>Too early to say</h1><p class="rt-ld">FORGE shows a forecast only when your own logs can support one.</p>';
    if (!W.need) h += box('Weight', span(W, 'kg'), chart(W, 'Weight', 'kg', 94), `${plural(W.n, 'weigh-in')}. ${W.up ? 'Your weight is going up right now, and this carries that on.' : W.fast ? 'You are losing faster than the plan expects, so this assumes it slows.' : 'Dotted line: your goal, 91 to 95 kg.'}`);
    if (!S.need) { const [a, b] = ends(S); h += box('Waist', span(S, 'in'), chart(S, 'Waist', 'in', 30), `${plural(S.n, 'tape check')}. ${S.y <= 30 ? 'You are at your 30 in goal.' : a > 30 ? 'Your 30 in goal is likely after week 32.' : b <= 30 ? 'You are on course for your 30 in goal.' : 'Your 30 in goal is within reach by week 32.'}`); }
    on.forEach(l => { h += box(l.name + ' max', span(l, 'kg'), chart(l, l.name + ' max', 'kg'), `${plural(l.n, 'session')}. ${l.lo(END) + l.hi(END) < l.y * 2 ? 'It has been slipping lately, and this carries that on.' : 'Gains get slower as the weeks go on.'}`); });
    if (W.need) h += wait('Weight', W, 'Weigh-ins, over at least 3 weeks. Three mornings a week is plenty.', 'weigh-in'); if (S.need) h += wait('Waist', S, 'Tape checks, a week apart.', 'tape check');
    if (!on.length) h += wait(off[0].name, off[0], 'Sessions with a weight logged. Each main lift counts on its own.', 'session'); else if (off.length) h += `<p class="fx-note">Not enough sessions yet: ${off.map(l => `${l.name.toLowerCase().replace('romanian', 'Romanian')} ${l.have} of 5`).join(', ')}.</p>`;
    if (any) h += '<details class="fx-more"><summary>How this is worked out</summary><p>Only from your own logs of the last 10 weeks. For weight and waist, FORGE checks how much of the plan’s expected change really happens and carries that on, with the diet break and the small bulk included. For lifts, it carries on your weekly gain and lets it fade. Weeks you skip push week 32 back. It is an estimate, not a promise.</p></details>';
  }
  U().openSheet(`<div class="rt">${h}</div>`, { title: 'Where this is heading', kind: 'upper' });
}

/* ───────── milestones: each one once, on the day it happens ───────── */
const LIFT = { Squat: 'squat', 'Bench press': 'bench press', 'Romanian deadlift': 'Romanian deadlift', 'Hip thrust': 'hip thrust' };
function earned() {
  const u = U(), t = u.today(), kg = u.kg, out = [], add = (id, p, h, s, share) => out.push({ id, p, h, s, share });
  MAIN.forEach(([name, re]) => [...new Set(read('workout', []).map(l => l && l.exercise).filter(n => n && re.test(n)))].forEach(ex => {
    const H = u.history(ex).slice().reverse().filter(h => h.sets.some(s => s.w > 0)), top = h => Math.max(...h.sets.map(s => s.w)); if (H.length < 2 || H[H.length - 1].date !== t) return; const now = top(H[H.length - 1]), was = Math.max(...H.slice(0, -1).map(top)), M = Math.floor(now / 20) * 20; if (M < 60 || M > 300 || was >= M) return;
    const r = Math.max(...H[H.length - 1].sets.filter(s => s.w === now).map(s => s.r)); add(`lift:${LIFT[name]}:${M}`, 4, `${M} kg ${LIFT[name]}`, `First time at ${kg(now)} kg, for ${r} ${r === 1 ? 'rep' : 'reps'}. You started at ${kg(top(H[0]))} kg on ${nice(H[0].date)}.`, { lift: ex, big: String(M), unit: 'kg', line: name });
  }));
  /* a new low over the last seven days, so one light morning does not count */
  const B = u.bodyLog('weight').filter(p => p.date <= t), week = d => { const l = B.filter(p => p.date <= d && gap(p.date, d) < 7); return l.length > 1 ? mean(l.map(p => p.y)) : null; };
  if (B.length > 3 && B[B.length - 1].date === t) { const a = B[0].y, steps = d => { const v = week(d); return v == null ? 0 : Math.floor((a - v) / 5 + 1e-9); }, n = steps(t); if (n > 0 && B.slice(0, -1).every(p => steps(p.date) < n)) add(`down:${n * 5}`, 3, `${n * 5} kg down`, `Your 7-day average is ${kg(Math.round(week(t) * 10) / 10)} kg. You started at ${kg(a)} kg on ${nice(B[0].date)}.`); }
  const S = u.bodyLog('waist').filter(p => p.date <= t);
  if (S.length > 1 && S[S.length - 1].date === t) { const a = S[0], y = S[S.length - 1].y, low = Math.min(...S.slice(0, -1).map(p => p.y)), from = `You started at ${kg(a.y)} in on ${nice(a.date)}.`, n = Math.floor((a.y - y) / 2 + 1e-9); if (y <= 30 && low > 30) add('waist:30', 5, '30 in waist', `This was your goal, and you got there. ${from}`); else if (n > 0 && (a.y - low) / 2 < n) add(`waist:-${n * 2}`, 2, `${n * 2} in off your waist`, `${kg(y)} in today. ${from}`); }
  const D = days(); if (D[D.length - 1] === t && [10, 25, 50, 100, 150, 200, 300].includes(D.length)) add(`days:${D.length}`, 1, `${D.length} workouts`, `Number ${D.length} was today. The first was on ${nice(D[0])}.`, { lift: 'idle', big: String(D.length), unit: '', line: 'workouts done' });
  return out.sort((a, b) => b.p - a.p);
}
let due = false, mile = null, tid;
function look() {
  if (!due || !U() || document.hidden) return; const f = document.activeElement; if (document.body.classList.contains('in-workout') || document.body.classList.contains('has-sheet') || $('#forgeLoader') || f && f.matches('input, textarea, select')) return; due = false;
  const seen = read('miles', []), S = Array.isArray(seen) ? seen : [], L = earned().filter(m => !S.includes(m.id)); if (!L.length) return; localStorage.setItem('forge_miles', JSON.stringify([...S, ...L.map(m => m.id)].slice(-200))); openMile(L[0], L.slice(1));
}
function openMile(m, more) {
  mile = m; const { esc } = U(), el = U().openSheet(`<div class="rt-ml"><div class="fx-cat" aria-hidden="true"></div><div class="rt-mb"><h1>${esc(m.h)}</h1><p class="rt-ld">${esc(m.s)}${more.length ? ` Also today: ${esc(more.map(x => x.h).join(', '))}.` : ''}</p><div class="rt-bt"><button class="fx-go" data-sheet="close">Keep going</button>${m.share ? '<button class="fx-quiet" data-mileshare>Share</button>' : ''}</div></div></div>`, { title: 'Milestone', kind: 'upper' });
  if (window.forgeMotion) window.forgeMotion.milestone(el.querySelector('.rt-ml'));
}
const soon = ms => { clearTimeout(tid); tid = setTimeout(look, ms); };
window.addEventListener('forge:dirty', () => { due = true; soon(900); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-consist]')) return openConsist(); if (e.target.closest('[data-forecast]')) return openForecast();
  if (e.target.closest('[data-mileshare]') && mile && mile.share) { const s = mile.share; window.forgeShare.open({ kind: /squat|deadlift|thrust/i.test(s.lift) ? 'lower' : 'upper', lift: s.lift, k: /squat|deadlift|thrust/i.test(s.lift) ? .85 : .12, top: 'Milestone', big: s.big, unit: s.unit, lines: [s.line], date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) }); return; }
  if (due) soon(700);
});
window.forgeReturn = { consist, forecast, earned };
})();
