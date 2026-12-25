/* FORGE: the coach's rules, as plain arithmetic. No screen, no storage, no AI, so every one can be tested on its own.
   Each answer carries the reason it was given. When there is too little to go on, the answer says so instead of guessing. */
(() => {
'use strict';
const num = v => typeof v === 'number' && isFinite(v), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mean = l => l.reduce((s, x) => s + x, 0) / l.length, list = l => Array.isArray(l) ? l : [], r2 = v => Math.round(v * 100) / 100;
const DATE = /^\d{4}-\d\d-\d\d$/, at = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)) / 864e5, gap = (a, b) => Math.round(at(b) - at(a));

/* ───────── 1. estimated one-rep max, with the reps he had left ─────────
   Epley: weight × (1 + reps / 30). A set of 8 with 2 left counts as 10 possible reps. "4 or more" counts as 4. */
const max = (w, r, left) => { if (!(num(w) && w > 0) || !(num(r) && r >= 1)) return 0; const n = r + (num(left) ? clamp(left, 0, 4) : 0); return n <= 1 ? w : w * (1 + n / 30); };
/* the best set of each session, oldest first. A set without an answer gets his usual answer on this lift, so starting to answer is not mistaken for getting stronger */
function sessions(H) {
  const h = list(H).filter(x => x && DATE.test(x.date) && Array.isArray(x.sets)), said = h.flatMap(x => x.sets).filter(s => s && num(s.left)).map(s => clamp(s.left, 0, 4)).sort((a, b) => a - b), usual = said.length ? said[said.length >> 1] : 0;
  return h.map(x => ({ date: x.date, y: Math.max(0, ...x.sets.filter(Boolean).map(s => max(s.w, s.r, num(s.left) ? s.left : usual))) })).filter(p => p.y > 0).sort((a, b) => a.date < b.date ? -1 : 1);
}
const WEEKS = 8, LEAST = 4;
/* up or down only when the line is steeper than its own scatter, and by at least a quarter of a percent a week */
function trend(P, today) {
  const l = list(P).filter(p => p && DATE.test(p.date) && num(p.y) && p.y > 0 && p.date <= today && gap(p.date, today) <= WEEKS * 7), n = l.length, wait = why => ({ s: 'wait', why, have: Math.min(n, LEAST), need: LEAST });
  if (n < LEAST) return wait('few'); const days = gap(l[0].date, l[n - 1].date); if (days < 14) return wait('short'); if (gap(l[n - 1].date, today) > 21) return wait('old');
  const X = l.map(p => gap(l[0].date, p.date) / 7), Y = l.map(p => p.y), mx = mean(X), my = mean(Y), S = X.reduce((s, x) => s + (x - mx) ** 2, 0), k = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / S, se = Math.sqrt(Y.reduce((s, y, i) => s + (y - my - k * (X[i] - mx)) ** 2, 0) / Math.max(1, n - 2) / S), sure = Math.abs(k) > se * 1.5 && Math.abs(k) / my >= .0025;
  return { s: !sure ? 'flat' : k > 0 ? 'up' : 'down', month: k * 30.4 / 7, week: k / my, now: mean(Y.slice(-2)), n, weeks: Math.max(2, Math.round(days / 7)) };
}

/* ───────── 2. weekly sets per muscle ─────────
   Sets where the muscle does the main work. FORGE's own ranges, built around the common advice of 10 to 20 hard sets a week for a big muscle.
   Muscles that also work hard in other lifts need fewer of their own. */
const RANGE = { chest: [10, 20], back: [10, 20], delts: [10, 22], quads: [10, 20], hams: [10, 18], triceps: [6, 14], biceps: [6, 14], traps: [4, 14], calves: [8, 16], core: [6, 16], glutes: [4, 12], adductors: [2, 8], forearms: [2, 10], obliques: [2, 8] };
const zone = (g, n) => !RANGE[g] || !num(n) ? '' : n < RANGE[g][0] ? 'low' : n > RANGE[g][1] ? 'high' : 'in';
/* rows: { g, plan, week (average sets done), state (up, flat, down, none), lifts: [{ name, sets, times, d }] }. At most one change: one set, on one lift */
function sets(c) {
  const no = (s, g) => ({ s, ...(g ? { g } : {}) }), rows = list(c && c.rows).filter(r => r && RANGE[r.g] && num(r.plan) && num(r.week) && r.plan >= 0 && r.week >= 0); if (!rows.length) return no('none');
  if (c.deload) return no('deload'); if (!(c.days >= 21)) return no('wait'); if (num(c.since) && c.since < 14) return no('settling');
  const short = rows.filter(r => r.week < RANGE[r.g][0] && r.week < r.plan * .8).sort((a, b) => a.week / a.plan - b.week / b.plan), did = r => r.week >= r.plan * .8, room = (r, d) => list(r.lifts).filter(l => l && l.times === 1 && num(l.sets) && l.sets + d >= 2 && l.sets + d <= 5 && Math.abs((l.d || 0) + d) <= 2);
  const make = (r, d) => { const L = room(r, d).sort((a, b) => d > 0 ? a.sets - b.sets : b.sets - a.sets); return L.length ? { s: 'change', g: r.g, d, lift: L[0].name, from: L[0].sets, to: L[0].sets + d, plan: r.plan, next: r.plan + d } : null; };
  /* too much first: it costs recovery. Then a muscle that slips while it already gets plenty */
  for (const r of rows.filter(r => did(r) && zone(r.g, r.plan) === 'high').sort((a, b) => b.plan / RANGE[b.g][1] - a.plan / RANGE[a.g][1])) { const x = make(r, -1); if (x) return { ...x, why: 'over' }; }
  for (const r of rows.filter(r => did(r) && r.state === 'down' && r.plan - 1 >= RANGE[r.g][0] && r.plan >= mean(RANGE[r.g])).sort((a, b) => b.plan - a.plan)) { const x = make(r, -1); if (x) return { ...x, why: 'tired' }; }
  if (short.length) return { ...no('finish', short[0].g), week: short[0].week, plan: short[0].plan };
  for (const r of rows.filter(r => did(r) && zone(r.g, r.plan) === 'low').sort((a, b) => a.plan / RANGE[a.g][0] - b.plan / RANGE[b.g][0])) { const x = make(r, 1); if (x) return { ...x, why: 'under' }; }
  /* more sets only help when there is food to recover with */
  if (!c.cut) for (const r of rows.filter(r => did(r) && r.state === 'flat' && r.plan + 1 <= RANGE[r.g][1]).sort((a, b) => (RANGE[b.g][1] - b.plan) - (RANGE[a.g][1] - a.plan))) { const x = make(r, 1); if (x) return { ...x, why: 'stuck' }; }
  return no('ok');
}

/* ───────── 3. a stuck lift: deload, new rep range, or swap ─────────
   The mildest step that has not been tried lately comes first. ago: days since that fix was last used, or nothing. */
const TRIED = 120;
function plateau(c) {
  if (!c || !(c.weeks >= 3)) return null; const lately = v => num(v) && v >= 0 && v <= TRIED, can = { reset: true, range: !!c.range && !lately(c.ranged), swap: !!c.alt };
  const k = !lately(c.reset) ? 'reset' : can.range ? 'range' : can.swap ? 'swap' : 'reset';
  const why = k === 'reset' ? c.down ? 'You are lifting less than before, so you may be tired. A lighter session comes first.' : lately(c.reset) ? 'There is no other close option, so go lighter once more.' : 'The mildest fix comes first: one lighter session, then build back up.' : k === 'range' ? `You already went lighter ${c.reset} days ago and it is stuck again. New reps are a new challenge for the same muscles.` : 'You already tried going lighter and changing the reps. A close match trains the same muscle in a new way.';
  return { k, why, more: ['reset', 'range', 'swap'].filter(x => x !== k && can[x]) };
}
/* from low reps up, from high reps down. Never heavier on a part that hurts */
function range(lo, hi, hurts) { if (!(num(lo) && num(hi) && lo >= 1 && hi >= lo && hi <= 30)) return null; const n = hi <= 6 ? [8, 10] : hi <= 8 ? [10, 12] : hi <= 12 ? [6, 8] : [8, 12]; return hurts && n[1] < hi ? null : n; }
/* the weight for a number of reps with about two left, rounded down to a step he can load */
function load(e, reps, step, low) { if (!(num(e) && e > 0 && num(reps) && reps >= 1 && num(step) && step > 0)) return 0; return Math.max(low > 0 ? low : step, r2(Math.floor(e / (1 + (reps + 2) / 30) / step + 1e-6) * step)); }

/* ───────── 4. a set that was far too hard or far too easy ─────────
   Far = two or more reps under the range, or three or more over it (or at the top with four left). Never more than 20% down or 10% up, and never up on a day meant to be easier. */
function fix(s, e, hold) {
  if (!s || !e || !(num(s.w) && s.w > 0) || !(num(s.r) && s.r >= 1) || !(e.step > 0) || !(num(e.lo) && num(e.hi) && e.hi >= e.lo)) return null;
  const left = num(s.left) ? clamp(s.left, 0, 4) : 0, low = e.low > 0 ? e.low : e.step, hard = s.r <= e.lo - 2 && left < 3, easy = s.r >= e.hi + 3 || s.r >= e.hi && left === 4; if (!hard && !easy || easy && hold) return null;
  const aim = Math.round((e.lo + e.hi) / 2), est = load(max(s.w, s.r, left), aim, e.step, low), n = v => r2(Math.round(v / e.step) * e.step);
  if (hard) { const w = Math.max(low, Math.min(r2(s.w - e.step), Math.max(est, n(s.w * .8)))); return w < s.w ? { w, r: aim, k: 'hard' } : null; }
  const w = Math.max(r2(s.w + e.step), Math.min(est, r2(Math.floor(s.w * 1.1 / e.step + 1e-6) * e.step))); return { w, r: aim, k: 'easy' };
}

/* ───────── 5. supersets ─────────
   Two lifts back to back, then one rest. Not for heavy lifts, for walks, or for lifts that tire the same muscles. */
const SWITCH = 20, KIN = { biceps: ['forearms', 'back'], back: ['forearms'], chest: ['triceps'], glutes: ['hams', 'quads'] };
function pair(a, b) {
  const no = why => ({ ok: false, why }), G = x => list(x && x.groups); if (!a || !b || !a.name || !b.name || a.name === b.name || !G(a).length || !G(b).length) return no('These two can’t be paired.');
  if (a.meters || b.meters) return no('A loaded walk needs its own rest.'); const heavy = [a, b].find(x => x.rest >= 120); if (heavy) return no('A heavy lift needs its full rest, so it stays on its own.');
  const kin = (x, y) => (KIN[G(x)[0]] || []).includes(G(y)[0]) ? G(y)[0] : ''; const near = kin(a, b) || kin(b, a); if (near) return { ok: false, why: 'Both tire the same muscles, so the second one would suffer.', g: near };
  const hit = G(a).slice(0, 2).find(g => g === G(b)[0]) || G(b).slice(0, 2).find(g => g === G(a)[0]); if (hit) return { ok: false, why: 'Both work the same muscle, so the second one would suffer.', g: hit };
  const n = Math.min(a.sets || 0, b.sets || 0), rest = Math.max(a.rest || 0, b.rest || 0); return { ok: true, rest, go: SWITCH, saves: Math.max(0, Math.round(n * ((a.rest || 0) + (b.rest || 0) - rest - SWITCH) / 60)) };
}

/* ───────── 6. what if ─────────
   Calories: 7,700 kcal is about a kilo, and bodies adapt, so only half to all of that is expected. It counts to the end of this phase, like a real change in FORGE.
   Missed weeks: the plan waits, so week 32 comes later and his lifts are that many weeks behind on the old date. Weight follows food, so missed training does not move it. */
function food(kcal, weeks) { if (!num(kcal) || !num(weeks) || weeks <= 0 || !kcal) return { a: 0, b: 0 }; const f = clamp(kcal, -300, 300) * 7 / 7700 * Math.min(weeks, 32); return { a: Math.min(f, f / 2), b: Math.max(f, f / 2) }; }
const missed = n => num(n) ? clamp(Math.round(n), 0, 4) : 0;
globalThis.forgeRules = { max, sessions, trend, RANGE, zone, sets, plateau, range, load, fix, pair, food, missed, SWITCH };
})();
