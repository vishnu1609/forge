/* FORGE: the one decision of the day, and where a moved workout goes.
   Everything here is plain arithmetic on numbers the caller passes in, so every answer can show its reasons.
   Check-in answers stay on this phone and in the private database. They are never given to the coach. */
(() => {
'use strict';
const D = () => window.forgeStore, DATE = /^\d{4}-\d\d-\d\d$/, IDS = ['upper-a', 'lower-a', 'upper-b', 'lower-b', 'boxing'], CALLS = ['push', 'normal', 'easy', 'rest'], TIMES = [20, 35, 50, 0]; /* 0 = the full session */
const SORE = ['None', 'Some', 'Very'], ENERGY = ['Low', 'OK', 'High'];

/* one record per day. A field that is not understood is dropped, so a damaged file or backup cannot reach the screen */
function ok(x) {
  if (!x || typeof x !== 'object') return null; const o = {}, n = v => typeof v === 'number' && isFinite(v);
  ['sore', 'energy'].forEach(k => { if ([0, 1, 2].includes(x[k])) o[k] = x[k]; }); if (x.time === 0 || Number.isInteger(x.time) && x.time >= 15 && x.time <= 120) o.time = x.time; ['skip', 'home', 'keep'].forEach(k => { if (x[k] === true) o[k] = true; });
  if (Array.isArray(x.out)) { const l = x.out.filter(t => typeof t === 'string' && t.length < 80).slice(0, 20); if (l.length) o.out = l; }
  if (CALLS.includes(x.pick)) o.pick = x.pick; if (x.id === '' || IDS.includes(x.id)) o.id = x.id; ['said', 'mv', 'at'].forEach(k => { if (n(x[k]) && x[k] > 0) o[k] = x[k]; });
  return Object.keys(o).length ? o : null;
}
const all = () => { const d = D().get('day', {}); return d && typeof d === 'object' ? d : {}; };
const get = ds => ok(all()[ds]) || {};
/* null removes a field */
function set(changes) {
  const d = all(), at = Date.now(); for (const ds in changes) { const x = { ...(d[ds] || {}), ...changes[ds], at }; for (const k in x) if (x[k] == null) delete x[k]; d[ds] = x; } D().put('day', d);
}

/* Points. Two or more reasons to hold back make it Easy, four make it Rest. Push needs a good sign and nothing against it. */
function decide(c) {
  const has = v => typeof v === 'number', any = has(c.rec) || has(c.sore) || has(c.energy); if (!any) return null; const P = [];
  if (has(c.rec)) P.push({ k: 'rec', p: c.rec >= 67 ? 1 : c.rec >= 34 ? 0 : -2, t: `recovery is ${c.rec}%` });
  if (has(c.sore)) P.push({ k: 'sore', p: -c.sore, t: ['nothing is sore', 'you are a bit sore', 'you are very sore'][c.sore] });
  if (has(c.energy)) P.push({ k: 'energy', p: c.energy - 1, t: ['energy is low', 'energy is fine', 'energy is high'][c.energy] });
  if (c.again) P.push({ k: 'again', p: -1, t: `you trained ${c.kind === 'lower' ? 'legs' : 'upper body'} yesterday` });
  if (c.streak >= 4) P.push({ k: 'streak', p: -1, t: `you trained ${c.streak} days in a row` });
  const food = c.food && c.food.logged >= 2 && c.food.pro < c.food.goal * .7; let sum = P.reduce((t, x) => t + x.p, 0); const low = P.filter(x => x.p < 0);
  /* no WHOOP score: feeling good and not sore is the good sign */
  if (!has(c.rec) && c.sore === 0 && c.energy >= 1) sum += 1;
  let v = sum <= -4 ? 'rest' : sum <= -2 ? 'easy' : sum >= 1 && !low.length ? 'push' : 'normal', held = '';
  if (v === 'push' && food) { v = 'normal'; held = `you logged ${c.food.pro} of ${c.food.goal} g protein yesterday`; }
  if (c.deload && v !== 'rest') v = 'easy';
  /* the reasons that decided it, strongest first */
  const good = P.filter(x => x.p >= 0), use = held ? [held] : (v === 'push' || !low.length ? good : low.sort((a, b) => a.p - b.p)).map(x => x.t).slice(0, 2), because = use.join(' and ');
  return { v, because: c.deload && v === 'easy' ? 'this is your deload week' : because, sum };
}

/* Put every workout still to do this week on the days that are left.
   Never two leg days or two upper days next to each other, one workout a day, as few changes as possible. */
function shuffle(c) {
  const open = c.days.filter(d => d >= c.from && !c.done[d] && d !== c.off), did = Object.values(c.done).filter(Boolean), todo = c.days.filter(d => d >= (c.since || '') && c.plan[d] && !c.done[d] && !did.includes(c.plan[d])).map(d => ({ id: c.plan[d], d })), sun = c.days[6]; let best = null;
  const near = (x, y) => x && y && x !== 'box' && x === y;
  const cost = put => {
    if (c.pin && put[todo.findIndex(t => t.id === c.pin.id)] !== c.pin.d) return Infinity;
    const at = {}; c.days.forEach(d => { at[d] = c.done[d] && c.kind(c.done[d]); }); put.forEach((d, i) => { if (d) at[d] = c.kind(todo[i].id); });
    for (let i = 0; i < 7; i++) if (put.includes(c.days[i]) && near(at[c.days[i]], at[c.days[i - 1]]) || put.includes(c.days[i + 1]) && near(at[c.days[i]], at[c.days[i + 1]])) return Infinity;
    if (put.includes(sun) && near(at[sun], c.next)) return Infinity;
    let s = 0, run = 0; put.forEach((d, i) => { s += !d ? (c.kind(todo[i].id) === 'box' ? 8 : 30) : d === todo[i].d ? 0 : 2 + (d === sun ? c.sunday || 3 : 0); put.forEach((e, j) => { if (j > i && d && e && e < d) s += c.order || 1; }); }); c.days.forEach(d => { run = at[d] ? run + 1 : 0; if (run > 4) s += 2; }); return s;
  };
  const go = (i, put) => { if (i === todo.length) { const s = cost(put); if (s < Infinity && (!best || s < best.s)) best = { s, put: put.slice() }; return; } open.forEach(d => { if (!put.includes(d)) go(i + 1, [...put, d]); }); go(i + 1, [...put, '']); };
  go(0, []); if (!best) return null; const plan = {}, moved = [], dropped = []; c.days.forEach(d => { if (!c.done[d]) plan[d] = d >= (c.since || '') ? '' : c.plan[d] || ''; });
  best.put.forEach((d, i) => { const t = todo[i]; if (!d) { dropped.push(t.id); if (t.d < c.from) plan[t.d] = t.id; } else { plan[d] = t.id; if (d !== t.d) moved.push({ id: t.id, from: t.d, to: d }); } }); return { plan, moved, dropped };
}
/* the next meal, due from half an hour before its time. When several were missed, the latest one counts: nobody eats breakfast at two */
const clockMin = t => { const m = /^(\d{1,2}):(\d\d)\s*([AP])M$/i.exec(String(t).trim()); return m && m[1] >= 1 && m[1] <= 12 && m[2] < 60 ? m[1] % 12 * 60 + +m[2] + (/p/i.test(m[3]) ? 720 : 0) : null; };
function next(meals, now) { const l = (Array.isArray(meals) ? meals : []).filter(m => m && !m.done && clockMin(m.t) != null).sort((a, b) => clockMin(a.t) - clockMin(b.t)), due = l.filter(m => now >= clockMin(m.t) - 30).pop(); return due ? { i: due.i, due: true } : l.length ? { i: l[0].i, due: false } : null; }
/* ───────── how long a session takes, and a shorter one ─────────
   Worked out from the plan's own reps, tempo and rest: a minute to change station and five to warm up. `pace` is his own workouts against that sum. */
const span = e => { const t = e.meters ? 40 : e.hi * (/each/.test(e.unit) ? 2 : 1) * (String(e.tempo).match(/\d/g) || [3]).reduce((a, b) => a + +b, 0); return t; };
const lift = (e, n) => n ? 60 + n * (span(e) + e.rest) - e.rest : 0;
const mins = (L, pace = 1) => Math.round((300 + L.reduce((t, x) => t + lift(x.e, x.n), 0)) / 60 * pace);
/* the first two lifts always stay. Then the next lifts at two sets, in plan order, then sets go back on while they fit */
function fit(L, m, pace) {
  if (!m || mins(L, pace) <= m) return L; const out = [];
  L.forEach((x, i) => { const n = Math.min(x.n, i < 2 ? 3 : 2); if (mins([...out, { ...x, n }], pace) <= m) out.push({ ...x, n }); else if (i < 2) out.push({ ...x, n: Math.min(x.n, 2) }); });
  for (let go = true; go;) { go = false; for (const x of out) { const full = L.find(y => y.e === x.e).n; if (x.n >= full) continue; x.n++; if (mins(out, pace) <= m) { go = true; break; } x.n--; } } return out;
}
/* the same day with dumbbells and a floor, no bench */
const HOME = { 'upper-a': ['DB Floor Press', 'DB Overhead Press (standing)', 'DB Lateral Raise', 'DB Overhead Tricep Extension'], 'lower-a': ['DB Goblet Squat', 'DB Single-Leg RDL', 'DB Reverse Lunge', 'Dead Bug'], 'upper-b': ['DB One-Arm Row', 'DB Lateral Raise', 'DB Hammer Curl', 'Dead Bug'], 'lower-b': ['DB Reverse Lunge', 'DB Single-Leg RDL', 'DB Goblet Squat', 'Dead Bug'] };
/* ───────── pain ─────────
   What each lift clearly loads: b lower back, k knee, h hip, s shoulder, e elbow. A swap never loads the part that hurts. A lift that is not listed is never offered. */
const PART = { b: 'Lower back', k: 'Knee', h: 'Hip', s: 'Shoulder', e: 'Elbow', o: 'Other' };
const LOADS = { 'barbell flat bench press': 'se', 'machine shoulder press': 'se', 'incline dumbbell press (30°)': 'se', 'pec deck fly': 's', 'cable lateral raise (cross-body)': 's', 'cable face pull (rope, high)': 's', 'dips (upright torso, tricep focus)': 'se', 'overhead cable tricep extension (rope)': 'se', 'cable pushdown (v-bar)': 'e', 'barbell shrugs (heavy)': 'b', 'dumbbell shrugs (heavy)': 'b',
  'barbell back squat (high bar)': 'bkh', 'barbell romanian deadlift': 'bh', 'leg press (narrow stance, quad focus)': 'kh', 'seated leg curl': 'k', 'machine hip adduction': 'h', 'standing calf raise (machine)': '', 'seated calf raise': '', "farmer's walk (heavy dbs)": 'bs', 'dead bug': '', 'pallof press (cable)': '', 'wrist curl + reverse wrist curl (superset)': 'e',
  'chest-supported row (machine or db)': 'se', 'weighted chin-ups (supinated grip)': 'se', 'seated cable row': 'bse', 'straight-arm cable pulldown': 's', 'high-to-low cable fly': 's', 'reverse pec deck fly': 's', 'single-arm cable lateral raise (behind body)': 's', 'incline dumbbell curl (45° bench)': 'se', 'reverse ez bar curl': 'e', 'hammer curl (alternating)': 'e', 'reverse crunch (decline bench)': 'b',
  'bulgarian split squat (dumbbells)': 'kh', 'single-leg romanian deadlift (dumbbell)': 'bh', 'leg extension': 'k', 'hip thrust (barbell)': 'bh', 'hip abductor machine': 'h', 'lying leg raise (flat bench)': 'bh', 'cable crunch (kneeling)': 'bk', 'hyperextension (back extension)': 'bh',
  'db goblet squat': 'bkh', 'db single-leg rdl': 'bh', 'db floor press': 'e', 'db one-arm row': 'bse', 'db overhead press (standing)': 'bse', 'db lateral raise': 's', 'db reverse lunge': 'kh', 'db hammer curl': 'e', 'db overhead tricep extension': 'se', 'cable fly (mid-height)': 's', 'standing cable reverse fly': 's' };
const eased = (name, part) => { const l = LOADS[name]; return l != null && part in PART && part !== 'o' && !l.includes(part); };
window.forgeDay = { next, mins, fit, lift, HOME, PART, LOADS, eased, ok, get, all, set, decide, shuffle, SORE, ENERGY, TIMES, DATE };
})();
