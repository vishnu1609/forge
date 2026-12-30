/* FORGE app layer: views, Today, workout mode, progress charts.
   Data lives in the same localStorage keys / Supabase tables as before:
   a workout entry is { date, session, exercise, weight, sets, reps:"8,8,7" }, one per weight used. */
(function () {
'use strict';

const API = () => window.forgeAPI;
const $ = (s, c) => (c || document).querySelector(s);
const $$ = (s, c) => [...(c || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem('forge_' + k)); return v == null ? d : v; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem('forge_' + k, JSON.stringify(v)); if (k !== 'active') window.dispatchEvent(new Event('forge:dirty')); } catch { toast('This phone is out of storage'); } };
const DAY = 864e5;
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const daysAgo = s => Math.round((parse(today()) - parse(s)) / DAY);
const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const kg = n => String(Math.round(n * 100) / 100);
const shortDate = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const ago = s => { const n = daysAgo(s); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? n + ' days ago' : shortDate(s); };
const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICON = {
  bell: svg('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15ZM10 20.500h4"/>'),
  voice: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5"/>'),
  share: svg('<path d="M12 15V4M8 7.500 12 3.500l4 4M7 11H5v9h14v-9h-2"/>'),
  today: svg('<path d="M12 3c.5 3.5 5 5.200 5 10a5 5 0 0 1-10 0c0-1.800.8-3 1.800-4 .2 1.500.9 2.300 1.700 2.500C10.200 8.500 10.500 5.500 12 3Z"/>'),
  train: svg('<path d="M3 9.500v5M6 7v10M18 7v10M21 9.500v5M6 12h12"/>'),
  fuel: svg('<path d="M4 12h16a8 8 0 0 1-5 7.400V21H9v-1.600A8 8 0 0 1 4 12ZM9 8.500c0-1.500 1.500-1.500 1.500-3M13.500 8.500c0-1.500 1.500-1.500 1.500-3"/>'),
  progress: svg('<path d="M4 20.5v-4M10 20.5v-7M16 20.5v-5M21.5 20.5v-9M3.5 11 9.5 5.5l4.5 4 7-6.5"/>'),
  more: svg('<path d="M5 7h14M5 12h14M5 17h9"/>'),
  health: svg('<path d="M3 12h4l2.500-6 4.500 12 2.500-6H21"/>'),
  plan: svg('<path d="M5 20V5M5 5h11l-2.500 3.500L16 12H5"/>'), waist: svg('<path d="M3 9.500h18v6H3zM7 9.500v3M11 9.500v3M15 9.500v3M19 9.500v3"/>'), calm: svg('<path d="M12 20c-4.500 0-8-2.500-8-6.500 3 0 5 1 6.500 3C9.500 12 10 8 12 5c2 3 2.500 7 1.500 11.500 1.500-2 3.500-3 6.500-3 0 4-3.500 6.500-8 6.500Z"/>'),
  coach: svg('<path d="M4 5h16v11H10l-4 3.500V16H4z"/>'), book: svg('<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6"/>'), cloud: svg('<path d="M7 18.500a4.500 4.500 0 0 1-.500-9 6 6 0 0 1 11.500 1.500 3.800 3.800 0 0 1-.500 7.500zM12 17v-5M9.800 14 12 11.800 14.200 14"/>'),
  close: svg('<path d="m6 9 6 6 6-6"/>'),
  check: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
  minus: svg('<path d="M6 12h12"/>'), plus: svg('<path d="M6 12h12M12 6v12"/>'),
  left: svg('<path d="m14.500 6-6 6 6 6"/>'), right: svg('<path d="m9.500 6 6 6-6 6"/>'),
  cam: svg('<path d="M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4z"/><circle cx="12" cy="13" r="3.500"/>'),
  play: svg('<path d="M8 5.500v13l10.500-6.500Z"/>')
};

/* ───────────── program, read from the session tables on the page ───────────── */
const META = {
  'upper-a': { name: 'Upper A', sub: 'Push', kind: 'upper', day: 1 },
  'lower-a': { name: 'Lower A', sub: 'Heavy', kind: 'lower', day: 2 },
  'upper-b': { name: 'Upper B', sub: 'Pull', kind: 'upper', day: 4 },
  'lower-b': { name: 'Lower B', sub: 'Light', kind: 'lower', day: 5 },
  'boxing': { name: 'Boxing', sub: 'Conditioning at Cult', kind: 'box', day: 6 },
  'db-home': { name: 'Home DB', sub: 'Full body, no gym', kind: 'home', day: null }
};
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAYNAME = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const byDay = d => Object.keys(META).find(k => META[k].day === d) || null;
const label = id => META[id].name + (id === 'boxing' ? '' : ' (' + META[id].sub + ')');

const GROUPS = [
  ['hams', /hamstring|biceps femoris/i], ['triceps', /triceps/i], ['biceps', /biceps(?! femoris)|brachialis/i],
  ['delts', /delt(?!oid pec)/i], ['chest', /\bpec|chest/i], ['traps', /\btraps?\b|neck/i],
  ['back', /\blats?\b|rhomboid|teres|upper back|erector|infraspinatus/i],
  ['forearms', /forearm|brachioradialis|grip/i], ['quads', /quad|rectus femoris|vmo/i], ['glutes', /glute/i],
  ['adductors', /adductor/i], ['calves', /gastroc|soleus/i], ['obliques', /oblique/i], ['core', /abdominis|\bcore\b|\bTVA\b/i]
];
const GNAME = { chest: 'Chest', back: 'Back', delts: 'Delts', traps: 'Traps and neck', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', core: 'Core', obliques: 'Obliques', quads: 'Quads', hams: 'Hamstrings', glutes: 'Glutes', adductors: 'Adductors', calves: 'Calves' };
const LOWER = new Set(['quads', 'hams', 'glutes', 'adductors', 'calves']);
function groupsOf(text) {
  return GROUPS.map(([g, re]) => [g, text.search(re)]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
const PROGRAM = {}, EX = {}, DATA = window.forgeData;
function readLift({ reps, ...d }, kind) {
  const m = reps.match(/^(\d+)(?:-(\d+))?\s*(.*)$/), at = d.name + ' ' + d.equip, bar = /\bbarbell\b|EZ (curl )?bar/i.test(at), add = d.cue.replace(/<[^>]+>/g, '').match(/add\s+([\d.]+)\s*kg/i);
  return {
    ...d, lo: +m[1], hi: +(m[2] || m[1]), unit: m[3], meters: /^m\b/.test(m[3]), bar, barKg: /EZ/i.test(at) ? 10 : 20, db: !bar && /dumbbell|\bDBs?\b/i.test(at),
    body: /bodyweight|dip belt|\bmat\b/i.test(d.equip), step: add ? +add[1] : 2.5, groups: groupsOf(d.muscles.replace(/RIR [\d-]+ · /, '')), kind
  };
}
function readProgram() {
  for (const id in META) {
    const D = DATA.PROGRAM[id]; if (!D) continue;
    const ex = D.ex.map(d => readLift(d, META[id].kind));
    PROGRAM[id] = { id, ...META[id], dur: D.dur, ex };
    ex.forEach(e => { if (!EX[key(e.name)]) EX[key(e.name)] = e; });
  }
  DATA.RETIRED.forEach(d => { if (!EX[key(d.name)]) EX[key(d.name)] = readLift(d, 'upper'); });
  window.forgeEx = EX;
  /* lifts he used to do: old logs still count, and they are offered when the new machine is busy */
  for (const [old, now, equip] of [['Cable Fly (mid-height)', 'Pec Deck Fly', 'Cable · D-Handles · Mid Pulleys'], ['Standing Cable Reverse Fly', 'Reverse Pec Deck Fly', 'Cable · D-Handles · Mid Pulleys · Standing']]) {
    const e = EX[key(now)]; if (e && !EX[key(old)]) EX[key(old)] = { ...e, name: old, twin: now, equip, cue: 'Same muscles as the ' + now.toLowerCase() + '. Go lighter and keep it slow.' };
  }
}
const FM = () => window.forgeMotion;
/* two neck lifts had their names swapped; old logs still find them */
const RENAMED = { 'plate neck curl (prone on bench)': 'plate neck extension (face down)', 'plate neck extension (supine on bench)': 'plate neck curl (face up)' };
const key = n => { n = String(n).toLowerCase().trim(); return RENAMED[n] || n; };

/* ───────────── history, records, what to lift next ───────────── */
const logs = () => read('workout', []);
const repList = l => { const r = String(l.reps || '').match(/\d+/g); return r ? r.map(Number) : []; };
function history(name) {
  const by = {};
  logs().forEach(l => {
    if (key(l.exercise) !== key(name) || !l.date) return;
    const L = String(l.left || '').split(','), T = String(l.secs || '').split(','); (by[l.date] = by[l.date] || []).push(...repList(l).map((r, i) => ({ w: +l.weight || 0, r, ...(/^[0-4]$/.test(L[i]) ? { left: +L[i] } : {}), ...(+T[i] > 0 ? { secs: +T[i] } : {}) })));
  });
  return Object.keys(by).filter(d => by[d].length).sort().reverse().map(date => ({ date, sets: by[date] }));
}
const e1rm = (w, r) => r <= 1 ? w : w * (1 + r / 30);
const best = hist => hist.reduce((b, h) => { h.sets.forEach(s => { b.w = Math.max(b.w, s.w); b.e = Math.max(b.e, e1rm(s.w, s.r)); b.r[s.w] = Math.max(b.r[s.w] || 0, s.r); }); return b; }, { w: 0, e: 0, r: {} });

const PHASES = [[1, 4, 'Aggressive cut'], [5, 8, 'Cut and hypertrophy'], [9, 10, 'Diet break'], [11, 17, 'Moderate cut'], [18, 24, 'Slow cut'], [25, 28, 'Mini bulk'], [29, 32, 'Recomposition']];
const DELOAD = [7, 14, 20], RU = () => window.forgeRules;
/* a set more or less, or a new rep range, that he agreed to. Anything out of bounds is ignored. The same change gives the same object back, so lists can be compared */
const TUNED = new Map();
function tuned(e) {
  if (!e) return e; if (e.base) e = e.base; const p = read('program', null) || {}, k = key(e.name), at = b => p[b] && typeof p[b] === 'object' && p[b][k] || null, v = at('vol'), g = at('range'), ok = x => x && /^\d{4}-\d\d-\d\d$/.test(x.at), d = ok(v) && Number.isInteger(v.d) && v.d && Math.abs(v.d) <= 2 && e.sets + v.d >= 2 && e.sets + v.d <= 6 ? v : null, r = ok(g) && Number.isInteger(g.lo) && Number.isInteger(g.hi) && g.lo >= 4 && g.hi >= g.lo && g.hi <= 20 && !e.meters ? g : null;
  if (!d && !r) return e; const id = JSON.stringify([k, e.sets, d, r]); if (!TUNED.has(id)) TUNED.set(id, { ...e, base: e, ...(d ? { sets: e.sets + d.d, volAt: d.at } : {}), ...(r ? { lo: r.lo, hi: r.hi, rangeAt: r.at } : {}) }); return TUNED.get(id);
}
/* The week comes from the logs: week 1 is the week of the first workout, and every week with a workout moves the plan on by one.
   A missed week does not. Picking a week by hand sets a new starting point and the logs carry on from there. */
const trainedWeeks = () => [...new Set([...logs(), ...read('sessions', [])].map(l => String(l && l.date || '').slice(0, 10)).filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && d <= today()).map(d => iso(monday(parse(d)))))].sort();
function program() {
  const p = read('program', null) || {}, now = iso(monday(new Date())), W = trainedWeeks(); let week;
  if (p.week >= 1 && p.from) week = +p.week + W.filter(w => w >= p.from && w < now).length;
  else if (p.start) week = Math.floor((monday(new Date()) - parse(p.start)) / (7 * DAY) + 0.5) + 1;
  else week = 1 + W.filter(w => w < now).length;
  week = Math.min(32, Math.max(1, week || 1));
  return { set: true, auto: !(p.week || p.start), began: W.length > 0, week, phase: PHASES.findIndex(x => week >= x[0] && week <= x[1]), deload: DELOAD.includes(week) };
}
/* how far into the plan a day was, in weeks. A week without a workout stands still, as it does in the plan */
function weekOf(ds) {
  const p = read('program', null) || {}, cur = iso(monday(new Date())), m = iso(monday(parse(ds))), W = trainedWeeks(), part = ((parse(ds).getDay() + 6) % 7) / 7, held = !p.start && m < cur && !W.includes(m);
  const back = p.start ? Math.round((parse(cur) - parse(m)) / (7 * DAY)) : W.filter(w => w >= m && w < cur).length; return Math.min(32, Math.max(0, program().week - 1 - back + (held ? 0 : part)));
}
function setWeek(w) {
  const { start, week, from, ...p } = read('program', null) || {};
  write('program', w ? { ...p, week: w, from: iso(monday(new Date())) } : p); window.dispatchEvent(new Event('forge:dirty'));
}
/* today's decision: WHOOP if there is a score from today, the check-in, recent training and yesterday's food. The rules are in forge-day.js.
   Push: the full plan. Normal: every set, same weights. Easy: half the sets, same weights. A deload week is already light, so it is never cut twice. */
const DY = () => window.forgeDay;
const whoopToday = () => { const d = read('whoop', null), v = d && d.v === 2 && !d.old && d.rec && d.rec.day === today() ? d.rec.v : null; return typeof v === 'number' ? v : null; };
/* a workout moved this week counts for the day it moved to */
const idOn = ds => { const x = DY().get(ds); return x.id != null ? x.id || null : byDay(parse(ds).getDay()); };
const dayAt = (ds, n) => { const d = parse(ds); d.setDate(d.getDate() + n); return iso(d); };
const weekDays = () => { const m = iso(monday(new Date())); return WEEK.map((_, i) => dayAt(m, i)); };
let called = null;
function decision() {
  if (called) return called.r; const t = today(), y = dayAt(t, -1), x = DY().get(t), id = idOn(t), kind = id ? META[id].kind : '', was = doneOn(y), f = read('fuel', {})[y], L = new Set(logs().map(l => l.date).concat(read('sessions', []).map(q => q && q.date))); let streak = 0; while (L.has(dayAt(t, -streak - 1))) streak++;
  const N = window.forgeTune && window.forgeFood ? window.forgeTune.target(program().phase) : null, food = f && N ? { logged: (f.meals || []).length + (f.extra || []).length, pro: Math.round(eatenToday(N, { ...f, meals: f.meals || [] }).pro), goal: N.protein } : null;
  const c = { rec: whoopToday(), sore: x.sore, energy: x.energy, kind, again: !!(kind && kind !== 'box' && was && META[was] && META[was].kind === kind), streak, food, deload: program().deload }, r = DY().decide(c);
  const out = r || x.pick ? { ...(r || { because: '' }), v: x.pick || r.v, own: !!x.pick, was: r && r.v, c, x } : null; called = { r: out }; Promise.resolve().then(() => { called = null; }); return out;
}
/* a workout shown for another day (Next up) keeps its full plan */
const eases = id => view === 'train' || id === idOn(today());
const CALL = { push: 'Push', normal: 'Normal', easy: 'Easy', rest: 'Rest' }, DOES = { push: 'Every set. Add weight where you earned it.', normal: 'Every set, same weights as last time.', easy: 'Half the sets, same weights.', rest: 'No lifting. An easy walk is enough.' };
function readyNote(id) {
  const r = eases(id) && decision(); if (!r || r.c.deload) return '';
  return `<div class="fx-ready ${({ push: 'hi', normal: 'mid' })[r.v] || 'lo'}"><p><b>${CALL[r.v]}${r.c.rec == null ? '' : `, recovery ${r.c.rec}%`}</b>${r.own ? 'You chose this today. ' : ''}${r.v === 'rest' ? 'If you still train, half the sets at the same weights.' : sess(id).time || sess(id).home ? ({ push: 'Add weight where you earned it.', normal: 'Same weights as last time.', easy: 'Same weights, fewer sets.' })[r.v] : DOES[r.v]}</p>${r.v === 'push' && !r.own || read('active', null) ? '' : `<button class="fx-quiet" data-ease>${r.own && r.v === 'push' ? 'Go lighter' : 'Do full plan'}</button>`}</div>`;
}
/* a lighter day (fewer sets, every one at the top) must not cancel a weight increase earned on the last full day */
function earned(ex, h, w) {
  for (const x of h) { const t = x.sets.filter(s => s.w === w); if (!t.length || Math.max(...x.sets.map(s => s.w)) !== w || !t.every(s => s.r >= ex.hi)) return false; if (t.length >= (ex.volAt && x.date <= ex.volAt ? Math.min(ex.sets, ex.base.sets) : ex.sets)) return true; }
  return false;
}
function plan(ex, full, then) {
  const h = (then ? [then] : []).concat(history(ex.name).filter(x => x.date !== today())), last = h[0], deload = program().deload, r = full ? null : decision(), ease = r && r.v !== 'push' ? (r.v === 'normal' ? 'mid' : 'lo') : '';
  const sets = deload || ease === 'lo' ? Math.ceil(ex.sets / 2) : ex.sets, unit = ex.meters ? ' m' : ex.unit ? ' ' + ex.unit : '';
  const range = (ex.lo === ex.hi ? ex.lo : ex.lo + '–' + ex.hi) + unit;
  if (!last) return { sets, w: null, range, why: ex.body ? 'First time logging this. Bodyweight is fine.' : `First time logging this. Pick a weight you could lift ${ex.hi + 2} times.` };
  const w = Math.max(...last.sets.map(s => s.w)), top = last.sets.filter(s => s.w === w);
  /* a reset or new rep range you accepted counts in a lighter week too, or the old weight would come back and the change would be lost */
  const half = deload ? 'Deload week: half the sets. ' : '';
  const R = resets()[key(ex.name)]; if (R && R.w > 0 && last.date <= R.date && R.date <= today()) return { sets, w: R.w, range, last, r: ex.hi, why: half + `Reset: ${kg(R.w)} kg for ${ex.hi} clean reps. Then build back up past ${kg(R.from)} kg.` };
  if (ex.rangeAt && last.date <= ex.rangeAt) { const est = Math.max(0, ...RU().sessions(h.slice(0, 3)).map(p => p.y)), mid = Math.round((ex.lo + ex.hi) / 2), aim = w > 0 ? RU().load(est, mid, ex.step, ex.bar ? ex.barKg : ex.step) : w, to = ease || deload ? Math.min(aim, w) : aim; return { sets, w: to, range, last, r: mid, why: half + `New reps: ${range} instead of ${ex.base.lo}–${ex.base.hi}.${to > 0 ? ` ${kg(to)} kg should suit them.` : ''}` }; }
  if (deload) return { sets, w, range, last, why: 'Deload week: half the sets, same weight, nothing to failure.' };
  const all = earned(ex, h, w);
  if (ease) return { sets, w, range, last, why: (ease === 'mid' ? 'Normal day: every set, same weight.' : 'Easy day: half the sets, nothing to failure.') + (all && w > 0 ? ` You earned ${kg(w + ex.step)} kg. Save it for a Push day.` : '') };
  if (all && w > 0) return { sets, w: w + ex.step, range, last, up: true, why: `You hit ${ex.hi} on every set. Add ${kg(ex.step)} kg.` };
  if (all) return { sets, w, range, last, up: true, why: `You hit ${ex.hi} on every set. Slow it down or add weight.` };
  return { sets, w, range, last, why: `Beat ${top.map(s => s.r).join(', ')} at ${w ? kg(w) + ' kg' : 'bodyweight'}.` };
}
/* ───────── stuck lifts ─────────
   Stuck = the best estimated max is three or more weeks old, with at least three sessions since that did not beat it. */
const resets = () => { const p = read('program', null); return p && p.resets && typeof p.resets === 'object' ? p.resets : {}; };
/* since: still count a lift that was only given a lighter weight on or after that date */
function stuck(name, since) {
  const e = EX[key(name)] || {}, h = history(name).filter(x => x.sets.some(s => s.w > 0 && s.r > 0)).reverse(); if (h.length < 4 || e.meters) return null;
  const v = RU().sessions(h).map(p => p.y), i = v.findIndex(y => y >= Math.max(...v) - .05), n = v.length - 1, weeks = Math.floor((parse(h[n].date) - parse(h[i].date)) / (7 * DAY));
  const R = resets()[key(name)], G = tuned(e).rangeAt; if (G && daysAgo(G) < 28 && !(typeof since === 'string' && G >= since)) return null; if (n - i < 3 || weeks < 3 || daysAgo(h[n].date) > 14 || R && daysAgo(R.date) < 28 && !(typeof since === 'string' && R.date >= since)) return null;
  const from = Math.max(...h[n].sets.map(s => s.w)), step = e.bar ? 2.5 : e.step || 2.5, w = Math.max(e.bar ? e.barKg : step, Math.round(from * .9 / step) * step); const x = { name, weeks, v, i, from, w, best: v[i], down: v[n] < v[i] * .95 }, ago = (box, d) => { const L = window.forgeAct ? window.forgeAct.log().filter(q => q.k === box && !q.undone && q.put.lift === key(name)).map(q => q.day) : []; return d || L.length ? daysAgo([d || '', ...L].sort().pop()) : null; }, alt = altsFor(name, planned0().map(q => q.name)).filter(q => forAct.easy(q.name))[0];
  return { ...x, alt: alt ? alt.name : '', fix: RU().plateau({ weeks, down: x.down, reset: ago('reset', R && R.date), ranged: ago('range', G), range: !!RU().range(e.lo, e.hi, forAct.hurts(name)), alt: !!alt }) };
}
const SND = () => window.forgeSound;
const planned0 = () => ['upper-a', 'lower-a', 'upper-b', 'lower-b'].flatMap(planned);
function renderStuck() {
  const el = $('#fxStuck'), L = [...new Set(logs().map(l => l.exercise))].map(n => stuck(n)).filter(Boolean).sort((a, b) => b.weeks - a.weeks).slice(0, 3), cut = /cut/i.test(PHASES[program().phase][2]); el.hidden = !L.length; if (!L.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="fx-cardhead"><h2>${L.length === 1 ? 'Stuck lift' : 'Stuck lifts'}</h2><span>No new best in a while</span></div>${cut ? '<p class="fx-note">You are losing weight, so holding your strength is already good. These are the ones worth a push.</p>' : ''}<ul class="pk-list">${L.slice(0, 1).map(x => {
    const V = x.v.slice(-10), lo = Math.min(...V), hi = Math.max(...V), s = Math.max(1, hi - lo), X = i => 10 + i / (V.length - 1) * 220, Y = y => 24 + (hi - y) / s * 46;
    return `<li><svg viewBox="0 0 240 84" role="img" aria-label="${esc(x.name)}: best ${kg(Math.round(x.best))} kg, ${x.weeks} weeks ago"><path class="lid" d="M4 ${Y(hi) - 9}H236" pathLength="1"/><path class="ln" pathLength="1" d="${V.map((y, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}"/><circle cx="${X(V.length - 1)}" cy="${Y(V[V.length - 1])}" r="6"/></svg><div><b>${esc(x.name)}</b><p>${x.weeks} weeks at the same best. ${esc(x.fix.why)}</p><div class="fx-row"><button class="fx-go" data-stuck="${esc(x.name)}">See the fix</button></div></div></li>`; }).join('')}</ul>${L.length > 1 ? `<div class="rt-more">${L.slice(1).map(x => rt(`data-stuck="${esc(x.name)}"`, esc(short(x.name)), null, `${x.weeks} weeks at the same best`)).join('')}</div>` : ''}`;
}
/* ───────── swap a lift: same main muscle, closest movement first, different equipment preferred ───────── */
const MOVE = [['rear', /face pull|reverse (fly|pec)/i], ['side', /lateral raise/i], ['fly', /fly/i], ['hinge', /romanian|rdl|hyperext|hip thrust/i], ['curl', /leg curl/i], ['ext', /leg extension/i], ['squat', /squat|leg press|lunge/i], ['over', /overhead.*tricep/i], ['push', /press(?!.*pallof)|dips/i], ['down', /pushdown|pulldown|chin/i], ['row', /row/i], ['arm', /curl/i], ['shrug', /shrug/i]], moveOf = n => /pallof/i.test(n) ? 'core' : (MOVE.find(m => m[1].test(n)) || ['other'])[0], gearOf = e => e.bar ? 'Barbell' : e.db ? 'Dumbbells' : /cable|rope/i.test(e.name + e.equip) ? 'Cable' : e.body ? 'Body weight' : 'Machine';
function altsFor(name, busy, most = 5) {
  const e = EX[key(name)]; if (!e || !e.groups.length) return []; const out = busy.map(key).concat(key(e.name)), seen = new Set(), base = n => key(n).replace(/\(.*?\)|\bdb\b|dumbbells?|barbell/g, '').trim();
  return Object.values(EX).filter(x => !out.includes(key(x.name)) && x.meters === e.meters && x.groups[0] === e.groups[0] && (HOW(x.name) || {}).steps).map(x => ({ x, s: (moveOf(x.name) === moveOf(e.name) ? 4 : 0) + x.groups.slice(1).filter(g => e.groups.includes(g)).length + (gearOf(x) !== gearOf(e) ? 1.5 : 0) + (x.twin === e.name ? 1 : 0) })).sort((a, b) => b.s - a.s).map(q => q.x).filter(x => { const k = base(x.name) + gearOf(x); return !seen.has(k) && seen.add(k); }).slice(0, most);
}
let swapTo = '';
function openSwap() {
  const x = A.ex[A.idx], orig = baseAt(A, A.idx), e = curEx(), L = altsFor(orig.name, A.ex.map(q => q.as || q.name)); if (x.as) L.unshift(orig); if (!L.length) return toast('No close match in your lifts'); swapTo = L[0].name;
  openSheet(`<div class="fx-stage sh-stage sw-stage" id="swStage" data-demo="${esc(swapTo)}"></div><h1 class="sw-h">Instead of ${esc(spoken(e.name))}</h1><ul class="sw-list">${L.map((q, i) => { const p = plan(q); return `<li><button data-swpick="${esc(q.name)}" aria-pressed="${!i}"><span><b>${esc(q.name)}</b>${x.as && q === orig ? 'Your planned lift' : moveOf(q.name) === moveOf(orig.name) ? 'Same movement' : 'Same muscle'}, ${gearOf(q).toLowerCase()}</span><em>${p.w ? kg(p.w) + ' kg' : 'New'}</em></button></li>`; }).join('')}</ul><button class="fx-go wide" data-swgo>Swap for today</button><p class="fx-note">Your plan stays the same. Sets you already logged are kept.</p>`, { title: 'Swap lift', kind: PROGRAM[A.id].kind }); if (FM()) FM().scan();
}
function swapPick(n) {
  swapTo = n; $$('[data-swpick]').forEach(q => q.setAttribute('aria-pressed', q.dataset.swpick === n)); const o = $('#swStage'), s = document.createElement('div'); s.className = o.className.replace(/is-on/g, ''); s.id = 'swStage'; s.dataset.demo = n; o.replaceWith(s); if (FM()) FM().scan();
}
function swapGo() {
  const x = A.ex[A.idx], orig = baseAt(A, A.idx), alt = EX[key(swapTo)], done = x.sets.filter(s => s.done); if (!alt) return; paceStop(true); if (done.length) A.gone = (A.gone || []).concat({ name: x.as || x.name, sets: done });
  const back = key(alt.name) === key(orig.name), n = { ...x, as: back ? undefined : alt.name }; A.ex[A.idx] = n; const b = blank(curEx()), left = Math.max(1, b.sets.length - done.length); A.ex[A.idx] = { ...b, name: orig.name, as: n.as, sets: b.sets.slice(0, left) }; A.rest = null; save(); closeSheet(true); drawPlayer(); P().scrollTop = 0; toast(`${named(alt.name)} is in`);
}
/* the swapped lift keeps today's sets, reps and rest from the plan */
/* a shorter, home or eased session holds its own list of lifts, so look them up by name */
const baseAt = (a, i) => { const k = key(a.ex[i].name); return PROGRAM[a.id].ex.find(e => key(e.name) === k) || EX[k]; };
const exAt = (a, i) => { const p = tuned(baseAt(a, i)), x = a.ex[i], q = x && x.as && EX[key(x.as)]; return q ? { ...q, sets: p.sets, lo: q.unit === p.unit ? p.lo : q.lo, hi: q.unit === p.unit ? p.hi : q.hi, rest: p.rest } : p; };
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function plates(total, bar) {
  let side = (total - bar) / 2; const out = [];
  if (side < 0) return { out, off: total };
  PLATES.forEach(p => { while (side >= p - 1e-6) { out.push(p); side -= p; } });
  return { out, off: Math.round(side * 2 * 100) / 100 };
}

/* ───────────── drawings ───────────── */
function body(which) {
  const c = document.createElement('div'); c.innerHTML = DATA.BODY[which === 'back' ? 'back' : 'front']; return c.firstElementChild;
}
/* lit = { group: 0..1 } */
function paint(host, lit) {
  host.textContent = '';
  ['front', 'back'].forEach(v => {
    const s = body(v); $$('.skin', s).forEach(k => { k.style.fill = '#666c7a'; });
    $$('[data-group]', s).forEach(g => {
      const k = g.dataset.group, a = lit[k] || 0;
      const col = LOWER.has(k) ? 'var(--lower)' : k === 'core' || k === 'obliques' ? '#f2f2f4' : 'var(--upper)';
      $$('.muscle, .muscle-deep', g).forEach(m => { m.style.fill = a ? `color-mix(in oklab, ${col} ${Math.round(30 + a * 70)}%, #565c69)` : k === 'none' ? '#666c7a' : '#8b92a2'; m.style.stroke = '#111114'; m.style.opacity = 1; });
      $$('.highlight', g).forEach(h => { h.style.opacity = a * .18; });
    });
    host.append(s);
  });
}

/* ───────────── view switching ───────────── */
const TABS = [['today', 'Today'], ['train', 'Train'], ['fuel', 'Fuel'], ['progress', 'Progress'], ['health', 'Health']];
const SUB = { log: 'progress' };
const ALIAS = { hero: 'today', schedule: 'train', sessions: 'train', sessionsBody: 'train', muscleViz: 'train', nutrition: 'fuel', tracker: 'log', reports: 'progress', roadmap: 'plan' };
let view = 'today';
/* one short move between two states. kind picks the choreography in forge.css */
let vtOn = false, vtNow = null, vtDo = null, down = null;
/* The browser's transition layer swallows taps, and a redraw between finger down and up loses them.
   So a tap ends the transition at once, and if no button received it, the one under the finger does.
   A page that is still moving can also slide the button away from a still finger: then the button that was pressed gets the tap. */
document.addEventListener('pointerdown', e => { down = { over: vtOn, b: e.target.closest && e.target.closest('button, a'), x: e.clientX, y: e.clientY }; if (vtNow) vtNow.skipTransition(); }, true);
function rescue(e) {
  const d = down; down = null; if (!d || !e.isTrusted || e.target.closest('button, a, input, label, select, summary')) return false;
  if (!d.over && d.b && d.b.isConnected && !d.b.disabled && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) { d.b.click(); return true; }
  const el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest('button, a'); if (!b || b.disabled) return false;
  if (!d.over && !(d.b && !d.b.isConnected && JSON.stringify(d.b.dataset) === JSON.stringify(b.dataset))) return false;
  b.click(); return true;
}
function vt(kind, run) {
  /* a change still waiting for its transition goes first. Otherwise it would land after this one, and the older tap would win */
  if (vtDo) vtDo();
  if (!document.startViewTransition || calm.matches || document.hidden || vtOn) return run();
  const root = document.documentElement; root.dataset.vt = kind; vtOn = true;
  const step = vtDo = () => { if (vtDo !== step) return; vtDo = null; run(); };
  const t = vtNow = document.startViewTransition(step);
  const end = () => { vtOn = false; vtNow = null; root.removeAttribute('data-vt'); }; t.ready.catch(() => {}); t.finished.then(end, end);
}
function show(next, opts) {
  opts = opts || {};
  const run = () => {
    view = next; document.body.dataset.view = next;
    $$('.fx-nav [data-go]').forEach(b => { const on = b.dataset.go === (SUB[next] || next); b.toggleAttribute('aria-current', on); if (on) b.setAttribute('aria-current', 'page'); });
    if (next === 'today') window.dispatchEvent(new Event('resize'));
    render();
    const el = opts.to && document.getElementById(opts.to);
    if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' }); else window.scrollTo({ top: 0, behavior: 'instant' });
    window.dispatchEvent(new CustomEvent('forge:view', { detail: next }));
  };
  if (!opts.silent) history_push(next);
  const at = v => TABS.findIndex(t => t[0] === (SUB[v] || v)); document.documentElement.dataset.dir = at(next) < at(view) ? 'back' : 'on';
  if (next !== view && !opts.silent) vt('tab', run); else run();
}
function history_push(v) { try { window.history.pushState(null, '', '#' + v); } catch { /* file:// */ } }
function route(silent) {
  const h = location.hash.slice(1), v = ALIAS[h] || h;
  const ok = v && $(`main > [data-view="${v}"]`);
  show(ok ? v : 'today', { silent, to: null });
}

/* ───────────── Today ───────────── */
const doneOn = d => { const s = logs().filter(l => l.date === d).map(l => l.session || ''); return Object.keys(META).find(id => s.some(x => x === label(id) || x.startsWith(META[id].name))) || (s.length ? 'other' : null); };
const lastDone = id => logs().filter(l => (l.session || '').startsWith(META[id].name)).map(l => l.date).sort().pop();
const kindOf = id => id && META[id] ? META[id].kind : 'rest';

let asks = null, whyOpen = false;
const dayWord = ds => ds === dayAt(today(), 1) ? 'tomorrow' : parse(ds).toLocaleDateString('en-GB', { weekday: 'long' });
/* where today's workout goes if today is a rest day */
function restPlan(from, since = today()) { const days = weekDays(), done = {}, plan = {}; days.forEach(d => { done[d] = doneOn(d); plan[d] = idOn(d); }); const nx = byDay(1); return DY().shuffle({ days, done, plan, from, since, kind: id => META[id] ? META[id].kind : '', next: nx && META[nx].kind }); }
/* the week that day is in, with one day kept free, or one workout put on a chosen day. The rest moves as little as possible */
function shift({ off, id, to }) {
  const t = today(), m = iso(monday(parse(off || to))), days = WEEK.map((_, i) => dayAt(m, i)), from = m > t ? m : t, done = {}, plan = {}; days.forEach(d => { done[d] = doneOn(d); plan[d] = idOn(d); });
  /* a workout missed earlier this week can still be given a new day */
  const at = id && days.find(d => plan[d] === id && !done[d]); if (id && (!at || Object.values(done).includes(id))) return { gone: true }; const since = at && at < from ? at : from, nx = byDay(1);
  const p = DY().shuffle({ days, done, plan, from, since, off, sunday: 9, order: 3 /* a free Sunday and the usual order are worth more than boxing */, pin: id && { id, d: to }, kind: i => META[i] ? META[i].kind : '', next: nx && META[nx].kind }); return p && { ...p, days };
}
function saveWeek(p) { const mv = Date.now(), out = {}; for (const ds in p.plan) if ((idOn(ds) || '') !== p.plan[ds]) out[ds] = { id: p.plan[ds], mv }; called = null; DY().set(out); }
function askHtml(id) {
  const row = (k, n, L, V) => `<div class="dc-q" role="group" aria-label="${n}" style="--c:${L.length}"><span>${n}</span>${L.map((t, i) => `<button data-dc="ask" data-k="${k}" data-v="${V[i]}" aria-pressed="${asks[k] === V[i]}">${t}</button>`).join('')}</div>`;
  return `<h1><span>${esc(META[id].name)}</span></h1><h2 class="dc-h">How are you today?</h2>${row('sore', 'Soreness', DY().SORE, [0, 1, 2])}${row('energy', 'Energy', DY().ENERGY, [0, 1, 2])}${row('time', 'Minutes', DY().TIMES.map(t => t ? String(t) : 'Full'), DY().TIMES)}<button class="dc-skip" data-dc="skip">Skip, use my plan</button>`;
}
function cardHtml(id, r) {
  const P = PROGRAM[id], full = planned(id).reduce((t, e) => t + e.sets, 0), Q = sess(id), n = Q.L.reduce((t, x) => t + x.n, 0), up = Q.L.filter(x => x.p.up && x.p.last).length, B = r.because ? r.because[0].toUpperCase() + r.because.slice(1) + '. ' : '', lead = r.own ? 'You chose this today. ' : B; let sub = Q.home ? `${P.name} at home, ${n} sets` : `${P.name}${Q.time ? ` in ${Q.mins} min` : ''}, ${n === full ? `all ${full} sets` : `${n} of ${full} sets`}`, act, go = `<button class="fx-go" data-start="${id}">Start workout</button>`, alt = ['change', 'Change'];
  if (r.v === 'push') act = up ? `Add weight on ${up} ${up === 1 ? 'lift' : 'lifts'}.` : 'Beat last time’s reps.'; else if (r.v === 'normal') act = Q.time ? 'Keep the same weights as last time.' : 'Do every set, but keep the same weights as last time.'; else if (r.v === 'easy') act = Q.time ? 'Same weights, fewer sets.' : 'Same weights, half the sets.';
  else {
    const p = restPlan(dayAt(today(), 1)), to = p && p.moved.find(m => m.id === id), rest = p ? p.moved.filter(m => m.id !== id) : []; act = 'An easy walk is enough today.' + (to && rest.length ? ' ' + rest.map(m => `${META[m.id].name} moves to ${dayWord(m.to)}.`).join(' ') : ''); alt = ['anyway', 'Train anyway'];
    sub = to ? `${P.name} moves to ${dayWord(to.to)}` : `${P.name} can wait`; go = `<button class="fx-go" data-dc="move">${to ? `Move it to ${dayWord(to.to)}` : 'Rest today'}</button>`;
  }
  return `<h1><span>${CALL[r.v]}</span></h1><p class="fx-sub">${esc(sub)}</p><p class="dc-r">${esc(lead + act)}</p><div class="fx-row">${go}<div class="dc-alt"><button data-dc="why" aria-expanded="${whyOpen}" aria-controls="fxWhy">${whyOpen ? 'Hide why' : 'Why?'}</button><button data-dc="${alt[0]}">${alt[1]}</button></div></div>`;
}
/* every number the decision used, and where it came from */
function renderWhy(r, id) {
  const el = $('#fxWhy'); el.hidden = !(r && whyOpen); if (el.hidden) { el.innerHTML = ''; return; } const { c, x } = r, said = x.said ? 'You said so at ' + new Date(x.said).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }) : 'You said so today', R = [], add = (a, b, t) => R.push(`<div><dt>${a}</dt><dd>${esc(b)}</dd><dd class="s">${esc(t)}</dd></div>`);
  add('WHOOP recovery', c.rec == null ? 'No score' : c.rec + '%', c.rec == null ? 'Nothing from today, so it was not used' : c.rec >= 67 ? 'Today’s score. 67 or more is a good sign' : c.rec >= 34 ? 'Today’s score. 34 to 66 is neutral' : 'Today’s score. Under 34 counts against training hard');
  add('Soreness', x.sore == null ? 'Not asked' : DY().SORE[x.sore], x.sore == null ? 'You skipped the check-in' : said); add('Energy', x.energy == null ? 'Not asked' : DY().ENERGY[x.energy], x.energy == null ? 'You skipped the check-in' : said); if (x.time != null) add('Time', x.time ? x.time + ' min' : 'Full session', x.time ? 'Main lifts stay, the rest is cut to fit' : 'Nothing is cut');
  const k = META[id].kind, ds = [...new Set(logs().map(l => l.date))].filter(d => d < today() && (doneOn(d) || '') in META && META[doneOn(d)].kind === k).sort().pop(); add(k === 'lower' ? 'Last leg day' : 'Last upper body day', ds ? ago(ds) : 'None yet', ds ? `${META[doneOn(ds)].name}, ${parse(ds).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}` : 'Nothing logged');
  if (c.streak > 1) add('Days in a row', String(c.streak), c.streak >= 4 ? 'Four or more counts against training hard' : 'Fine until four'); add('Protein yesterday', c.food && c.food.logged ? `${c.food.pro} of ${c.food.goal} g` : 'Not logged', c.food && c.food.logged ? 'From your Fuel log' : 'So it was not used'); if (c.deload) add('Deload week', 'Yes', `Week ${program().week} of your plan halves the sets`);
  el.innerHTML = `<div class="fx-cardhead"><h2>Why</h2>${r.own && r.was ? `<span>FORGE said ${CALL[r.was]}</span>` : ''}</div><dl class="dc-why">${R.join('')}</dl>`;
}
function openChange() {
  const r = decision(), x = DY().get(today()); openSheet(`<h1>Change today</h1><ul class="dc-pick">${Object.keys(CALL).map(k => `<li><button data-dc="pick" data-v="${k}" aria-pressed="${!!r && r.v === k}"><b>${CALL[k]}</b><span>${DOES[k]}</span></button></li>`).join('')}</ul><button class="fx-quiet wide" data-dc="again">${x.sore == null ? 'Do the check-in' : 'Answer the check-in again'}</button><div class="dc-two"><button class="fx-quiet" data-dc="time">Short on time</button><button class="fx-quiet" data-dc="home">No gym today</button></div>`, { title: 'Today', kind: kindOf(idOn(today())) });
}
const again = () => { if (A) return; if (view === 'train') renderTrain(); else if (view === 'today') { renderHero(); renderNext(); renderWeek(); renderPlan(); } if (FM()) FM().scan(); };
function dayClick(b) {
  const d = b.dataset, t = today(), put = o => { called = null; DY().set({ [t]: o }); called = null; }, redraw = f => { renderHero(); renderWeek(); renderPlan(); if (FM()) FM().scan(); const q = f && $(f); if (q) q.focus({ preventScroll: true }); };
  if (d.dc === 'ask') { asks[d.k] = +d.v; if (['sore', 'energy', 'time'].some(k => asks[k] == null)) { $$('[data-dc="ask"]').forEach(q => q.setAttribute('aria-pressed', asks[q.dataset.k] === +q.dataset.v)); return; } put({ ...asks, said: Date.now(), skip: null, pick: null }); asks = null; redraw('#hero .fx-go'); const r = decision(); if (r) toast(`${CALL[r.v]} day`); return; }
  if (d.dc === 'skip') { asks = null; put({ skip: true }); return redraw('#hero .fx-go'); }
  if (d.dc === 'why') { whyOpen = !whyOpen; redraw('[data-dc="why"]'); if (whyOpen) $('#fxWhy').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'instant' : 'smooth' }); return; }
  if (d.dc === 'change') return openChange();
  if (d.dc === 'time') return openTime();
  if (d.dc === 'home') return openHome();
  if (d.dc === 'settime') { put({ time: +d.v, home: null }); openTime(); const q = $('#fxSheet [data-dc="settime"][aria-pressed="true"]'); if (q) q.focus({ preventScroll: true }); return again(); }
  if (d.dc === 'gym') { put({ home: null }); closeSheet(true); again(); return toast('Back to the gym version'); }
  if (d.dc === 'startnow' || d.dc === 'starthome') { if (d.dc === 'starthome') put({ home: true, time: null }); hideSheet(); again(); return start(idOn(t)); }
  if (d.dc === 'missed') return openMissed();
  if (d.dc === 'useweek') { const m = missed(); if (m) saveWeek(m.p); pick = null; asks = null; closeSheet(true); again(); return toast('Your week is updated'); }
  if (d.dc === 'keepweek') { const m = missed(), out = {}; if (m) m.days.forEach(ds => { out[ds] = { keep: true }; }); called = null; DY().set(out); closeSheet(true); return again(); }
  if (d.dc === 'part') { painPart = d.v; return drawPain(); }
  if (d.dc === 'painswap') return painSwap();
  if (d.dc === 'painskip') return painSkip();
  if (d.dc === 'anyway') { put({ pick: 'easy' }); return redraw('#hero .fx-go'); }
  if (d.dc === 'pick') { put({ pick: d.v }); closeSheet(true); return redraw('#hero .fx-go'); }
  if (d.dc === 'again') { asks = {}; put({ sore: null, energy: null, time: null, said: null, skip: null, pick: null }); closeSheet(true); return redraw('[data-dc="ask"]'); }
  if (d.dc === 'move') { const p = restPlan(dayAt(t, 1)), id = idOn(t), to = p && p.moved.find(m => m.id === id); if (to) saveWeek(p); else { called = null; DY().set({ [t]: { id: '', mv: Date.now() } }); } called = null; pick = null; whyOpen = false; redraw('#hero .fx-go, #hero .fx-quiet'); return toast(to ? `${META[id].name} is on ${dayWord(to.to)}` : 'Rest day saved'); }
  if (d.dc === 'undo') { const mv = lastMove(), out = {}; weekDays().forEach(ds => { if (DY().get(ds).mv === mv) out[ds] = { id: null, mv: null }; }); called = null; DY().set(out); called = null; pick = null; redraw('#hero .fx-go'); return toast('Back to your normal days'); }
}
/* ───────── today's session: the plan, at home if asked, with sore spots eased, cut to the time he has ───────── */
const named = n => { const s = spoken(n); return s[0].toUpperCase() + s.slice(1); };
/* only swaps between lifts FORGE knows, for a part it knows */
const pains = () => { const p = read('program', null), o = {}; if (p && p.pain && typeof p.pain === 'object') for (const k in p.pain) { const q = p.pain[k]; if (EX[k] && q && typeof q.as === 'string' && EX[key(q.as)] && typeof q.part === 'string' && Object.hasOwn(DY().PART, q.part)) o[k] = q; } return o; };
/* his own pace: real workout time against the sum, once three workouts are saved */
function pace0() {
  const R = read('sessions', []).filter(s => s && s.secs > 600 && s.sets >= 6 && META[s.id]).slice(-10).map(s => { const by = {}; logs().forEach(l => { if (l.date === s.date && l.session === label(s.id)) by[key(l.exercise)] = (by[key(l.exercise)] || 0) + (repList(l).length || +l.sets || 0); }); const t = Object.keys(by).reduce((q, k) => q + (EX[k] ? DY().lift(EX[k], by[k]) : 0), 300); return t > 600 ? s.secs / t : 0; }).filter(Boolean).sort((x, y) => x - y);
  return R.length < 3 ? { f: 1, n: 0 } : { f: Math.min(1.5, Math.max(.6, R[R.length >> 1])), n: R.length };
}
/* a standing swap he agreed to: every week, in every session that has the lift, until he puts it back. Only between lifts that match */
const swaps = () => { const p = read('program', null), o = {}, S = p && p.swap; if (S && typeof S === 'object') for (const k in S) { const q = S[k], alt = q && typeof q.as === 'string' && EX[key(q.as)]; if (EX[k] && alt && key(alt.name) !== k && alt.groups[0] === EX[k].groups[0] && alt.meters === EX[k].meters) o[k] = alt; } return o; };
const slots = id => { const W = swaps(), used = new Set(PROGRAM[id].ex.map(e => key(e.name))); return PROGRAM[id].ex.map(own => { const alt = W[key(own.name)]; if (!alt || used.has(key(alt.name))) return { own, now: tuned(own) }; used.add(key(alt.name)); return { own, now: tuned(alt) }; }); };
const planned = id => slots(id).map(x => x.now);
/* back to the plan's own sets and reps */
function untune(name) { const p = { ...(read('program', null) || {}) }, k = key(name); ['vol', 'range'].forEach(b => { if (p[b] && p[b][k]) { p[b] = { ...p[b] }; delete p[b][k]; } }); write('program', p); window.dispatchEvent(new Event('forge:dirty')); again(); toast('Back to the plan'); }
function swapBack(name) { const p = read('program', null) || {}, W = { ...(p.swap || {}) }; delete W[key(name)]; write('program', { ...p, swap: W }); again(); toast(`${named(name)} is back`); }
function sess(id, o) {
  const P = PROGRAM[id], mine = id === idOn(today()), x = { ...(mine ? DY().get(today()) : {}), ...o }, full = !eases(id), T = pains(), sore = [...new Set(Object.values(T).map(q => q.part))].filter(q => DY().PART[q] && q !== 'o'), eased = [], hurt = [], out = x.out || [], base = planned(id); let home = !!(x.home && DY().HOME[id]), L = base;
  if (home) { const all = DY().HOME[id].map(n => EX[key(n)]).filter(Boolean); L = all.filter(e => !T[key(e.name)] && !out.includes(key(e.name)) && sore.every(q => DY().eased(key(e.name), q))); hurt.push(...all.filter(e => !L.includes(e) && !out.includes(key(e.name)))); if (!L.length && !(o && o.home)) { home = false; L = base; hurt.length = 0; } }
  const names = new Set(L.map(e => key(e.name))); L = L.flatMap(e => { const q = home ? null : T[key(e.name)], alt = q && EX[key(q.as || '')]; if (out.includes(key(e.name)) || alt && out.includes(key(alt.name))) return []; if (!q) return [e]; if (!alt || names.has(key(alt.name))) return [e]; names.add(key(alt.name)); eased.push({ ...q, from: e.name, to: alt.name }); return [alt]; });
  const all = L.map(e => { const p = plan(e, full); return { e, n: p.sets, p }; }), pc = pace0(), time = home ? 0 : x.time || 0, cut = DY().fit(all, time, pc.f); return { L: cut, left: all.filter(q => !cut.some(z => z.e === q.e)).map(q => q.e), mins: DY().mins(cut, pc.f), time: cut === all ? 0 : time, home, eased, hurt, sore, pace: pc.n, mine: home ? [] : slots(id).filter(x => x.now !== x.own && L.includes(x.now)) };
}
const hurtText = Q => Q.hurt.length ? ` Left out because of your ${Q.sore.map(q => DY().PART[q].toLowerCase()).join(' and ') || 'pain'}: ${Q.hurt.map(e => esc(named(e.name))).join(', ')}.` : '';
function sessNote(Q) {
  return (Q.home ? `<p class="fx-note dc-n">Dumbbell version for home.${hurtText(Q)}</p>` : Q.time ? `<p class="fx-note dc-n">Cut to about ${Q.mins} min. Left out: ${Q.left.length ? Q.left.map(e => esc(spoken(e.name).toLowerCase())).join(', ') : 'only a few sets'}.</p>` : '') + Q.eased.map(q => `<div class="fx-ready mid dc-pain"><p><b>${esc(named(q.to))}</b>In for ${esc(spoken(q.from).toLowerCase())} because of your ${esc((DY().PART[q.part] || 'pain').toLowerCase())}.</p><button class="fx-quiet" data-painok="${esc(q.from)}">Feels fine now</button></div>`).join('') + Q.mine.map(x => `<div class="fx-ready mid dc-pain ac-mine"><p><b>${esc(named(x.now.name))}</b>You swapped this in for ${esc(spoken(x.own.name).toLowerCase())}.</p><button class="fx-quiet" data-swapback="${esc(x.own.name)}">Put it back</button></div>`).join('');
}
const seg = (o, on, dc) => `<div class="mk-seg" role="group" style="--c:${o.length > 4 ? 3 : o.length}">${o.map(([v, t]) => `<button data-dc="${dc}" data-v="${v}" aria-pressed="${String(on) === String(v)}">${t}</button>`).join('')}</div>`;
const rowsOf = L => `<ul class="fx-lifts dc-list">${L.map(({ e, n, p }) => `<li><span>${esc(named(e.name))}</span><span>${n} × ${esc(p.range)}</span></li>`).join('')}</ul>`;
const paceText = Q => Q.pace ? `Time is based on your last ${Q.pace} workouts.` : 'Time is worked out from sets, tempo and rest. It gets more exact after three workouts.';
function openTime() {
  const id = idOn(today()), x = DY().get(today()), Q = sess(id, { home: false }), html = `<h1>${esc(META[id].name)} in ${Q.mins} min</h1>${seg(DY().TIMES.map(t => [t, t ? t + ' min' : 'Full']), x.time || 0, 'settime')}${rowsOf(Q.L)}${Q.left.length ? `<h2>Left out today</h2><p class="fx-note">${Q.left.map(e => esc(named(e.name))).join(', ')}</p>` : ''}<button class="fx-go wide" data-dc="startnow">Start, about ${Q.mins} min</button><p class="fx-note">${paceText(Q)}</p>`;
  openSheet(html, { title: 'Short on time', kind: kindOf(id) });
}
function openHome() {
  const id = idOn(today()), Q = sess(id, { home: true, time: 0 }), has = new Set(Q.L.flatMap(x => x.e.groups)), miss = [...new Set(PROGRAM[id].ex.map(e => e.groups[0]))].filter(g => g && !has.has(g)).map(g => GNAME[g].toLowerCase());
  openSheet(`<h1>${esc(META[id].name)} at home</h1><p class="fx-lead">Dumbbells and floor space. ${Q.hurt.length ? hurtText(Q).trim() : 'Same main muscles as today’s gym session.'}</p>${Q.L.length ? rowsOf(Q.L) : '<p class="fx-note">Nothing here is easy on what hurts. Rest today, or move this workout.</p>'}${Q.L.length && miss.length ? `<h2>No match at home</h2><p class="fx-note">Nothing here trains ${miss.join(', ').replace(/, ([^,]*)$/, ' or $1')}. They come back on your next gym day.</p>` : ''}${Q.L.length ? `<button class="fx-go wide" data-dc="starthome">Start, about ${Q.mins} min</button>` : '<button class="fx-go wide" data-dc="change">Change today</button>'}${DY().get(today()).home ? '<button class="fx-quiet wide dc-g" data-dc="gym">Back to the gym version</button>' : ''}`, { title: 'No gym today', kind: kindOf(id) });
}
/* a lifting day that passed without a workout. Only asked once he is training, and only while it still fits this week */
function missed() {
  const t = today(), D = weekDays(), days = D.filter(d => d < t && idOn(d) && PROGRAM[idOn(d)].ex.length && !doneOn(d) && !DY().get(d).keep); if (!days.length || read('active', null) || !logs().some(l => l.date < t && daysAgo(l.date) <= 14)) return null;
  const did = D.map(doneOn), open = days.filter(d => !did.includes(idOn(d))); if (!open.length) return null; const p = restPlan(t, open[0]); if (!p) return null; const back = p.moved.filter(m => open.includes(m.from)); return back.length ? { days, p, back } : null;
}
const lastMove = () => Math.max(0, ...weekDays().map(d => DY().get(d).mv || 0));
const dayTo = ds => ds === today() ? 'today' : dayWord(ds);
function missTip() { const m = missed(); return m ? `<button class="tn-tip" data-dc="missed">You missed ${esc(m.back.map(x => META[x.id].name).join(' and '))}<b>Fit it in</b></button>` : ''; }
const DAYFULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function openMissed() {
  const m = missed(); if (!m) return; const f = m.back[0], gone = m.back.map(x => DAYFULL[parse(x.from).getDay()]).join(' and '), ahead = weekDays().filter(d => d >= today()), full = ahead.length > 3 && ahead.every(d => doneOn(d) || m.p.plan[d]), drop = m.p.dropped.map(i => META[i].name); openSheet(`<h1>${esc(META[f.id].name)} moves to ${dayTo(f.to)}</h1><p class="fx-lead">${gone} didn’t happen, and that’s fine. ${drop.length ? `${esc(drop.join(' and '))} is left out this week.` : 'Everything still fits this week.'}${full ? ' It leaves no rest day, so go Easy if you feel worn out.' : ''}</p><ul class="fx-lifts dc-list dc-wk">${weekDays().map(ds => { const was = idOn(ds), did = doneOn(ds), now = did || m.p.plan[ds], n = i => i && META[i] ? META[i].name : i === 'other' ? 'Workout' : 'Rest'; return `<li ${ds === today() ? 'class="now"' : ''}><b>${DAYNAME[parse(ds).getDay()]}</b><span>${!now && was ? `<s>${n(was)}</s>` : n(now)}</span><span>${did ? 'Done' : (now || null) === was ? 'Same' : !now ? (m.p.dropped.includes(was) ? 'Left out' : 'Moved') : 'New'}</span></li>`; }).join('')}</ul><button class="fx-go wide" data-dc="useweek">Use this week</button><button class="fx-quiet wide dc-g" data-dc="keepweek">Keep my normal days</button>`, { title: 'This week', kind: kindOf(f.id) });
}
/* ───────── something hurts ───────── */
let painFor = '', painPart = '';
function openPain(name) { painFor = name; painPart = ''; drawPain(); }
function painAlt() { if (!painPart || painPart === 'o') return null; const id = A ? A.id : view === 'train' ? pick : idOn(today()), busy = A ? A.ex.map(x => x.as || x.name) : PROGRAM[id] && PROGRAM[id].ex.length ? sess(id).L.map(x => x.e.name) : []; const home = A ? A.home : view !== 'train' || id === idOn(today()) ? DY().get(today()).home : false, H = home && Object.values(DY().HOME).flat().map(key); return altsFor(painFor, busy, 40).find(e => DY().eased(key(e.name), painPart) && (!H || H.includes(key(e.name)))) || null; }
function drawPain() {
  const T = DY().PART, alt = painAlt(), p = alt && plan(alt), e = EX[key(painFor)], part = painPart && T[painPart].toLowerCase(), had = painPart; let mid = '';
  if (alt) mid = `<h2>Do this instead</h2>${rowsOf([{ e: alt, n: p.sets, p }])}<p class="fx-note">Works the same main muscle, ${esc(GNAME[e.groups[0]].toLowerCase())}, with less load on your ${part}. Start light.</p><button class="fx-go wide" data-dc="painswap">Swap and remember</button><button class="fx-quiet wide dc-g" data-dc="painskip">Skip this lift today</button>`;
  else if (had) mid = `<h2>Best to skip it today</h2><p class="fx-note">${had === 'o' ? 'FORGE only knows swaps for the places above.' : `Your other lifts for this muscle also load your ${part}.`}</p><button class="fx-go wide" data-dc="painskip">Skip this lift today</button>`;
  openSheet(`<h1>What hurts?</h1>${seg(Object.entries(T), painPart, 'part')}${mid}<p class="fx-note dc-safe">${alt ? 'FORGE keeps the swap until you say it feels fine. ' : ''}Stop if pain is sharp, spreads or lasts more than a few days, and see a doctor or physio.</p>`, { title: named(painFor), kind: A ? PROGRAM[A.id].kind : e.kind }); if (had) { const q = $(`#fxSheet [data-v="${had}"]`); if (q) q.focus({ preventScroll: true }); }
}
/* sets already done stay logged under the lift they were done on */
function painOut(put) { const x = A.ex[A.idx], done = x.sets.filter(s => s.done); paceStop(true); if (done.length) A.gone = (A.gone || []).concat({ name: x.as || x.name, sets: done }); if (put) A.ex[A.idx] = put; else { A.ex.splice(A.idx, 1); A.idx = Math.min(A.idx, A.ex.length - 1); } A.cut = 1; A.rest = null; save(); closeSheet(true); drawPlayer(); P().scrollTop = 0; }
function painSwap() {
  const alt = painAlt(); if (!alt) return; const p = read('program', null) || {}, T = pains(), src = Object.keys(T).find(k => key(T[k].as) === key(painFor)) || key(A && A.ex[A.idx].as ? A.ex[A.idx].name : painFor); write('program', { ...p, pain: { ...T, [src]: { as: alt.name, part: painPart, at: today() } } }); window.dispatchEvent(new Event('forge:dirty'));
  if (A) painOut(blank(alt)); else { closeSheet(true); again(); } toast(`${named(alt.name)} from now on`);
}
function painSkip() {
  if (A) { if (A.ex.length < 2) return toast('This is your only lift. Finish the workout instead.'); painOut(null); return toast('Skipped for today'); }
  const id = view === 'train' ? pick : idOn(today()); if (PROGRAM[id] && sess(id).L.length < 2) return toast('This is your only lift left today.');
  called = null; const t = today(), out = DY().get(t).out || []; DY().set({ [t]: { out: [...new Set([...out, key(painFor)])] } }); called = null; closeSheet(true); again(); toast('Skipped for today');
}
function painOk(name) { const p = read('program', null) || {}, T = { ...pains() }; delete T[key(name)]; write('program', { ...p, pain: T }); window.dispatchEvent(new Event('forge:dirty')); again(); toast(`${named(name)} is back`); }
function renderHero() {
  const now = new Date(), t = today(), id = idOn(t), a = read('active', null), done = doneOn(t), P = PROGRAM[a ? a.id : id], x = DY().get(t), H = $('#hero');
  $('#fxDate').textContent = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }); H.dataset.kind = P ? P.kind : 'rest'; H.classList.remove('tall');
  const lift = !a && !done && P && P.ex.length > 0, r = lift ? decision() : null;
  if (lift && x.sore == null && !x.skip && !x.pick) { if (!asks) asks = {}; H.classList.add('tall'); renderWhy(null); $('#fxHeroText').innerHTML = askHtml(id); return; }
  renderWhy(r, id); if (r) { if (r.v === 'rest') H.dataset.kind = 'rest'; $('#fxHeroText').innerHTML = cardHtml(id, r); return; }
  let title = P ? P.name : 'Rest', sub = P ? P.sub : 'Recover and grow', btn = '', facts = [];
  if (P && P.ex.length) facts = [P.dur.toLowerCase(), P.ex.length + ' exercises']; else if (P) facts = [P.dur.toLowerCase()];
  const l = P && lastDone(P.id); if (l && l !== t) facts.push('last done ' + ago(l));
  if (a) btn = `<button class="fx-go" data-resume>Resume workout</button>`;
  else if (done && done !== 'other' && done === id) { sub = 'Done for today'; btn = `<button class="fx-go" data-go="progress">See your progress</button>`; }
  else if (id === 'boxing') btn = `<button class="fx-go" data-boxing>Mark class done</button>`;
  else if (P) btn = `<button class="fx-go" data-start="${id}">Start workout</button><div class="dc-alt"><button data-dc="again">Check in</button><button data-dc="change">Change</button></div>`;
  else {
    facts = ['20 min mobility', '8+ hours sleep'];
    let n = 1; while (n < 8 && !idOn(dayAt(t, n))) n++; const ds = dayAt(t, n), nx = PROGRAM[idOn(ds) || byDay(1)];
    btn = `<button class="fx-go" data-openflow>Mobility flow</button>${x.id === '' && x.mv && x.mv === lastMove() ? '<button class="fx-quiet" data-dc="undo">Undo the move</button>' : `<button class="fx-quiet" data-peek="${nx.id}">${n === 1 ? 'Tomorrow' : DAYNAME[parse(ds).getDay()]}: ${nx.name}</button>`}`;
  }
  $('#fxHeroText').innerHTML = `<h1><span>${esc(title)}</span></h1><p class="fx-sub">${esc(sub)}</p><p class="fx-facts">${facts.map(esc).join('<i></i>')}</p><div class="fx-row">${btn}</div>`;
}
/* the one small thing to do next, so nobody has to scroll for it. The workout itself stays in the big picture above */
const FN = i => window.forgeTune.target(program().phase).meals[i].name.replace(/^Meal \d+:\s*/, '');
function renderNext() {
  const el = $('#fxNext'), N = window.forgeTune.target(program().phase), d = fuelDay(), now = new Date(), w = bodyLog('weight').pop(), W = $('#fxWeight'), P = $('#fxFuelToday'), early = now.getHours() < 12 && !(w && w.date === today()), x = read('active', null) ? null : DY().next(N.meals.map((m, i) => ({ i, t: m.time, done: d.meals.includes(i) })), now.getHours() * 60 + now.getMinutes());
  /* before noon the scale comes first, the rest of the day it waits further down */
  if (early !== (W.previousElementSibling === el)) (early ? el : P).after(W);
  el.hidden = !x; if (!x) return; const m = N.meals[x.i], html = `<div><span>${x.due ? 'Next' : 'Next at ' + esc(m.time)}</span><b>${esc(m.name.replace(/^Meal \d+:\s*/, ''))}</b><i>${macro(m, /P:\s*(\d+)/)} g protein, ${macro(m, /(\d+)\s*kcal/)} kcal</i></div><button class="${x.due ? 'fx-go' : 'fx-quiet'}" data-meal="${x.i}" data-next>I ate it</button>`;
  if (el.fxHtml !== html) { el.innerHTML = html; el.fxHtml = html; }
}
function renderWeek() {
  const start = monday(new Date()); let n = 0;
  const cells = WEEK.map((d, i) => {
    const date = new Date(start); date.setDate(start.getDate() + i);
    const ds = iso(date), id = idOn(ds), did = doneOn(ds); if (did) n++;
    const kind = kindOf(did && META[did] ? did : id), isT = ds === today();
    const state = did ? 'done' : !id ? 'rest' : date < parse(today()) ? 'missed' : 'due';
    return `<button class="fx-day" data-kind="${kind}" data-state="${state}" ${isT ? 'aria-current="date"' : ''} data-peek="${id || 'rest-wed'}" aria-label="${DAYNAME[d]} ${date.getDate()}, ${id ? META[id].name : 'rest'}, ${state}"><span>${DAYNAME[d]}</span><b>${did ? ICON.check : id ? ({ upper: 'U', lower: 'L', box: 'B' })[kind] : ''}</b><em>${date.getDate()}</em></button>`;
  }).join('');
  $('#fxWeek').innerHTML = `<div class="fx-cardhead"><h2>This week</h2><span>${Math.min(n, 5)} of 5 done</span></div>${missTip()}<div class="fx-days">${cells}</div>${program().set ? `<button class="fx-text wk-at" data-go="plan">Week ${program().week} of 32, ${PHASES[program().phase][2].toLowerCase()}${program().deload ? ', deload' : ''}</button>` : ''}${lastMove() ? '<button class="fx-text" data-dc="undo">Undo the moved days</button>' : ''}`;
}
/* an empty card: a drawing of what will be there, one line, one button */
const DRAW = {
  line: '<path class="g" d="M8 72h104M8 48h104M8 24h104"/><path class="d" d="M10 26C28 26 30 40 46 42s18 10 30 14 18 8 34 9"/><circle cx="10" cy="26" r="4"/>',
  climb: '<path class="g" d="M8 72h104M8 48h104M8 24h104"/><path class="d" d="M10 66 34 58 58 50 82 34 110 20"/><circle cx="10" cy="66" r="4"/>',
  rings: '<circle class="g" cx="60" cy="42" r="36"/><circle class="g" cx="60" cy="42" r="26"/><circle class="g" cx="60" cy="42" r="16"/><path d="M60 6a36 36 0 0 1 33 50"/><path class="d" d="M60 16a26 26 0 1 1-24 36"/><path class="d" d="M60 26a16 16 0 0 1 12 27"/>',
  pills: '<rect class="g" x="14" y="12" width="92" height="60" rx="9"/><path class="g" d="M14 42h92"/><rect x="24" y="20" width="16" height="15" rx="7.500"/><rect class="d" x="52" y="20" width="16" height="15" rx="7.500"/><rect class="d" x="80" y="20" width="16" height="15" rx="7.500"/><rect class="d" x="24" y="49" width="16" height="15" rx="7.500"/><rect class="d" x="52" y="49" width="16" height="15" rx="7.500"/><rect class="d" x="80" y="49" width="16" height="15" rx="7.500"/>',
  script: '<path class="g" d="M32 6h42l16 16v56H32zM74 6v16h16"/><path d="M42 24h9a5 5 0 0 1 0 10h-9V24v20M50 34l12 14M62 36 51 49"/><path class="d" d="M42 58h38M42 67h26"/>',
  drop: '<path d="M34 12c11 15 16 23 16 32a16 16 0 0 1-32 0c0-9 5-17 16-32Z"/><path class="g" d="M62 66h48M62 44h48M62 22h48"/><path class="d" d="M64 56 78 46l14 6 16-20"/>',
  files: '<path class="g" d="M38 8h36l12 12v40H38z"/><path class="g" d="M30 18v50h44"/><path d="M50 46l8-10 7 8 5-5 8 11H46z"/><circle cx="68" cy="28" r="3"/>',
  medal: '<circle cx="60" cy="50" r="20"/><path class="g" d="M46 34 34 8h16l10 22M74 34 86 8H70L60 30"/><path class="d" d="m51 50 6 7 12-13"/>'
};
const bare = (art, t, p, cta) => `<div class="fx-empty has-art"><svg viewBox="0 0 120 84" aria-hidden="true">${DRAW[art]}</svg><div><b>${t}</b><p>${p}</p>${cta || ''}</div></div>`;
/* reference cards stay one line tall on a phone until they are opened */
const folded = id => innerWidth < 1000 && !$('#' + id).classList.contains('is-open');
const fold = (id, t) => { $('#' + id).classList.add('fold'); return `<h2><button data-fold="${id}" aria-expanded="${!folded(id)}">${t}</button></h2>`; };
function planRow({ e, n, p }, id) {
  return `<li><button data-lift="${esc(e.name)}" data-in="${id}"><span class="fx-n">${esc(e.name)}</span><span class="fx-t">${p.w ? `<b>${kg(p.w)} kg</b>${p.up ? '<u>up</u>' : ''}` : ''}<i>${n} × ${esc(p.range)}</i></span></button></li>`;
}
function renderPlan() {
  const el = $('#fxPlan'), id = idOn(today()), lifts = id && PROGRAM[id].ex.length; el.dataset.kind = id ? PROGRAM[id].kind : 'rest'; el.dataset.id = id || restId(new Date().getDay()); el.parentNode.toggleAttribute('data-rest', !id); if (!lifts) return planOther(el, id);
  const Q = sess(id), open = el.dataset.open === '1', few = innerWidth >= 1000 ? 8 : 5, list = open ? Q.L : Q.L.slice(0, few);
  el.innerHTML = `<div class="fx-cardhead"><h2>Today’s lifts</h2><span>${Q.L.reduce((s, x) => s + x.n, 0)} sets</span></div>${readyNote(id)}${sessNote(Q)}<div class="fx-stage" data-cap data-demo="${esc(list.map(x => x.e.name).join('|'))}"></div><ol class="fx-lifts">${list.map(x => planRow(x, id)).join('')}</ol>${Q.L.length > few ? `<button class="fx-text" data-more>${open ? 'Show fewer' : `Show all ${Q.L.length}`}</button>` : ''}`;
  if (FM()) FM().scan();
}
/* boxing and rest days show their own session. The next lifting day is one line under it. */
function planOther(el, id) {
  const at = n => idOn(dayAt(today(), n)); let n = 1; while (n < 14 && !(at(n) && PROGRAM[at(n)].ex.length)) n++; const nx = at(n) || byDay(1), when = n === 1 ? 'tomorrow' : 'on ' + new Date(dayAt(today(), n) + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long' });
  const N = notesOf(id || 'rest-wed').sections, min = h => (h.match(/\d+ MIN/) || [''])[0].toLowerCase(), rows = N.filter(x => !/^MOBILITY FLOW/.test(x.h)).map(x => [nice(x.h.replace(/ · .*/, '')), min(x.h)]);
  el.innerHTML = `<div class="fx-cardhead"><h2>${id ? 'Today’s class' : 'Today’s mobility'}</h2><span>${id ? PROGRAM[id].dur.toLowerCase() : '20 min'}</span></div>${id ? '<div class="fx-stage" data-quiet data-demo="boxing"></div>' : ''}${list2(id ? N[0].items : rows)}<div class="rt-more">${rt(`data-peek="${nx}"`, `Next lifts: ${META[nx].name}`, null, when[0].toUpperCase() + when.slice(1))}</div>`;
  if (FM()) FM().scan();
}
/* fuel */
const fuelDay = () => { const f = read('fuel', {}); return f[today()] || { meals: [], water: 0 }; };
function saveFuel(d) { const f = read('fuel', {}); f[today()] = d; write('fuel', f); }
const macro = (m, re) => +((m.macros.match(re) || [0, 0])[1]);
/* planned meals ticked, plus anything extra */
function eatenToday(N, d) { const m = N.meals.filter((_, i) => d.meals.includes(i)), x = window.forgeFood.total(d), s = re => m.reduce((t, q) => t + macro(q, re), 0); return { meals: m, cal: s(/(\d+)\s*kcal/) + x.kcal, pro: s(/P:\s*(\d+)/) + x.p, carb: s(/C:\s*(\d+)/) + x.c, fat: s(/F:\s*(\d+)/) + x.f, over: x.kcal > 0 && s(/(\d+)\s*kcal/) + x.kcal > N.cal }; }
const leftText = (N, e) => e.over ? (e.cal - N.cal).toLocaleString('en-US') + ' kcal over' : (N.cal - e.cal).toLocaleString('en-US') + ' kcal left';
const extraRows = d => window.forgeFood.list(d).map(x => `<li><button data-food="edit" data-id="${esc(x.id)}"><span class="fd-dot" aria-hidden="true">${ICON.plus}</span><span class="fx-n">${esc(x.n)}<i>${esc(x.q || 'Extra')}</i></span><span class="fx-t"><b>${x.p} g</b><i>${x.kcal} kcal</i></span></button></li>`).join('');
const addFood = '<div class="fx-row fd-two"><button class="fx-quiet wide fd-add" data-food="add">Add food</button><button class="fx-quiet wide fd-add" data-scan="open" aria-label="Scan barcode">Scan</button></div>';
let lastWater = 0;
function renderFuel() {
  const N = window.forgeTune.target(program().phase), d = fuelDay();
  const e = eatenToday(N, d), { cal, pro, carb, fat } = e;
  const meter = (n, v, t, u) => `<div class="fx-meter"><span>${n}</span><b>${v.toLocaleString('en-US')}<i> / ${t.toLocaleString('en-US')}${u}</i></b><div role="meter" aria-label="${n}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${t}"><div style="--v:${Math.min(1, v / t)}"></div></div></div>`;
  const html = `<div class="fx-cardhead"><h2>Fuel</h2><span>${leftText(N, e)}</span></div>${window.forgeTune.check().s === 'ask' ? '<button class="tn-tip" data-go="fuel" data-to="fxTune">Your weight trend suggests a new calorie target<b>See it</b></button>' : ''}
    <div class="fx-meters">${meter('Calories', cal, N.cal, '')}${meter('Protein', pro, N.protein, ' g')}${meter('Carbs', carb, N.carbs, ' g')}${meter('Fat', fat, N.fat, ' g')}</div>
    <ul class="fx-meals">${N.meals.map((m, i) => `<li><button role="checkbox" aria-checked="${d.meals.includes(i)}" data-meal="${i}"><span class="fx-tick">${ICON.check}</span><span class="fx-n">${esc(m.name.replace(/^Meal \d+:\s*/, ''))}<i>${esc(m.time)}</i></span><span class="fx-t"><b>${macro(m, /P:\s*(\d+)/)} g</b><i>${macro(m, /(\d+)\s*kcal/)} kcal</i></span></button></li>`).join('')}${extraRows(d)}</ul>${addFood}
    <div class="fx-water"><span>Water<i>${(d.water * .5).toFixed(1)} of 3.5 L</i></span><canvas class="fm-water" data-level="${Math.min(1, d.water / 7)}" data-from="${lastWater}" aria-hidden="true"></canvas><button data-water="-1" aria-label="Remove half a litre" ${d.water ? '' : 'disabled'}>${ICON.minus}</button><button data-water="1" aria-label="Add half a litre">${ICON.plus}</button></div>`;
  /* only redraw when something changed, so a tap never lands on a button that is being replaced */
  $$('.fx-fuel').forEach(e => { if (e.fxHtml !== html) { e.innerHTML = html; e.fxHtml = html; } }); lastWater = Math.min(1, d.water / 7); if (FM()) FM().scan();
}
/* weight */
const bodyLog = f => { const by = {}; read('body', []).forEach(b => { if (b[f] && b.date) by[b.date] = +b[f]; }); return Object.keys(by).sort().map(date => ({ date, y: by[date] })); };
let draftW = null, touched = false;
function renderWeight() {
  const pts = bodyLog('weight'), last = pts[pts.length - 1], isT = last && last.date === today();
  /* start from the last weight, also when it has only just arrived from the other phone */
  if (draftW == null || !touched) draftW = last ? last.y : 105;
  const wk = last && pts.filter(p => parse(last.date) - parse(p.date) >= 6 * DAY).pop();
  const diff = wk ? last.y - wk.y : null;
  $('#fxWeight').innerHTML = `<div class="fx-cardhead"><h2>Weight</h2><span>${isT ? 'Logged today' : last ? 'Last ' + ago(last.date) : 'Goal 91–94 kg'}</span></div>
    <div class="fx-step"><button data-w="-0.1" aria-label="Lower by 0.1">${ICON.minus}</button><label><input id="fxW" type="text" inputmode="decimal" value="${draftW.toFixed(1)}" aria-label="Body weight in kg"><span>kg</span></label><button data-w="0.1" aria-label="Raise by 0.1">${ICON.plus}</button></div>
    ${diff == null ? `<p class="fx-note">${pts.length ? 'Log for a week to see your trend.' : 'Weigh in the morning, before food.'}</p>` : `<p class="fx-note">${diff === 0 ? 'No change' : (diff < 0 ? 'Down ' : 'Up ') + kg(Math.abs(diff)) + ' kg'} since ${shortDate(wk.date)}</p>`}
    <button class="fx-go wide" data-savew>${isT ? 'Update weight' : 'Save weight'}</button>`;
}
async function saveWeight() {
  const v = parseFloat(String($('#fxW').value).replace(',', '.'));
  if (!(v >= 30 && v <= 250)) { toast('Enter a weight between 30 and 250 kg'); return; }
  const all = read('body', []), i = all.findIndex(b => b.date === today() && b.weight), old = i >= 0 ? all[i] : {};
  if (i >= 0) await API().forgeDB.deleteBody(i);
  const { _sbid, ...keep } = old;
  draftW = v; touched = false;
  await API().forgeDB.addBody({ waist: null, notes: '', ...keep, date: today(), weight: v }); SND().play('tick');
  API().renderBodyLogs(); render(); toast(v.toFixed(1) + ' kg saved');
}
/* recovery */
function worked() {
  const t = {}; logs().forEach(l => { const e = EX[key(l.exercise)]; if (!e || !l.date) return; const n = daysAgo(l.date); if (n < 0 || n > 3) return; const a = [1, .7, .4, .15][n]; e.groups.forEach((g, i) => { t[g] = Math.max(t[g] || 0, i ? a * .5 : a); }); });
  return t;
}
function renderRecovery() {
  const t = worked(), hot = Object.keys(t).filter(g => t[g] >= .7);
  $('#fxRec').innerHTML = `<div class="fx-cardhead"><h2>Recovery</h2></div><div class="fx-bodies"></div><p class="fx-note">${Object.keys(t).length ? (hot.length ? 'Still recovering: ' + hot.map(g => GNAME[g].toLowerCase()).join(', ') + '.' : 'Nearly fresh everywhere.') + ' Brighter means trained more recently.' : 'Muscles light up here after you train them, then fade over three days.'}</p>`;
  paint($('.fx-bodies', $('#fxRec')), t);
}
function renderPhase() {
  const p = program(), ph = PHASES[p.phase]; $('#fxPhase').hidden = !!p.set; if (p.set) return;
  $('#fxPhase').innerHTML = `<div class="fx-cardhead"><h2>${p.set ? `Week ${p.week} of 32` : 'Your 32 weeks'}</h2><span>${p.set ? ph[2] : ''}</span></div>
    <div class="fx-phases" aria-hidden="true">${PHASES.map((x, i) => `<i style="flex:${x[1] - x[0] + 1}" class="${p.set && i < p.phase ? 'past' : i === p.phase && p.set ? 'now' : ''}"><u style="width:${p.set && i === p.phase ? (p.week - x[0] + 1) / (x[1] - x[0] + 1) * 100 : 0}%"></u></i>`).join('')}</div>
    <p class="fx-note">${p.set ? (p.deload ? 'Deload week. Sets are halved for you.' : !p.began ? 'Week 1 starts with your first workout.' : p.week < 32 ? `Next: ${(PHASES[p.phase + 1] || ph)[2].toLowerCase()}, week ${(PHASES[p.phase + 1] || ph)[0]}.` : 'Final week.') : 'Tell FORGE which week you’re in and it sets your calories and deloads.'}</p>
    ${p.set ? `<dl class="fx-dl">${[['Eat', window.forgeTune.target(p.phase).cal.toLocaleString('en-US') + ' kcal'], ['Protein', window.forgeTune.target(p.phase).protein + ' g'], ['Weeks left in phase', ph[1] - p.week]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl>` : ''}${p.set ? '<button class="fx-text" data-go="plan">Open the plan</button>' : `<div class="fx-pick"><label for="fxWk">I’m in week</label><select id="fxWk">${Array.from({ length: 32 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select><button class="fx-go" data-setweek>Set week</button></div>`}`;
}
function renderResume() {
  const a = read('active', null), b = $('#fxResume'); b.hidden = !a || !$('#fxPlayer').hidden;
  document.body.classList.toggle('has-resume', !b.hidden);
  if (a) { b.dataset.kind = META[a.id].kind; b.innerHTML = `<b>${META[a.id].name}</b><span id="fxResClock">${clock((Date.now() - a.start) / 1000)}</span><i>Resume</i>`; }
}

/* ───────────── Progress ───────────── */
function lineChart(host, pts, o) {
  host.textContent = '';
  if (pts.length < 2) { host.innerHTML = bare(o.art || 'line', pts.length ? kg(pts[0].y) + ' ' + o.unit : 'Nothing logged yet', pts.length ? 'One more entry and your trend line starts here.' : esc(o.empty), o.cta); return; }
  const W = Math.max(280, host.clientWidth || 600), H = o.h || 230, L = 40, R = 54, T = 14, B = 26;
  const xs = pts.map(p => +parse(p.date)), ys = pts.map(p => p.y).concat(o.goal ? [o.goal[1]] : []);
  let lo = Math.min(...ys), hi = Math.max(...ys); const span = Math.max(hi - lo, o.min || 2), raw = span / 3;
  const mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  lo = Math.floor(lo / step) * step; hi = Math.ceil((hi + step * .05) / step) * step;
  const x = v => L + (v - xs[0]) / (xs[xs.length - 1] - xs[0]) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let g = ''; for (let v = lo; v <= hi + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${kg(v)}</text>`;
  const smooth = o.smooth ? pts.map((p, i) => { const w = pts.filter((q, j) => j <= i && xs[i] - xs[j] < 7 * DAY); return w.reduce((s, q) => s + q.y, 0) / w.length; }) : ys;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + x(xs[i]).toFixed(1) + ' ' + y(smooth[i]).toFixed(1)).join(''), n = pts.length - 1;
  const goal = o.goal ? `<line x1="${L}" x2="${W - R}" y1="${y(o.goal[1])}" y2="${y(o.goal[1])}" class="goal"/><text x="${L + 4}" y="${y(o.goal[1]) - 6}" class="lbl">${esc(o.goal[0])}</text>` : '';
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="--s:${o.color}" tabindex="0" role="img" aria-label="${esc(o.title)}, from ${kg(smooth[0])} to ${kg(smooth[n])} ${o.unit}. Use arrow keys to read points.">${g}${goal}
    <path d="${d}L${x(xs[n])} ${H - B}L${x(xs[0])} ${H - B}Z" class="area"/>${o.smooth ? pts.map((p, i) => `<circle cx="${x(xs[i])}" cy="${y(p.y)}" r="2.500" class="raw"/>`).join('') : ''}<path d="${d}" class="line" pathLength="1"/>
    <circle cx="${x(xs[n])}" cy="${y(smooth[n])}" r="5" class="end"/><text x="${x(xs[n]) + 11}" y="${y(smooth[n]) + 5}" class="val">${kg(Math.round(smooth[n] * 10) / 10)}</text>
    <text x="${L}" y="${H - 6}">${shortDate(pts[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${shortDate(pts[n].date)}</text>
    <g class="cross" hidden><line y1="${T}" y2="${H - B}"/><circle r="5" class="end"/></g></svg><div class="fx-tip" hidden></div>
    <details class="fx-table"><summary>Show as a table</summary><div><table><thead><tr><th>Date</th><th>${esc(o.col)}</th></tr></thead><tbody>${pts.slice().reverse().map(p => `<tr><td>${shortDate(p.date)}</td><td>${kg(Math.round(p.y * 10) / 10)} ${o.unit}</td></tr>`).join('')}</tbody></table></div></details>`;
  const s = $('svg', host), tip = $('.fx-tip', host), cr = $('.cross', s); let cur = n;
  const at = i => { cur = i; cr.removeAttribute('hidden'); const cx = x(xs[i]), cy = y(smooth[i]); $('line', cr).setAttribute('x1', cx); $('line', cr).setAttribute('x2', cx); $('circle', cr).setAttribute('cx', cx); $('circle', cr).setAttribute('cy', cy);
    tip.hidden = false; tip.textContent = ''; const b = document.createElement('b'), t = document.createElement('span'); b.textContent = kg(Math.round(pts[i].y * 10) / 10) + ' ' + o.unit; t.textContent = shortDate(pts[i].date) + (o.smooth ? ' · 7-day avg ' + kg(Math.round(smooth[i] * 10) / 10) : ''); tip.append(b, t);
    tip.style.left = Math.min(Math.max(cx, 70), W - 80) + 'px'; tip.style.top = Math.max(cy - 14, 44) + 'px'; };
  const off = () => { cr.setAttribute('hidden', ''); tip.hidden = true; };
  s.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; let b = 0; xs.forEach((v, i) => { if (Math.abs(x(v) - px) < Math.abs(x(xs[b]) - px)) b = i; }); at(b); });
  s.addEventListener('pointerleave', off); s.addEventListener('blur', off); s.addEventListener('focus', () => at(n));
  s.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') at(Math.max(0, cur - 1)); else if (e.key === 'ArrowRight') at(Math.min(n, cur + 1)); else return; e.preventDefault(); });
}
let lift = null;
/* the trend in words, or what is still missing */
function trendText(pts) {
  const t = RU().trend(pts, today()), r = v => kg(Math.round(Math.abs(v) * 10) / 10); if (t.s === 'wait') return `<b>Trend: too early</b>${t.why === 'few' ? `${t.have} of ${t.need} sessions in the last 8 weeks.` : t.why === 'short' ? 'Needs two weeks between the first and the last session.' : 'Nothing logged in the last three weeks.'}`;
  return `<b data-t="${t.s}">${{ up: `Up about ${r(t.month)} kg a month`, down: `Down about ${r(t.month)} kg a month`, flat: 'Holding steady' }[t.s]}</b>${t.n} sessions over ${t.weeks} weeks. Reps you had left are counted.`;
}
const rt = (at, t, n, s) => `<button class="rt-row" ${at}><span>${t}<i>${s}</i></span>${n == null ? '' : `<b>${n}</b>`}</button>`;
function renderProgress() {
  /* lifts, most logged first */
  const count = {}; logs().forEach(l => { if (+l.weight > 0) count[l.exercise] = (count[l.exercise] || 0) + 1; });
  const names = Object.keys(count).sort((a, b) => count[b] - count[a]);
  if (!lift || !names.includes(lift)) lift = names[0] || null;
  const sel = $('#fxLift'); sel.innerHTML = names.length ? names.map(n => `<option ${n === lift ? 'selected' : ''}>${esc(n)}</option>`).join('') : '<option>No lifts yet</option>'; sel.disabled = !names.length;
  const h = lift ? history(lift).slice().reverse() : [];
  const pts = RU().sessions(h), ex = lift && EX[key(lift)];
  const b = best(h);
  $('#fxLiftFact').textContent = lift ? `Heaviest: ${kg(b.w)} kg × ${b.r[b.w]}` : '';
  $('#fxLiftTrend').innerHTML = lift && !(ex && ex.meters) ? trendText(pts) : '';
  lineChart($('#fxLiftChart'), pts, { title: 'Estimated one-rep max for ' + (lift || ''), unit: 'kg', col: 'Estimated 1-rep max', min: 6, color: ex && LOWER.has(ex.groups[0]) ? 'var(--lower)' : 'var(--upper)', empty: 'Finish a workout and your strength line starts here.', art: 'climb', cta: '<button class="fx-quiet" data-go="train">Go to Train</button>' });
  lineChart($('#fxWeightChart'), bodyLog('weight'), { title: 'Body weight', unit: 'kg', col: 'Weight', min: 2, smooth: true, goal: ['Goal 94 kg', 94], color: '#f2f2f4', empty: 'Save your weight and the trend shows here.', cta: '<button class="fx-quiet" data-weigh>Log today’s weight</button>' });
  /* sets this week vs plan */
  const want = {}, got = {}, start = iso(monday(new Date()));
  ['upper-a', 'lower-a', 'upper-b', 'lower-b'].forEach(id => planned(id).forEach(e => { const g = e.groups[0]; if (g) want[g] = (want[g] || 0) + e.sets; }));
  logs().forEach(l => { const e = EX[key(l.exercise)]; if (e && l.date >= start) got[e.groups[0]] = (got[e.groups[0]] || 0) + (repList(l).length || +l.sets || 0); });
  muscleMap(want, got, start); if (window.forgeTips) window.forgeTips.sets(want); renderLevels(); renderStuck(); if (window.forgePhotos) window.forgePhotos.render();
  /* 12 week calendar */
  const s0 = monday(new Date()); s0.setDate(s0.getDate() - 77); let cal = '', total = 0;
  for (let w = 0; w < 12; w++) { cal += '<div>'; for (let d = 0; d < 7; d++) { const x = new Date(s0); x.setDate(s0.getDate() + w * 7 + d); const ds = iso(x), did = doneOn(ds); if (did) total++; cal += `<i data-kind="${did ? (did === 'other' ? 'home' : META[did].kind) : ''}" class="${ds === today() ? 'now' : ''} ${ds > today() ? 'future' : ''}" title="${shortDate(ds)}: ${did ? (did === 'other' ? 'workout' : META[did].name) : 'no workout'}"></i>`; } cal += '</div>'; }
  $('#fxCal').innerHTML = `<div class="fx-cardhead"><h2>Last 12 weeks</h2><span>${total} workout${total === 1 ? '' : 's'}</span></div><div class="fx-cal">${cal}</div><div class="fx-key"><i data-kind="upper"></i>Upper<i data-kind="lower"></i>Lower<i data-kind="box"></i>Boxing<i data-kind="home"></i>Other</div>${rt('data-consist', 'Consistency', window.forgeReturn.consist().score, 'Last 4 weeks, rest days included')}`;
  $('#fxHead').innerHTML = rt('data-forecast', 'Where this is heading', null, 'Weight, waist and lifts at week 32') + rt('data-twin', 'Then, now and week 32', null, 'Your body from your own weight and waist') + rt('data-patterns', 'What helps you train better', null, 'Sleep and protein, next to your reps');
  /* records */
  const recs = names.map(n => { const hh = history(n), bb = best(hh), r = bb.r[bb.w]; const d = hh.filter(x => x.sets.some(s => s.w === bb.w && s.r === r)).pop(); return { n, w: bb.w, r, d: d && d.date }; }).filter(r => r.d).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
  $('#fxRecs').innerHTML = `<div class="fx-cardhead">${fold('fxRecs', 'Personal records')}<span>${recs.length ? `${recs.length} lift${recs.length > 1 ? 's' : ''}` : ''}</span></div>${recs.length ? `<ul class="fx-recs">${recs.map(r => `<li><span>${esc(r.n)}<i>${ago(r.d)}</i></span><b>${kg(r.w)} kg × ${r.r}</b><button class="px-ic" data-sharelift="${esc(r.n)}" aria-label="Share ${esc(r.n)}">${ICON.share}</button></li>`).join('')}</ul>` : '<div class="fx-empty"><b>No records yet</b><p>Your first workout sets them. Every one after tries to beat them.</p></div>'}`;
}
/* the 3D body glows by sets done this week. Tapping a muscle, on him or in the list, shows its lifts. */
let muscle = null, mapNow = null, mapMode = 'week'; const BACKSIDE = new Set(['back', 'traps', 'triceps', 'glutes', 'hams', 'calves']);
function muscleMap(want, got, start) {
  const names = Object.keys(want).sort((a, b) => LOWER.has(a) - LOWER.has(b) || want[b] - want[a]); mapNow = { want, got, start, names };
  if (!muscle) muscle = names.slice().sort((a, b) => (got[b] || 0) - (got[a] || 0))[0];
  const host = $('#fxMap'); $$('[data-map]').forEach(b => b.setAttribute('aria-pressed', b.dataset.map === mapMode)); $('#fxMapKey').hidden = mapMode !== 'grow';
  if (mapMode === 'grow') { const by = mapNow.grow = window.forgePast.growth(want), L = window.forgePast.light(by); $('#fxVol').innerHTML = window.forgePast.rows(by, names, muscle, esc, g => GNAME[g]); host.forgeLit = L.lit; host.forgeTone = L.tone; host.forgeMap = { sel: muscle, tap: g => pickMuscle(g) }; if (host.forgeRedo) host.forgeRedo(); return muscleInfo(); }
  host.forgeTone = null;
  $('#fxVol').innerHTML = names.map(g => `<button class="fx-vol" data-muscle="${g}" data-kind="${LOWER.has(g) ? 'lower' : 'upper'}" aria-pressed="${g === muscle}"><span>${GNAME[g]}</span><span class="bar"><i style="width:100%"></i><u style="width:${Math.min(1, (got[g] || 0) / want[g]) * 100}%"></u></span><b>${got[g] || 0}<em> of ${want[g]}</em></b></button>`).join('');
  const lit = {}; Object.keys(got).forEach(g => { lit[g] = Math.min(1, .22 + .78 * got[g] / (want[g] || got[g])); });
  host.forgeLit = lit; host.forgeMap = { sel: muscle, tap: g => pickMuscle(g) }; if (host.forgeRedo) host.forgeRedo(); muscleInfo();
}
function muscleInfo() {
  if (mapMode === 'grow') { const b = mapNow.grow[muscle]; $('#fxMuscle').dataset.kind = LOWER.has(muscle) ? 'lower' : 'upper'; $('#fxMuscle').innerHTML = b ? window.forgePast.info(b, GNAME[muscle]) : `<div class="mm-top"><h3>${GNAME[muscle]}</h3></div><p class="fx-note">Works as a helper in other lifts, so it has no trend of its own.</p>`; return; }
  const { want, got, start } = mapNow, g = muscle, n = got[g] || 0, w = want[g] || 0, by = {};
  logs().forEach(l => { const e = EX[key(l.exercise)]; if (e && l.date >= start && e.groups[0] === g) (by[e.name] = by[e.name] || []).push(l); });
  const plan4 = [...new Set(['upper-a', 'lower-a', 'upper-b', 'lower-b'].flatMap(id => PROGRAM[id].ex).filter(e => e.groups[0] === g).map(e => e.name))], left = plan4.filter(x => !by[x]);
  const done = Object.keys(by).map(x => { const sets = by[x].reduce((s, l) => s + (repList(l).length || +l.sets || 0), 0), top = Math.max(...by[x].map(l => +l.weight || 0)); return `<li><span>${esc(x)}</span><b>${sets} set${sets === 1 ? '' : 's'}${top ? ' <i>at ' + kg(top) + ' kg</i>' : ''}</b></li>`; }).join('');
  $('#fxMuscle').dataset.kind = LOWER.has(g) ? 'lower' : 'upper';
  $('#fxMuscle').innerHTML = `<div class="mm-top"><h3>${GNAME[g]}</h3><p><b>${n}</b>${w ? ` of ${w} sets` : ' sets'}</p></div>${done ? `<ul class="fx-recs">${done}</ul>` : ''}<p class="fx-note">${!w && !n ? 'Works as a helper in other lifts. No sets of its own this week.' : n >= w ? 'All done for this week.' : left.length ? 'Still to come: ' + left.slice(0, 3).map(esc).join(', ') + (left.length > 3 ? ` and ${left.length - 3} more.` : '.') : `${w - n} sets to go.`}${RU().RANGE[g] ? ` A good week is ${RU().RANGE[g].join(' to ')} sets.` : ''}</p>`;
}
function pickMuscle(g, turn) {
  muscle = g; const host = $('#fxMap'); host.forgeMap.sel = g; $$('#fxVol [data-muscle]').forEach(b => b.setAttribute('aria-pressed', b.dataset.muscle === g)); muscleInfo();
  if (host.forgeRedo) host.forgeRedo(turn ? (BACKSIDE.has(g) ? Math.PI : 0) : undefined); try { navigator.vibrate && navigator.vibrate(12); } catch { /* unsupported */ }
}
let span = 7;
function renderSum() {
  const from = span ? iso(new Date(Date.now() - (span - 1) * DAY)) : '0', L = logs().filter(l => l.date >= from && l.date <= today());
  const change = f => { const p = bodyLog(f).filter(x => x.date >= from), d = p.length > 1 ? p[p.length - 1].y - p[0].y : null; return d == null ? '–' : (d > 0 ? '+' : d < 0 ? '−' : '') + kg(Math.round(Math.abs(d) * 10) / 10); };
  const lifted = L.reduce((s, l) => { const e = EX[key(l.exercise)]; return s + (e && e.meters ? 0 : (+l.weight || 0) * repList(l).reduce((a, b) => a + b, 0)); }, 0);
  const cells = [[new Set(L.map(l => l.date)).size, 'workouts'], [L.reduce((s, l) => s + (repList(l).length || +l.sets || 0), 0), 'sets'], [Math.round(lifted).toLocaleString('en-US'), 'kg lifted'], [change('weight'), 'kg body weight'], [change('waist'), 'in waist']];
  $('#fxSum').innerHTML = `<div class="fx-cardhead">${fold('fxSum', 'Totals')}</div><div class="fx-seg" role="group" aria-label="Period">${[[7, '7 days'], [30, '30 days'], [0, 'All time']].map(([n, t]) => `<button data-span="${n}" aria-pressed="${n === span}">${t}</button>`).join('')}</div><dl class="fx-sum">${cells.map(c => `<div><dd>${c[0]}</dd><dt>${c[1]}</dt></div>`).join('')}</dl>`;
}
/* ───────────── shared: tab hero, art, sheet ───────────── */
function hero(id, o) {
  const h = $('#' + id); h.dataset.kind = o.kind || 'rest'; const n = Math.max(5, String(o.title).length);
  $('.fx-herotext', h).innerHTML = `<h1 style="--n:${n}"><span>${esc(o.title)}</span></h1><p class="fx-sub">${esc(o.sub || '')}</p><p class="fx-facts">${(o.facts || []).filter(Boolean).map(esc).join('<i></i>')}</p><div class="fx-row">${o.btn || ''}</div>`;
  const bar = $('.fx-herobar span', h); if (bar) bar.textContent = o.bar || '';
}
/* a Push day shows pushing, a Pull day shows pulling, even when the plan mixes in the other */
const MOVES = { Push: ['chest', 'delts', 'triceps'], Pull: ['back', 'biceps', 'traps', 'forearms'] };
function poses(sub, L) { const ok = MOVES[sub], rear = e => /reverse|rear|face pull/i.test(e.name), fit = ok ? L.filter(e => rear(e) ? sub === 'Pull' : ok.includes(e.groups[0])) : L; return (fit.length ? fit : L).map(e => e.name); }
function art(id, names, lit) {
  const host = $('#' + id + ' .fx-heroart'), demo = names.join('|'); let s = $('.fx-stage', host);
  if (!s || s.dataset.demo !== demo) { host.textContent = ''; s = document.createElement('div'); s.className = 'fx-stage'; s.dataset.demo = demo; s.dataset.quiet = ''; s.dataset.pad = names[0] === 'idle' ? 1.02 : 1.0; host.append(s); }
  s.forgeLit = lit; if (FM()) FM().scan();
}
let S = null, skipPop = false;
function openSheet(html, o) {
  o = o || {}; const el = $('#fxSheet'), fresh = !S; S = { ...o, from: fresh ? document.activeElement : S.from }; el.dataset.kind = o.kind || 'rest';
  el.innerHTML = `<header class="sh-top"><button class="px-ic" data-sheet="close" aria-label="Close">${ICON.close}</button><b>${esc(o.title || '')}</b>${o.action || '<span></span>'}</header><div class="sh-body">${html}</div>`;
  el.classList.toggle('rise', fresh && !vtOn); el.hidden = false; el.setAttribute('aria-label', o.title || 'Details'); el.scrollTop = 0; document.body.classList.add('has-sheet'); $$('main, .fx-nav, #fxResume').forEach(e => { e.inert = true; });
  if (fresh) try { window.history.pushState({ sheet: 1 }, ''); } catch { /* file:// */ }
  el.focus({ preventScroll: true }); if (FM()) FM().scan(); return el;
}
function hideSheet() { const el = $('#fxSheet'), s = S; S = null; el.hidden = true; el.textContent = ''; document.body.classList.remove('has-sheet'); if (!A) $$('main, .fx-nav, #fxResume').forEach(e => { e.inert = false; }); if (s && s.from && s.from.isConnected) s.from.focus({ preventScroll: true }); if (s && s.end) s.end(); }
/* a half-filled form asks once before it is thrown away */
function mayClose() { if (!S || !S.dirty || S.sure) return true; S.sure = true; toast('Not saved yet. Close again to discard.'); setTimeout(() => { if (S) S.sure = false; }, 4000); return false; }
function closeSheet(force) { if (!S || S.closing || !force && !mayClose()) return; S.closing = true; vt('close', hideSheet); skipPop = true; window.history.back(); }

/* ───────────── one lift, explained ───────────── */
const HOW = n => (window.forgeHow || {})[key(n)];
const STEP = ['Ease', 'Stretch', 'Drive', 'Squeeze'];
function howList(e) {
  const h = HOW(e.name), t = (String(e.tempo).match(/\d+/g) || []).map(Number); if (!h) return `<p>${e.cue}</p>`;
  return `<ol class="how"><li><b>Set up</b><p>${esc(h.set)}</p></li>${h.steps.map((s, i) => `<li data-step="${i}"><b>${STEP[i]}${t[i] ? `<i>${t[i]} s</i>` : ''}</b><p>${esc(s)}</p></li>`).join('')}<li class="bad"><b>Avoid</b><p>${esc(h.avoid)}</p></li></ol>`;
}
function openLift(name, id) {
  const e = tuned(EX[key(name)]); if (!e) return; const p = plan(e, !eases(id)), hist = history(e.name).slice(0, 4), b = best(history(e.name)), P = PROGRAM[id], i = P && P.ex.length ? sess(id).L.findIndex(x => key(x.e.name) === key(name)) : -1, vid = API().EXERCISE_VIDEOS[e.name];
  const el = openSheet(`<div data-steps>
    <div class="fx-stage sh-stage" data-story="lift" data-demo="${esc(e.name)}"></div><p class="sh-hint">Drag to turn</p>${HOW(e.name) ? phaseBar(e.name) : ''}
    <h1>${esc(e.name)}</h1><p class="sh-sub">${esc(e.equip.replace(/ · STRENGTH/, ''))}</p>${HOW(e.name) ? `<button class="fx-quiet wide fc-open" data-form-check="${esc(e.name)}">Check my form</button>` : ''}${window.forgeCam && window.forgeCam.can(e.name) ? `<button class="fx-quiet wide cam-open" data-count="${esc(e.name)}">${ICON.cam}Count my reps with the camera</button>` : ''}
    <dl class="fx-big"><div><dd>${p.sets} × ${esc(p.range)}</dd><dt>sets × reps</dt></div><div><dd>${p.w ? kg(p.w) + ' kg' : '–'}</dd><dt>${p.w ? 'lift today' : 'no weight yet'}</dt></div><div><dd>${clock(e.rest)}</dd><dt>rest</dt></div></dl>
    <p class="fx-note">${esc(p.why)}</p>${e.base ? `<p class="fx-note">You changed this from ${e.base.sets} × ${e.base.lo}–${e.base.hi}.</p><button class="fx-text" data-untune="${esc(e.name)}">Back to the plan</button>` : ''}
    <h2>How to do it</h2>${howList(e)}</div>
    <h2>What it works</h2><div class="fx-bodies"></div><p class="fx-note mid">${esc(e.muscles.replace(/RIR [\d-]+ · /, ''))}</p>
    <details class="fx-more"><summary>Coaching notes</summary><p>${e.cue}</p></details>
    ${hist.length ? `<h2>Last times</h2><ul class="fx-recs">${hist.map(h => `<li><span>${shortDate(h.date)}</span><b>${[...new Set(h.sets.map(s => s.w))].map(w => (w ? kg(w) + ' × ' : '') + h.sets.filter(s => s.w === w).map(s => s.r + (s.secs ? ` in ${s.secs} s` : '')).join(', ')).join(' / ')}</b></li>`).join('')}</ul>${b.e ? `<p class="fx-note">Best ever: ${kg(b.w)} kg × ${b.r[b.w]}</p>` : ''}` : ''}
    <div class="sh-foot">${i >= 0 ? `<button class="fx-go" data-startat="${id}" data-name="${esc(e.name)}">Start here</button>` : ''}${vid ? `<button class="fx-quiet" data-video="${esc(e.name)}">Watch a video</button>` : ''}</div><button class="fx-text" data-pain="${esc(e.name)}">Something hurts on this lift</button>`, { title: '', kind: e.kind, lift: name });
  const st = $('.sh-stage', el); if (st) { st.forgeLoad = loadFor(e, p.w); st.forgeReps = p.r || 8; }
  const lit = {}; e.groups.forEach((g, j) => { lit[g] = j ? .35 : 1; }); paint($('.fx-bodies', el), lit);
}

/* ───────────── strength levels ─────────────
   FORGE's own ladder: estimated one-rep max as a multiple of body weight. Not an official standard. */
const LEVELS = ['Cub', 'Prowler', 'Hunter', 'Stalker', 'Panther', 'Apex'];
const LADDER = [['Bench press', /barbell.*bench press/i, [.5, .75, 1, 1.25, 1.5]], ['Squat', /barbell back squat/i, [.75, 1, 1.4, 1.75, 2.1]], ['Romanian deadlift', /barbell romanian/i, [.65, .95, 1.25, 1.6, 1.9]], ['Hip thrust', /hip thrust/i, [.8, 1.2, 1.7, 2.2, 2.7]]];
const bodyNow = () => { const p = bodyLog('weight').pop(); return p ? p.y : 0; };
const rung = (steps, e, bw) => steps.filter(x => e >= x * bw - 1e-6).length;
function levelUp(name, before, after) { const L = LADDER.find(l => l[1].test(name)), bw = bodyNow(); if (!L || !bw) return ''; const a = rung(L[2], before, bw), b = rung(L[2], after, bw); return b > a ? `Level ${b + 1}: ${LEVELS[b]}` : ''; }
function renderLevels() {
  const el = $('#fxLevels'), bw = bodyNow(), all = [...new Set(Object.values(EX).map(e => e.name))];
  el.innerHTML = `<div class="fx-cardhead">${fold('fxLevels', 'Strength levels')}<span>${bw ? `At ${kg(bw)} kg` : ''}</span></div>${!bw ? '<p class="fx-note">Levels compare your lifts with your body weight. Log your weight to see them.</p><button class="fx-go" data-weigh>Log today’s weight</button>' : `<ul class="lv-list">${LADDER.map(([title, re, steps]) => {
    const name = all.find(n => re.test(n)), e = name ? best(history(name)).e : 0, n = rung(steps, e, bw), lo = n ? steps[n - 1] * bw : 0, hi = n < 5 ? steps[n] * bw : 0, p = hi ? Math.max(0, Math.min(1, (e - lo) / (hi - lo))) : 1;
    return `<li><button data-lift="${esc(name || '')}" data-level="${e ? n + 1 : 0}" aria-label="${title}: ${e ? `level ${n + 1}, ${LEVELS[n]}` : 'not started'}"><span class="lv-cat" style="--p:${e ? p.toFixed(3) : 0}" aria-hidden="true"></span><span class="lv-txt"><span>${title}</span><b>${e ? LEVELS[n] : 'Not started'}</b><i>${e ? `Level ${n + 1} of 6. Est. max ${kg(Math.round(e))} kg` : 'Log it once to get a level'}</i><u aria-hidden="true">${steps.map((_, k) => `<s class="${k < n ? 'on' : ''}" style="--p:${k === n && e ? p.toFixed(3) : 0}"></s>`).join('')}</u><em>${!e ? '' : hi ? `${kg(Math.ceil(hi - e))} kg more for ${LEVELS[n + 1]}` : 'Top level'}</em></span></button></li>`; }).join('')}</ul><p class="fx-note">FORGE’s own ladder, based on your estimated one-rep max and body weight. It is not an official standard.</p>`}`;
}

/* four buttons that hold him in one part of the rep */
const HINT = 'Tap a part to hold him there.', still4 = n => /farmer/i.test(n);
const phaseBar = n => still4(n) || !FM() ? '' : `<div class="rep-parts"><div role="group" aria-label="Hold one part of the rep">${FM().BEAT.map((t, i) => `<button data-part="${i}" aria-pressed="false" style="--p:${FM().TINT[i]}">${t}</button>`).join('')}</div><p aria-live="polite">${HINT}</p></div>`;
function holdPhase(b) {
  const box = b.closest('.rep-parts'), on = b.getAttribute('aria-pressed') !== 'true', n = +b.dataset.part, form = $('#fcGood'), host = form || $('.fx-stage', b.closest('[data-steps]')), lift = host.dataset.demo;
  $$('button', box).forEach(q => q.setAttribute('aria-pressed', on && q === b)); $('p', box).textContent = on ? HOW(lift).steps[n] : HINT;
  if (form) { link.hold = on ? n : null; link.clk = FM().holdAt(FM().beats(EX[key(lift)].tempo), n); formRedo(); } else { host.forgeHold = on ? n : null; if (host.forgeRedo) host.forgeRedo(); }
}
/* he starts dry and is soaked by about the eighteenth logged set */
const sweatNow = () => Math.min(1, A.ex.reduce((n, x) => n + x.sets.filter(s => s.done).length, 0) / 18);
/* the weight on his bar is the weight you typed */
const loadFor = (e, w) => typeof e === 'string' ? EX[key(e)] ? loadFor(EX[key(e)], w) : null : !w ? null : e.bar ? { w, bar: e.barKg, out: plates(w, e.barKg).out } : { w };

/* ───────────── form check: right and wrong, side by side ───────────── */
let link = null;
function openForm(name) {
  const e = EX[key(name)], h = e && HOW(e.name); if (!h) return; const base = window.forgeAthlete.yaw(e.name), stage = (id, t, s) => `<figure class="fc" data-side="${id}"><div class="fx-stage" id="fc${id}" data-demo="${esc(e.name)}" data-quiet></div><figcaption><b>${t}</b><span>${esc(s)}</span></figcaption></figure>`;
  link = { clk: 0, yaw: 0, speed: 1, t: null, turn: null, hold: null, still: /raise|crunch|thrust|fly|incline|shoulder|overhead press|curl/i.test(e.name) ? .04 : .96, base };
  const el = openSheet(`<h1 class="fc-h">${esc(e.name)}</h1><div class="fc-pair ${window.forgeAthlete.lying(e.name) ? 'wide' : ''}">${stage('Good', 'Right', h.steps[2])}${stage('Bad', 'Mistake', h.avoid)}</div>
    ${phaseBar(e.name)}
    <div class="fx-seg" role="group" aria-label="Speed">${[[1, 'Normal'], [.3, 'Slow'], [0, 'Pause']].map(([v, t]) => `<button data-fc="${v}" aria-pressed="${v === 1}">${t}</button>`).join('')}</div>
    <div class="fx-seg" role="group" aria-label="View">${[[0, 'Front'], [90, 'Side'], [180, 'Back']].map(([v, t]) => `<button data-fcturn="${v}" aria-pressed="false">${t}</button>`).join('')}</div>
    <p class="fx-note">Drag either one and both turn. ${window.forgeAthlete.flaw(e.name).quick ? 'The position is the same: the mistake is the speed.' : 'The pin marks where it goes wrong.'}</p><h2>How to do it</h2>${howList(e)}<button class="fx-go wide" data-sheet="close">Got it</button>`, { title: 'Form check', kind: e.kind });
  const g = $('#fcGood', el), b = $('#fcBad', el); [g, b].forEach(s => { s.forgeLink = link; s.forgePad = 1; }); b.forgeBad = true; if (FM()) FM().scan();
}
const formRedo = () => ['#fcGood', '#fcBad'].forEach(s => { const x = $(s); if (x && x.forgeRedo) x.forgeRedo(); });

/* ───────────── Train ───────────── */
/* warm-up, finish and cool-down for each day */
const notesOf = id => DATA.NOTES[id] || { sections: [] };
const nice = t => { t = t.toLowerCase().replace(/ · /g, ', '); return t[0].toUpperCase() + t.slice(1); };
const list2 = items => `<ul class="fx-list">${items.map(([a, b]) => `<li><span>${esc(a)}</span>${b ? `<i>${esc(b[0].toUpperCase() + b.slice(1))}</i>` : ''}</li>`).join('')}</ul>`;
let pick = null;
const restId = d => d === 3 ? 'rest-wed' : 'rest';
function renderTrain() {
  const now = new Date().getDay(); if (!pick) { const a = read('active', null); pick = a ? a.id : idOn(today()) || restId(now); }
  const P = PROGRAM[pick], N = notesOf(pick === 'rest' ? 'rest-wed' : pick), isT = pick === (idOn(today()) || restId(now)), a = read('active', null), l = P && lastDone(P.id);
  const btn = a && a.id === pick ? '<button class="fx-go" data-resume>Resume workout</button>' : !P ? '' : P.ex.length ? `<button class="fx-go" data-start="${pick}">Start workout</button>` : '<button class="fx-go" data-boxing>Mark class done</button>';
  hero('fxTrainHero', { kind: P ? P.kind : 'rest', bar: 'Train, ' + (P && P.day != null ? 'every ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][P.day] : P ? 'any day' : pick === 'rest' ? 'every Sunday' : 'every Wednesday'), title: P ? P.name : 'Rest', sub: P ? P.sub : 'Mobility, 20 minutes', facts: P ? [P.dur.toLowerCase(), P.ex.length && P.ex.length + ' exercises', l ? 'last done ' + ago(l) : ''] : ['8+ hours sleep', 'easy walk'], btn: btn || '<button class="fx-go" data-go="train" data-to="fxLifts">See the stretches</button>' });
  art('fxTrainHero', P && P.ex.length ? poses(P.sub, sess(pick).L.map(x => x.e)) : [P ? 'boxing' : 'idle'], P ? undefined : {});
  $('#fxPick').innerHTML = `<div class="fx-cardhead"><h2>Pick a day</h2></div><div class="fx-days">${WEEK.map(d => { const id = byDay(d) || restId(d); return `<button class="fx-day" data-kind="${kindOf(id)}" data-state="${id === pick ? 'done' : byDay(d) ? 'due' : 'rest'}" data-pick="${id}" aria-pressed="${id === pick}" aria-label="${DAYNAME[d]}, ${byDay(d) ? META[id].name : 'rest'}"><span>${DAYNAME[d]}</span><b>${({ upper: 'U', lower: 'L', box: 'B' })[kindOf(id)] || 'R'}</b></button>`; }).join('')}</div><button class="fx-text" data-pick="db-home" aria-pressed="${pick === 'db-home'}">Can’t get to the gym? Do the dumbbell workout</button>`;
  const L = $('#fxLifts'), W = $('#fxWarm'), M = $('#fxMusc'), F = $('#fxAfter'); [L, W, M, F].forEach(e => { e.hidden = false; e.dataset.kind = P ? P.kind : 'rest'; });
  if (P && P.ex.length) {
    const Q = sess(pick); L.innerHTML = `<div class="fx-cardhead"><h2>Lifts</h2><span>${Q.L.reduce((s, x) => s + x.n, 0)} sets</span></div>${readyNote(pick)}${sessNote(Q)}<ol class="fx-lifts">${Q.L.map(x => planRow(x, pick)).join('')}</ol>${pick === idOn(today()) && !a && doneOn(today()) !== pick ? '<div class="dc-two"><button class="fx-quiet" data-dc="time">Short on time</button><button class="fx-quiet" data-dc="home">No gym today</button></div>' : ''}`;
    const w = N.sections.find(s => /warm/i.test(s.h)); W.hidden = !w; if (w) W.innerHTML = `<div class="fx-cardhead"><h2>Warm up first</h2><span>${(w.h.match(/\d+ MIN/) || [''])[0].toLowerCase()}</span></div>${list2(w.items)}`;
    const lit = {}; Q.L.forEach(({ e, n }) => { const g = e.groups[0]; if (g) lit[g] = (lit[g] || 0) + n; }); const top = Math.max(...Object.values(lit)), names = Object.keys(lit).sort((x, y) => lit[y] - lit[x]);
    M.innerHTML = `<div class="fx-cardhead"><h2>What it works</h2></div><div class="fx-bodies"></div><p class="fx-note mid">${names.map(g => `${GNAME[g]} ${lit[g]}`).join(', ')} sets</p>`; names.forEach(g => { lit[g] = .35 + .65 * lit[g] / top; }); paint($('.fx-bodies', M), lit);
    F.hidden = !N.finish && !N.cool; F.innerHTML = `<div class="fx-cardhead"><h2>When you finish</h2></div>${N.finish ? `<p class="fx-lead">${esc(N.finish.split('. ')[0].replace(' immediately after', '').replace(/@/, 'at'))}.</p>` : ''}${N.cool ? list2(N.cool.map(t => { const m = t.match(/^(.*?)\s+(\d.*)$/); return m ? [m[1], m[2]] : [t, '']; })) : ''}`;
  } else {
    const s = N.sections.filter(x => !/^MOBILITY FLOW/.test(x.h)); L.innerHTML = s[0] ? `<div class="fx-cardhead"><h2>${esc(nice(s[0].h.replace(/ · .*/, '')))}</h2><span>${(s[0].h.match(/\d+ MIN/) || [''])[0].toLowerCase()}</span></div>${list2(s[0].items)}` : '';
    [W, M].forEach((c, i) => { const x = s[i + 1]; c.hidden = !x; if (x) c.innerHTML = `<div class="fx-cardhead"><h2>${esc(nice(x.h.replace(/ · .*/, '')))}</h2><span>${(x.h.match(/\d+ MIN/) || [''])[0].toLowerCase()}</span></div>${list2(x.items)}`; }); F.hidden = true;
  }
}

/* ───────────── Fuel ───────────── */
const mealName = m => m.name.replace(/^Meal \d+:\s*/, '');
const phaseNow = () => program().phase + 1;
/* his own supplement list. It starts as the plan's four and lives next to the program, so it syncs and is backed up with it. */
const suppStart = () => DATA.SUPPS.map(x => ({ ...x }));
/* he changed whey at the end of 2026. A list saved before that shows the new name, and ticks saved under the old one still count. Nothing stored is rewritten */
const WHEY = ['MB Gold Whey', 'MB Performance Whey', 1798655400000], tookIt = (l, n) => (l || []).includes(n) || n === WHEY[1] && (l || []).includes(WHEY[0]);
const suppAll = () => { const l = (read('program', null) || {}).supps; return Array.isArray(l) ? l.filter(x => x && /^[\w-]{1,64}$/.test(x.id)).map(x => x.id === 'd0' && x.n === WHEY[0] && (x.at || 0) < WHEY[2] ? { ...x, n: WHEY[1] } : x) : suppStart(); };
const SUPPS = () => suppAll().filter(x => !x.x && x.n).map(x => ({ id: x.id, n: String(x.n).slice(0, 60), d: String(x.d || '').slice(0, 80), w: x.w ? 1 : 0 }));
function putSupp(x) {
  const l = suppAll(), i = l.findIndex(q => q.id === x.id), old = l[i]; if (i < 0) l.push(x); else l[i] = x;
  write('program', { ...(read('program', null) || {}), supps: l });
  /* a new name keeps the ticks made under the old one */
  if (old && !x.x && old.n !== x.n) { const F = read('fuel', {}); for (const k in F) if (tookIt(F[k].supps, old.n)) F[k].supps = [...new Set(F[k].supps.map(n => tookIt([n], old.n) ? x.n : n))]; write('fuel', F); }
}
function openSupp(id) {
  const x = SUPPS().find(q => q.id === id), chip = (v, t) => `<label><input type="radio" name="w" value="${v}" ${(x ? x.w : 0) === v ? 'checked' : ''}><span>${t}</span></label>`;
  openSheet(`<h1>${x ? 'Edit supplement' : 'Add supplement'}</h1><form class="fx-form" data-form="supp" data-id="${x ? esc(x.id) : ''}">${field('Name', `<input name="n" value="${x ? esc(x.n) : ''}" maxlength="60" placeholder="Magnesium" autocomplete="off" enterkeyhint="done">`)}${field('How much and when', `<input name="d" value="${x ? esc(x.d) : ''}" maxlength="80" placeholder="1 tablet, after dinner" autocomplete="off" enterkeyhint="done">`)}
    <div class="fx-field" role="radiogroup" aria-label="How often"><span>How often</span><div class="hx-chips two">${chip(0, 'Every day')}${chip(1, 'Once a week')}</div></div><p class="fx-err" id="spErr" role="alert" hidden></p><button class="fx-go wide">${x ? 'Save' : 'Add'}</button></form>${x ? `<button class="fx-text danger" data-suppdel="${esc(x.id)}">Delete</button>` : ''}`, { title: '', kind: 'upper', form: true });
}
function saveSupp(f) {
  const v = new FormData(f), n = String(v.get('n')).trim(), id = f.dataset.id, no = t => { const e = $('#spErr'); e.textContent = t; e.hidden = false; };
  if (!n) return no('Give it a name.'); if (SUPPS().some(x => x.id !== id && x.n.toLowerCase() === n.toLowerCase())) return no('That one is already on your list.');
  putSupp({ id: id || window.forgeStore.uid(), n, d: String(v.get('d')).trim(), w: +v.get('w') ? 1 : 0, at: Date.now() }); suppDone(id ? 'Saved' : n + ' added');
}
function suppDone(t) { if (S) S.dirty = false; closeSheet(true); renderFuelTab(); toast(t); window.dispatchEvent(new Event('forge:dirty')); }
/* days since it was last ticked, for the once-a-week ones */
const suppAgo = n => { const F = read('fuel', {}); const d = Object.keys(F).filter(k => k < today() && tookIt(F[k].supps, n)).sort().pop(); return d ? daysAgo(d) : null; };
function suppRow(s, on) { const g = s.w && !on ? suppAgo(s.n) : null, ok = g != null && g < 7, w = ok ? `Taken ${g === 1 ? 'yesterday' : g + ' days ago'}. Next in ${7 - g} day${7 - g === 1 ? '' : 's'}` : s.w && !on ? 'Due now' : '';
  return `<li><div><button class="tk" role="checkbox" aria-checked="${on}" data-supp="${esc(s.n)}" aria-label="${esc(s.n)} taken"><span class="fx-tick">${ICON.check}</span></button><button data-suppedit="${esc(s.id)}" aria-label="Edit ${esc(s.n)}"><span class="fx-n">${esc(s.n)}<i>${esc(s.d)}${w ? `${s.d ? '<br>' : ''}${w}` : ''}</i></span><span class="fx-t"><i>Edit</i></span></button></div></li>`; }
let openMeal = null, seePhase = null, lastLeft = null;
function renderFuelTab() {
  const N = window.forgeTune.target(program().phase), d = fuelDay(), E = eatenToday(N, d), eaten = E.meals, { cal, pro } = E, next = N.meals.findIndex((_, i) => !d.meals.includes(i));
  hero('fxFuelHero', { kind: 'upper', bar: 'Fuel' + (N.label ? `, phase ${phaseNow()} of 7` : ''), title: E.over ? (cal - N.cal).toLocaleString('en-US') : next < 0 ? 'Done' : (N.cal - cal).toLocaleString('en-US'), sub: E.over ? 'kcal over today’s target' : next < 0 ? 'Every meal eaten today' : 'kcal left today', facts: [`${pro} of ${N.protein} g protein`, `${(d.water * .5).toFixed(1)} of 3.5 L water`], btn: next < 0 ? '<button class="fx-quiet" data-water="1">Add water</button>' : `<button class="fx-go" data-meal="${next}">I ate ${esc(next === 0 ? 'meal 1' : 'meal ' + (next + 1))}</button><button class="fx-quiet" data-water="1">Add water</button>` });
  { const h = $('#fxFuelHero'), L = [[Math.max(0, N.protein - pro), 'g', 'protein left'], [Math.max(0, N.carbs - E.carb), 'g', 'carbs left'], [Math.max(0, N.fat - E.fat), 'g', 'fat left'], [Math.max(0, 3.5 - d.water * .5).toFixed(1), 'L', 'water left']]; let m = $('.fu-left', h); if (!m) { m = document.createElement('ul'); m.className = 'fu-left'; h.append(m); } m.innerHTML = L.map(([n, u, t]) => `<li><b>${n} <i>${u}</i></b> <span>${t}</span></li>`).join(''); }
  $('#fxFuelHero .fm-tank').dataset.level = Math.max(0, 1 - cal / N.cal);
  const left = N.cal - cal; if (view === 'fuel' && lastLeft > 0 && left > 0 && left !== lastLeft && FM() && !calm.matches) FM().count($('#fxFuelHero h1 span'), lastLeft); lastLeft = left;
  const bar = (n, v, t) => `<div class="fx-meter"><span>${n}</span><b>${v}<i> / ${t} g</i></b><div role="meter" aria-label="${n}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${t}"><div style="--v:${Math.min(1, v / t)}"></div></div></div>`;
  $('#fxMeals').innerHTML = `<div class="fx-cardhead"><h2>Meals</h2><span>${eaten.length} of ${N.meals.length} eaten</span></div><div class="fx-meters three">${bar('Protein', pro, N.protein)}${bar('Carbs', E.carb, N.carbs)}${bar('Fat', E.fat, N.fat)}</div>
    <ul class="fx-meals split">${N.meals.map((m, i) => `<li><div><button class="tk" role="checkbox" aria-checked="${d.meals.includes(i)}" data-meal="${i}" aria-label="${esc(mealName(m))} eaten"><span class="fx-tick">${ICON.check}</span></button><button data-mealinfo="${i}" aria-expanded="${openMeal === i}"><span class="fx-n">${esc(mealName(m))}<i>${esc(m.time)}</i></span><span class="fx-t"><b>${macro(m, /P:\s*(\d+)/)} g</b><i>${macro(m, /(\d+)\s*kcal/)} kcal</i></span></button></div><div class="mx${openMeal === i ? ' open' : ''}"><div><ul class="fx-dots">${m.desc.replace(/\.$/, '').split(/ · /).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div></li>`).join('')}${extraRows(d)}</ul>${addFood}<a class="fx-quiet wide" href="diet.html#p${phaseNow()}">Recipes and swaps</a><button class="rt-row" data-eat><span>What can I eat?<i>Plates that fit what you have left today</i></span></button><button class="rt-row" data-shop><span>Shopping list<i>The next 7 days of your meal plan, raw weights</i></span></button>`;
  $('#fxWater').innerHTML = `<div class="fx-cardhead"><h2>Water</h2><span>Goal 3.5 L</span></div><div class="fx-pool"><ol aria-hidden="true">${[3.5, 3, 2, 1].map(l => `<li style="bottom:${l / 3.5 * 100}%">${l === 3.5 ? '' : l + ' L'}</li>`).join('')}</ol><canvas class="fm-water" data-level="${Math.min(1, d.water / 7)}" data-from="${lastWater}" aria-hidden="true"></canvas><b>${(d.water * .5).toFixed(1)}<i> L</i></b></div><div class="fx-row"><button class="fx-quiet" data-water="-1" ${d.water ? '' : 'disabled'} aria-label="Remove half a litre">Undo</button><button class="fx-go" data-water="1">Drank half a litre</button></div>`; lastWater = Math.min(1, d.water / 7);
  const sp = d.supps || [], SL = SUPPS(), got = SL.filter(x => tookIt(sp, x.n)).length; $('#fxSupps').innerHTML = `<div class="fx-cardhead"><h2>Supplements</h2><span>${got ? `${got} of ${SL.length} taken` : SL.length ? 'Tap when taken' : ''}</span></div>${SL.length ? `<ul class="fx-meals split">${SL.map(x => suppRow(x, tookIt(sp, x.n))).join('')}</ul>` : '<p class="fx-note">Nothing on your list yet.</p>'}<button class="fx-quiet wide fd-add" data-suppedit="">Add supplement</button>`;
  const v = seePhase || phaseNow(), V = window.forgeTune.target(v - 1), ph = PHASES[v - 1];
  $('#fxTargets').innerHTML = `<div class="fx-cardhead">${fold('fxTargets', 'Targets by phase')}<span>Weeks ${ph[0]}–${ph[1]}</span></div><div class="fx-seg nums" role="group" aria-label="Phase">${PHASES.map((p, i) => `<button data-phase="${i + 1}" aria-pressed="${v === i + 1}" aria-label="Phase ${i + 1}, ${p[2]}">${i + 1}</button>`).join('')}</div><h3 id="fxPhaseName">${esc(ph[2])}${v === phaseNow() ? '<em>Now</em>' : ''}</h3><dl class="fx-big four"><div><dd id="fxKcal">${V.cal.toLocaleString('en-US')}</dd><dt>kcal</dt></div><div><dd>${V.protein}</dd><dt>g protein</dt></div><div><dd>${V.carbs}</dd><dt>g carbs</dt></div><div><dd>${V.fat}</dd><dt>g fat</dt></div></dl><ul class="fx-recs" id="fxPhaseMeals">${V.meals.map(m => `<li><span>${esc(mealName(m))}<i>${esc(m.time)}</i></span><b>${macro(m, /(\d+)\s*kcal/)} kcal</b></li>`).join('')}</ul><p class="fx-note">${esc(V.note.replace(/ Full recipes.*$/, ''))}</p>`;
  window.forgeTune.render();
  if (!$('#fxRules').innerHTML) { const li = k => DATA.RULES[k].map(t => [t, '']); $('#fxRules').innerHTML = `<div class="fx-cardhead"><h2>Food rules</h2></div><details class="fx-more"><summary>Do</summary>${list2(li('do'))}</details><details class="fx-more"><summary>Don’t</summary>${list2(li('dont'))}</details>`; }
  if (FM()) FM().scan();
}

/* ───────────── Progress hero, Plan, small screens ───────────── */
function renderProgHero() {
  const p = bodyLog('weight'), first = p[0], last = p[p.length - 1], d = p.length > 1 ? Math.round((last.y - first.y) * 10) / 10 : null, wk = iso(monday(new Date())), done = new Set(logs().filter(l => l.date >= wk).map(l => l.date)).size, all = new Set(logs().map(l => l.date)).size;
  hero('fxProgHero', { kind: 'rest', bar: 'Progress' + (last ? `, ${kg(last.y)} kg` : ''), title: d == null ? 'Day one' : (d < 0 ? '−' : d > 0 ? '+' : '') + kg(Math.abs(d)) + ' kg', sub: d == null ? 'Your line starts here' : 'since ' + shortDate(first.date), facts: [`${done} of 5 workouts this week`, all ? all + ' in total' : ''], btn: '<button class="fx-go" data-weigh>Log today’s weight</button><button class="fx-quiet" data-go="log">All logs</button>' });
  art('fxProgHero', ['idle'], worked());
}
const TRAIN_BY = { 0: 'Lift with 1–2 reps left. Drop the last set of small lifts when you are tired.', 1: 'Same lifts, push the reps. Half sets in week 7.', 2: 'Two weeks at maintenance. Train hard, sleep, let your body recover.', 3: 'Heavier and fewer sets: 4 × 4–6 on the big lifts. Half sets in week 14.', 4: 'Your best weeks to add a set where you recover well. Half sets in week 20.', 5: 'Eat above maintenance and add weight every session.', 6: 'Mixed reps, same sets. Fat down, muscle up.' };
const MILES = [[0, '107', 'Starting point'], [4, '104', 'Face leaner'], [8, '101', 'Shoulders separating, belly flatter'], [16, '97–98', 'Chest and arms visible'], [24, '93–94', 'Abs outline'], [32, '91–95', 'Goal: 14–16% body fat']];
/* drag through the plan and the body follows the expected weight */
const PATH = [[0, 107], [4, 104], [8, 101], [10, 101], [16, 97.5], [24, 93.5], [28, 94.2], [32, 92.5]];
const expect = w => { const i = Math.max(1, PATH.findIndex(p => p[0] >= w)), [a, b] = [PATH[i - 1], PATH[i]]; return a[1] + (b[1] - a[1]) * (w - a[0]) / (b[0] - a[0]); };
let roadRun = 0;
function road(w) {
  const s = $('#fxRoad'); if (!s) return; const kgs = expect(w), i = Math.max(0, PHASES.findIndex(x => w <= x[1])), m = MILES.find(q => q[0] >= Math.round(w)), now = program().week, st = $('#fxFuture');
  s.value = w; s.style.setProperty('--at', w / 32 * 100 + '%'); s.setAttribute('aria-valuetext', `Week ${Math.round(w)}, about ${kgs.toFixed(0)} kilos`);
  $('#fxRoadNow').innerHTML = `<div><b>${Math.round(w) ? 'Week ' + Math.round(w) : 'Start'}</b><span>${Math.round(w) === now ? 'You are here' : PHASES[i][2]}</span></div><div><b>${kgs.toFixed(1)}<small> kg</small></b><span>${m[0] > Math.round(w) ? `Week ${m[0]}: ${m[2][0].toLowerCase() + m[2].slice(1)}` : m[2]}</span></div>`;
  st.forgeFat = Math.max(0, Math.min(1, (kgs - 92.5) / 14.5)); if (st.forgeRedo) st.forgeRedo();
}
function roadPlay() {
  cancelAnimationFrame(roadRun); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return road(+$('#fxRoad').value >= 32 ? 0 : 32);
  const t0 = performance.now(), step = n => { const k = Math.min(1, (n - t0) / 6500), s = $('#fxRoad'); if (!s || !s.offsetParent) return; road(32 * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)); if (k < 1) roadRun = requestAnimationFrame(step); }; roadRun = requestAnimationFrame(step);
}
function renderPlanTab() {
  const p = program(), ph = PHASES[p.phase], N = window.forgeTune.target(p.phase), w = bodyLog('weight').pop();
  hero('fxPlanHero', { kind: 'upper', bar: '32-week plan', title: p.set ? 'Week ' + p.week : '32 weeks', sub: p.set ? ph[2] : 'From 107 kg to 91–94 kg', facts: p.set ? [32 - p.week + ' weeks to go', p.deload ? 'deload week' : ''] : ['7 phases'], btn: '' });
  /* the road ahead: expected weight week by week, with you on it */
  const X = k => 16 + k / 32 * 328, Y = v => 30 + (107 - v) / 16 * 120, path = PATH, pt = path.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join(''), me = w && p.set ? [X(p.week), Y(Math.max(91, Math.min(109, w.y)))] : null;
  let sv = $('#fxPlanHero .fx-trail'); if (!sv) { sv = document.createElement('div'); sv.className = 'fx-trail'; $('#fxPlanHero').prepend(sv); }
  sv.innerHTML = `<svg viewBox="0 0 360 180" role="img" aria-label="Expected weight, from 107 kg to about 92 kg over 32 weeks"><path d="${pt}L344 176L16 176Z" fill="#1dacd6" opacity=".14"/><path d="${pt}" class="ln" pathLength="1"/><text x="16" y="18">107 kg</text><text x="344" y="${Y(92.5) - 12}" text-anchor="end">92 kg</text>${me ? `<circle cx="${me[0]}" cy="${me[1]}" r="7"/><text class="me" x="${me[0]}" y="${me[1] - 14}" text-anchor="middle">You, ${kg(w.y)}</text>` : ''}</svg>`;
  $('#fxPlanGrid').innerHTML = `<section class="fx-card fx-span rd" data-kind="upper"><div class="fx-cardhead"><h2>Your body, week by week</h2></div><div class="rd-in"><div class="fx-stage" id="fxFuture" data-demo="idle" data-quiet data-pad="1"></div><div class="rd-side"><div id="fxRoadNow"></div><input type="range" id="fxRoad" min="0" max="32" step="any" aria-label="Week of the plan"><button class="fx-go" data-road="1">Play all 32 weeks</button><p class="fx-note">Drawn from the plan’s expected weights. Your own body will differ.</p></div></div></section><section class="fx-card fx-span"><div class="fx-cardhead"><h2>${p.set ? 'This phase' : 'Where are you?'}</h2>${p.set ? `<span>Weeks ${ph[0]}–${ph[1]}</span>` : ''}</div>
      <div class="fx-phases" aria-hidden="true">${PHASES.map((x, i) => `<i style="flex:${x[1] - x[0] + 1}" class="${p.set && i < p.phase ? 'past' : ''}"><u style="width:${p.set && i === p.phase ? (p.week - x[0] + 1) / (x[1] - x[0] + 1) * 100 : 0}%"></u></i>`).join('')}</div>
      ${p.set ? `<dl class="fx-big"><div><dd>${N.cal.toLocaleString('en-US')}</dd><dt>kcal a day</dt></div><div><dd>${N.protein} g</dd><dt>protein</dt></div><div><dd>${ph[1] - p.week}</dd><dt>weeks left</dt></div></dl><p class="fx-note">${TRAIN_BY[p.phase]}</p>` : ''}
      <div class="fx-pick"><label for="fxWk">I’m in week</label><select id="fxWk">${Array.from({ length: 32 }, (_, i) => `<option ${i + 1 === p.week ? 'selected' : ''}>${i + 1}</option>`).join('')}</select><button class="fx-go" data-setweek>Change</button></div><p class="fx-note">${p.auto ? 'Counted from your logs. Every week you train moves you on one, a missed week does not.' : 'You set this week yourself. Your logs move it on from here.'}</p>${p.auto ? '' : '<button class="fx-text" data-autoweek>Count from my logs instead</button>'}</section>
    <section class="fx-card fx-7"><div class="fx-cardhead"><h2>The seven phases</h2></div><ol class="fx-road">${PHASES.map((x, i) => { const n = API().NUTRITION['p' + (i + 1)]; return `<li class="${p.set && i < p.phase ? 'past' : p.set && i === p.phase ? 'now' : ''}"><details ${p.set && i === p.phase ? 'open' : ''}><summary><b>${x[2]}</b><span>Weeks ${x[0]}–${x[1]}</span></summary><p>${n.cal.toLocaleString('en-US')} kcal, ${n.protein} g protein. ${TRAIN_BY[i]}</p></details></li>`; }).join('')}</ol></section>
    <section class="fx-card fx-5"><div class="fx-cardhead"><h2>What to expect</h2>${w ? `<span>You: ${kg(w.y)} kg</span>` : ''}</div><ul class="fx-recs">${MILES.map(m => `<li><span>${m[0] ? 'Week ' + m[0] : 'Start'}<i>${m[2]}</i></span><b>${m[1]} kg</b></li>`).join('')}</ul></section>`;
  road(p.set ? p.week : 0); if (FM()) FM().scan();
}
const card = (cls, h, body, side) => `<section class="fx-card ${cls}"><div class="fx-cardhead"><h2>${h}</h2>${side ? `<span>${side}</span>` : ''}</div>${body}</section>`;
function renderSmall(v) {
  if (v === 'more') {
    const tile = (at, icon, t, s) => `<${at[0] === '<' ? 'a href="diet.html"' : `button ${at}`} class="fx-tile">${icon}<b>${t}</b><span>${s}</span></${at[0] === '<' ? 'a' : 'button'}>`, b = read('backed', null);
    $('#fxMenu').innerHTML = card('fx-span', 'Your plan', `<div class="fx-tiles">${tile('data-go="plan"', ICON.plan, '32-week plan', 'Phases and targets')}${tile('<', ICON.fuel, 'Recipes', 'Telangana diet chart')}${tile('data-go="waist"', ICON.waist, 'Waist', 'Goal 30 inches')}${tile('data-go="kegel"', ICON.calm, 'Pelvic floor', '3 short sets a day')}</div>`)
      + card('fx-span', 'Tools', `<div class="fx-tiles">${tile('data-coach', ICON.coach, 'Coach', 'Answers from your logs')}${tile('data-tool="tools"', ICON.train, 'Calculators', '1-rep max, plates')}${tile('data-notify', ICON.bell, 'Notifications', 'Workouts, review, weigh-in')}${tile('data-warmcalc', ICON.calm, 'Warm-up sets', 'From your working weight')}${tile('data-go="glossary"', ICON.book, 'Terms', 'Drop sets, RPE, deloads')}${tile('data-go="log"', ICON.more, 'Logs', 'Edit or add by hand')}</div>`)
      + card('fx-span', 'Comfort', `<h3 class="cf-h" id="cfText">Text size</h3><div class="fx-seg" role="group" aria-labelledby="cfText">${['Normal', 'Large', 'Largest'].map((t, i) => `<button data-text="${SND().SIZES[i]}" aria-pressed="${SND().size() === SND().SIZES[i]}">${t}</button>`).join('')}</div><button class="cf-row" role="switch" data-sound aria-checked="${SND().on()}"><span><b>Sounds and vibration</b><i>Set logged, rest over, new best</i></span><u aria-hidden="true"></u></button>`)
      + card('fx-span', 'Your data', `<div class="fx-tiles">${tile('data-go="sync"', ICON.cloud, 'Backup and sync', b ? 'Last backup ' + ago(iso(new Date(b))) : 'Not backed up yet')}${tile('data-go="whoop"', ICON.health, 'WHOOP', 'Recovery, strain, sleep')}${tile('data-safe', ICON.check, 'Is my data safe?', 'Phone and database, compared')}</div>`);
  }
  if (v === 'waist') {
    const pts = bodyLog('waist'), last = pts[pts.length - 1];
    $('#fxWaistGrid').innerHTML = card('fx-7', last ? kg(last.y) + ' inches' : 'Your waist', '<div class="fx-chart" id="fxWaistChart"></div><button class="fx-quiet wide" data-tool="body">Add a measurement</button>', 'Goal 30') + card('fx-5', 'What to expect', `<ul class="fx-recs">${[['Start', 35, 'About 28% body fat'], ['Week 4', 34, 'Water and early fat loss'], ['Week 8', 33, 'Belt moves a hole'], ['Week 16', 32, 'Clearly slimmer'], ['Week 24', 31, 'Near target'], ['Week 28', 30, 'Goal']].map(r => `<li><span>${r[0]}<i>${r[2]}</i></span><b>${r[1]} in</b></li>`).join('')}</ul><p class="fx-note">Measure at your navel in the morning, relaxed, before food.</p>`);
    lineChart($('#fxWaistChart'), pts, { title: 'Waist', unit: 'in', col: 'Waist', min: 2, goal: ['Goal 30 in', 30], color: '#f2f2f4', empty: 'Add your waist and the trend shows here.' });
  }
  if (v === 'kegel') $('#fxKegelGrid').innerHTML = card('fx-7', 'How to do it', list2([['Find it', 'imagine stopping urine mid-flow. That squeeze is the muscle'], ['Lift', 'squeeze and pull up. Never push down'], ['Hold', 'keep breathing, abs and glutes loose'], ['Let go', 'relax fully for as long as you held']])) + card('fx-5', 'Your 8 weeks', `<ul class="fx-recs">${[['Weeks 1–2', '10 reps, 5 s rest', '5 s'], ['Weeks 3–4', '10 reps, plus 5 quick squeezes', '8 s'], ['Weeks 5–6', '15 reps, plus 10 quick squeezes', '10 s'], ['Weeks 7–8', '15 reps, in 3 levels', '12 s']].map(r => `<li><span>${r[0]}<i>${r[1]}</i></span><b>${r[2]} hold</b></li>`).join('')}</ul>`, '3 sets a day') + card('fx-7', 'When', list2([['Morning', 'in bed, after waking'], ['Travel or desk', 'nobody can tell'], ['Night', 'last set lying down']])) + card('fx-5', 'After week 8', list2([['Levels', 'squeeze in 3 steps, 3 s each, release in 3 steps'], ['Quick squeezes', '1 a second, 20–30 reps'], ['Reverse', 'gently relax downwards to train the release'], ['With breath', 'squeeze as you breathe out, relax as you breathe in']]));
  if (v === 'glossary') $('#fxTermGrid').innerHTML = `<section class="fx-card fx-span">${API().GLOSSARY.map(g => `<details class="fx-more"><summary>${esc(g.term)}<i>${esc(g.hint)}</i></summary><p>${esc(g.def)}</p></details>`).join('')}</section>`;
  if (v === 'sync') renderSync();
}
let syncErr = '', syncBusy = false, signed = null;
async function renderSync() {
  const st = window.forgeStore, c = st.config(), on = !!(c.supabaseUrl && c.supabaseKey), b = read('backed', null); if (on) { const s = await st.signedIn(); signed = s && s.user; } else signed = null; if (view !== 'sync') return;
  const s = st.status(), g = $('#fxSyncGrid'), act = read('active', null), n = act ? act.ex.reduce((t, x) => t + x.sets.filter(q => q.done).length, 0) : 0, left = act ? n + (n === 1 ? ' set' : ' sets') + ' logged' : ''; if ($('input:focus', g) && !syncErr) return;
  const err = syncErr ? `<p class="fx-err" role="alert">${esc(syncErr)}</p>` : '';
  const cloud = signed ? `<p class="fx-lead">${s.state === 'error' ? esc(s.note) : s.state === 'syncing' ? 'Syncing now' : 'Everything is copied to your private database.'}</p>${left ? `<p class="fx-note">Workout in progress: ${left}. Tap Finish, then Save workout, to add it to your history.</p>` : ''}<p class="fx-note">Signed in as ${esc(signed.email)}</p><div class="fx-row"><button class="fx-go" data-sync="now">Sync now</button><button class="fx-quiet" data-sync="out">Sign out</button></div>`
    : on ? `<p class="fx-note">Database connected. Sign in so only you can read your data.</p><form class="fx-form" data-form="signin">${field('Email', '<input name="email" type="email" autocomplete="username" required>')}${field('Password', '<input name="pw" type="password" autocomplete="current-password" minlength="8" required>')}${err}<div class="fx-row"><button class="fx-go" ${syncBusy ? 'disabled' : ''}>Sign in</button><button type="submit" class="fx-quiet" value="new" ${syncBusy ? 'disabled' : ''}>Create account</button></div></form><button class="fx-text" data-sync="off">Use a different database</button>`
      : `<p class="fx-note">Your logs live only on this phone until you connect your own free Supabase database. Then they are safe if the phone is lost, and show up on every device.</p><ol class="fx-num"><li>Make a free project at supabase.com</li><li>Open SQL Editor there, paste the setup script, press Run<button class="fx-quiet" data-sync="sql">Copy setup script</button></li><li>Paste the project address and public key here</li></ol><form class="fx-form" data-form="connect">${field('Project address', `<input name="url" type="url" inputmode="url" autocapitalize="none" placeholder="https://abcd.supabase.co" value="${esc(c.supabaseUrl || '')}" required>`)}${field('Public key', '<input name="key" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="publishable or anon key" required>')}${err}<button class="fx-go wide">Connect</button></form>`;
  g.innerHTML = card('fx-7', 'Private database', cloud, signed ? ({ synced: 'Synced', left: 'Workout open', syncing: 'Syncing', error: 'Needs attention' })[left && s.state === 'synced' ? 'left' : s.state] || '' : on ? 'Signed out' : 'Not connected') + card('fx-5', 'Backup file', `<p class="fx-note">One file with every log, report and prescription. Anyone who has the file can read it, so keep it somewhere private.</p><div class="fx-row"><button class="fx-go" data-sync="backup">Save a backup</button><button class="fx-quiet" data-sync="restore">Restore</button></div><input type="file" id="fxRestore" accept="application/json,.json" hidden>`, b ? 'Last ' + ago(iso(new Date(b))) : 'Never saved') + '<button class="fx-text" data-go="whoop">WHOOP</button>';
}
const field = (l, i, h) => `<label class="fx-field"><span>${l}</span>${i}${h ? `<i>${h}</i>` : ''}</label>`;
async function syncAct(k) {
  const st = window.forgeStore;
  if (k === 'now') st.sync(); if (k === 'out') { await st.signOut(); renderSync(); } if (k === 'off') { st.disconnect(); renderSync(); } if (k === 'backup') { toast('Preparing your backup'); await st.backup(); renderSync(); } if (k === 'restore') $('#fxRestore').click();
  if (k === 'sql') { try { const t = await (await fetch('schema.sql')).text(); await navigator.clipboard.writeText(t); toast('Copied. Paste it in SQL Editor.'); } catch { window.open('schema.sql', '_blank'); } }
}
async function syncForm(f, btn) {
  const st = window.forgeStore, d = new FormData(f); syncErr = '';
  if (f.dataset.form === 'connect') { syncErr = st.connect(String(d.get('url')), String(d.get('key'))); }
  else { const fresh = btn && btn.value === 'new'; const r = await st.signIn(String(d.get('email')), String(d.get('pw')), fresh); if (r === 'mail') toast('Check your email, tap the link, then sign in here.'); else syncErr = r; }
  document.activeElement && document.activeElement.blur(); await renderSync(); syncErr = '';
}
function render() {
  if (view === 'today') { renderHero(); renderNext(); renderWeek(); renderPlan(); renderFuel(); renderWeight(); renderRecovery(); renderPhase(); if (window.forgeWhoop) window.forgeWhoop.today(); window.forgeWeek.render(); }
  if (view === 'fuel') renderFuelTab();
  if (view === 'plan') renderPlanTab();
  if (view === 'health' && window.forgeHealth) window.forgeHealth.render();
  if (view === 'whoop' && window.forgeWhoop) window.forgeWhoop.open();
  if (['more', 'waist', 'kegel', 'glossary', 'sync'].includes(view)) renderSmall(view);
  if (view === 'progress') { renderProgHero(); renderProgress(); renderSum(); window.forgeWeek.render(); if (window.forgeWhoop) window.forgeWhoop.history(); }
  if (view === 'train') renderTrain();
  renderResume();
}

/* ───────────── workout mode ───────────── */
let A = null, tickId = null, wake = null, ac = null, sheet = null, beeped = false;
const P = () => $('#fxPlayer');
const save = () => write('active', A);
/* each set goes to the private database as it is logged, not only when the workout is saved */
const send = () => window.dispatchEvent(new Event('forge:dirty'));
const curEx = () => exAt(A, A.idx);
const setsDone = () => A.ex.reduce((s, e) => s + e.sets.filter(x => x.done).length, 0);
const setsAll = () => A.ex.reduce((s, e) => s + e.sets.length, 0);

const blank = e => {
  const p = plan(e), prev = p.last ? p.last.sets : [];
  return { name: e.name, why: p.why, up: !!p.up, range: p.range, sets: Array.from({ length: p.sets }, (_, i) => ({ w: p.w, ...(i ? {} : { plan: p.w }), r: p.r ? p.r : p.up || !prev.length ? e.lo : (prev[i] || prev[prev.length - 1]).r, done: false })) };
};
/* the program can change while a workout is open: line it up again and keep every set already logged */
function align(a) {
  if (a.cut) { const ok = a.ex.filter(x => EX[key(x.name)]); if (ok.length && ok.length < a.ex.length) { a.ex = ok; a.idx = Math.min(a.idx, ok.length - 1); } if (ok.length) return a; a.cut = 0; }
  const ex = PROGRAM[a.id].ex, same = (x, e) => e && key(x.name) === key(e.name); if (a.ex.length === ex.length && a.ex.every((x, i) => same(x, ex[i]))) return a;
  const cur = a.ex[a.idx]; a.gone = (a.gone || []).concat(a.ex.filter(x => !ex.some(e => same(x, e)) && x.sets.some(s => s.done)));
  a.ex = ex.map(e => a.ex.find(x => same(x, e)) || blank(e)); a.idx = Math.max(0, cur ? ex.findIndex(e => same(cur, e)) : 0); return a;
}
function start(id, name) {
  const running = read('active', null);
  if (running && running.id !== id) { toast(`Finish ${META[running.id].name} first`); openPlayer(running); return; }
  const at = L => Math.max(0, name ? L.findIndex(x => key(x.name) === key(name)) : 0);
  if (running) { align(running); if (name) running.idx = at(running.ex); openPlayer(running); return; }
  const S = sess(id), ex = S.L.map(({ e, n }) => { const b = blank(e); return { ...b, sets: b.sets.slice(0, n) }; }), same = ex.length === PROGRAM[id].ex.length && ex.every((x, i) => x.name === PROGRAM[id].ex[i].name);
  const a = { id, date: today(), start: Date.now(), idx: at(ex), rest: null, ex, ...(same ? {} : { cut: 1 }), ...(S.home ? { home: 1 } : {}) };
  pairs(a); write('active', a); const go = () => { if (!A) openPlayer(a); };
  if (FM()) FM().start(go); else go();
}
function openPlayer(a) {
  A = align(a); sheet = null; save(); P().hidden = false; document.body.classList.add('in-workout'); $$('main, .fx-nav').forEach(e => { e.inert = true; });
  drawPlayer(); P().scrollTop = 0; renderResume(); clearInterval(tickId); tickId = setInterval(tick, 250);
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {});
  $('#fxPlayer').focus({ preventScroll: true });
}
function closePlayer() {
  paceStop(true); if (VO()) VO().stop();
  P().hidden = true; document.body.classList.remove('in-workout'); $$('main, .fx-nav').forEach(e => { e.inert = false; });
  clearInterval(tickId); if (wake) { wake.release().catch(() => {}); wake = null; } A = null; render();
}
function nextSet() { const s = A.ex[A.idx].sets, i = s.findIndex(x => !x.done); return i < 0 ? s.length - 1 : i; }

/* ───────── voice and pace: count one set out loud, with the athlete moving in time ───────── */
const VO = () => window.forgeVoice, say = (t, add) => VO() && VO().say(t, add);
const spoken = n => n.replace(/\s*\(.*?\)/g, '').replace(/\bDB\b/g, 'dumbbell').replace(/\bEZ\b/g, 'E Z').replace(/\bRDL\b/g, 'Romanian deadlift');
const setLine = (e, s) => `${s.w ? kg(s.w) + (e.db ? ' kilos each hand, ' : ' kilos, ') : ''}${s.r} ${e.meters ? 'metres' : s.r === 1 ? 'rep' : 'reps'}`;
const TOPFIRST = n => /press|squat|fly|\bdips?\b|overhead|romanian|rdl|lunge|dead bug|leg raise|hyperext/i.test(n) && !/shoulder press|pallof|reverse (fly|pec)/i.test(n);
let pace = null, saidFor = 0, react = null;
function paceStop(quiet) { if (!pace) return; clearInterval(pace.id); const st = $('.px-stage'); if (st) st.forgePace = null; pace = null; P().classList.remove('pacing'); if (!quiet) { if (VO()) VO().stop(); paceShow(''); } }
function paceShow(t) { P().classList.toggle('pacing', !!pace); const p = $('.px-breath'), b = $('[data-px="pace"]'); if (p && p.textContent !== t) p.textContent = t; if (b) { b.textContent = pace ? 'Stop' : curEx() && curEx().meters ? 'Time this set' : 'Pace me'; b.setAttribute('aria-pressed', !!pace); } }
function paceStart() {
  if (pace) return paceStop(); readInputs(); const e = curEx(), s = A.ex[A.idx].sets[nextSet()]; if (s.done || !s.r) return;
  const B = FM().beats(e.tempo), T = B[0] + B[1] + B[2] + B[3], down = TOPFIRST(e.name), off = down ? 0 : B[0] + B[1], end = down ? B[0] + B[1] + B[2] : B[2], h = HOW(e.name), lead = 3, t0 = performance.now(), clk = () => (performance.now() - t0) / 1000 - lead;
  pace = { n: 0, ph: -1, cd: 0 }; const st = $('.px-stage'); st.forgePace = () => Math.max(0, clk()) + off; paceShow('3'); P().scrollTop = 0;
  const step = () => {
    if (!pace || !$('#pxW')) return paceStop(true); const c = clk(), out = [];
    if (c < 0) { const k = Math.ceil(-c); if (k !== pace.cd) { pace.cd = k; paceShow(String(k)); say(String(k)); } return; }
    const n = c < end ? 0 : Math.floor((c - end) / T) + 1, ph = FM().phaseAt(B, c + off).n;
    if (n > pace.n) { pace.n = n; out.push(String(n)); if (n >= s.r) { say(`${n}. Set done. Log it.`); paceStop(true); paceShow('Set done. Log it.'); return; } if (n === s.r - 1) out.push('Last one'); }
    if (ph !== pace.ph) { pace.ph = ph; if (ph === 0) out.push('Ease'); if (ph === 2) out.push('Drive'); }
    paceShow(`Rep ${n + 1} of ${s.r}`); if (out.length) say(out.join('. '));
  }; pace.id = setInterval(step, 60); step();
}
/* ───────── warm-up sets, built from the working weight ───────── */
function warmups(kind, w, bar, step, warm) {
  const at = (p, r, to) => ({ w: Math.round(w * p / to) * to, r }), L = kind === 'bar' ? warm ? [at(.7, 4, 2.5)] : [{ w: bar, r: 10 }, at(.5, 5, 2.5), at(.7, 3, 2.5), at(.85, 1, 2.5)] : warm ? [at(.7, 5, step)] : [at(.5, 8, step), at(.75, 4, step)];
  const out = []; L.forEach(x => { const last = out[out.length - 1]; if (x.w >= (kind === 'bar' ? bar : step) - 1e-6 && x.w <= w * .92 && (!last || x.w > last.w + 1e-6)) out.push(x); }); return out;
}
const warmRow = (kind, bar, x) => `<b>${kg(x.w)} kg × ${x.r}</b><span>${kind === 'bar' ? x.w === bar ? 'Empty bar' : plates(x.w, bar).out.map(kg).join(' + ') + ' per side' : kind === 'db' ? 'each hand' : ''}</span>`;
function warmHTML(e, x, s) {
  if (e.body || e.meters || !s.w || x.sets.some(q => q.done)) return ''; const main = e.groups[0], warm = A.ex.some((q, i) => i !== A.idx && q.sets.some(z => z.done) && (exAt(A, i).groups || []).includes(main)), kind = e.bar ? 'bar' : e.db ? 'db' : 'mc', L = warmups(kind, s.w, e.barKg, e.step || 2.5, warm); if (!L.length) return '';
  const did = x.warm || []; return `<summary>Warm-up sets</summary><p>${warm ? 'This muscle is already warm, so one lighter set is enough.' : 'Easy sets. Rest about a minute between them.'} They are not logged.</p><ol>${L.map((q, i) => `<li><button data-warm="${i}" aria-pressed="${did.includes(i)}">${warmRow(kind, e.barKg, q)}</button></li>`).join('')}</ol>`;
}
function drawWarm() { const el = $('.px-warm'); if (!el) return; const x = A.ex[A.idx], h = warmHTML(curEx(), x, x.sets[nextSet()]); el.hidden = !h; el.innerHTML = h; }
let wk = { kind: 'bar', w: 60, bar: 20 };
function openWarm() {
  openSheet(`<div class="fx-seg" role="group" aria-label="Equipment">${[['bar', 'Barbell'], ['db', 'Dumbbells'], ['mc', 'Machine']].map(([k, t]) => `<button data-wkind="${k}" aria-pressed="${k === wk.kind}">${t}</button>`).join('')}</div><div class="fx-form" style="margin-top:16px">${field('Working weight, kg', `<input id="wuW" type="text" inputmode="decimal" value="${kg(wk.w)}">`)}<div id="wuBarBox">${field('Bar, kg', `<input id="wuBar" type="text" inputmode="decimal" value="${kg(wk.bar)}">`)}</div></div><div class="px-warm" id="wuOut" aria-live="polite"></div>`, { title: 'Warm-up sets', kind: 'upper' }); warmOut();
}
function warmOut() {
  const o = $('#wuOut'); if (!o) return; const v = s => parseFloat($(s).value.replace(',', '.')); wk.w = v('#wuW'); wk.bar = v('#wuBar'); $('#wuBarBox').hidden = wk.kind !== 'bar';
  const good = wk.w > 0 && wk.w <= 1000 && (wk.kind !== 'bar' || wk.bar > 0), L = good ? warmups(wk.kind, wk.w, wk.bar, wk.kind === 'mc' ? 5 : 2.5) : []; if (!good) { wk = { ...wk, w: wk.w > 0 ? wk.w : 60, bar: wk.bar > 0 ? wk.bar : 20 }; }
  o.innerHTML = !good ? '<p>Enter your working weight.</p>' : L.length ? `<p>Easy sets, about a minute apart.</p><ol>${L.map(x => `<li><div>${warmRow(wk.kind, wk.bar, x)}</div></li>`).join('')}</ol>` : '<p>This is light enough to start with.</p>';
}

/* ───────── the workout screen: everything for one set fits without scrolling, the extras sit under it ───────── */
let peek = false; /* changing the next set while the rest clock runs */
const short = n => n.replace(/\s*\(.*?\)/g, '');
const amount = (e, s) => (s.w ? kg(s.w) + ' kg × ' : '') + s.r + (e.meters ? ' m' : s.w ? '' : s.r === 1 ? ' rep' : ' reps');
function whyLine(e, x) {
  const h = x.up && history(e.name).find(q => q.date !== today()); if (!h) return esc(x.why);
  const top = Math.max(...h.sets.map(q => q.w)), up = x.sets[0].plan - top; if (!(up > 0)) return '<b>Go up.</b> ' + esc(x.why);
  return `<b>Go up ${kg(up)} kg.</b> Last time ${kg(top)} kg × ${h.sets.filter(q => q.w === top).map(q => q.r).join(', ')}`;
}
/* every logged set can be undone, newest first. An entry whose set is gone or already reopened is skipped */
function lastSet() {
  const L = A.undo = Array.isArray(A.undo) ? A.undo : [];
  while (L.length) { const u = L[L.length - 1], i = u && Array.isArray(u.was) ? A.ex.findIndex(x => (x.as || x.name) === u.n) : -1, s = i >= 0 && A.ex[i].sets[u.s]; if (s && s.done) return { ...u, i, x: A.ex[i], set: s }; L.pop(); } return null;
}
function undoSet() {
  const u = lastSet(); if (!u) return; A.undo.pop(); u.x.sets.forEach((q, i) => { if (!q.done && u.was[i]) [q.w, q.r] = u.was[i]; });
  u.set.done = u.set.pr = false; delete u.set.left; delete u.set.keep; delete u.set.fix; A.idx = u.i; A.rest = null; if (VO()) VO().stop(); save(); send(); drawPlayer(); P().scrollTop = 0; P().focus({ preventScroll: true }); toast('Undone. Fix it and tap Done again.');
}
/* reps left: 0 = one step lighter, 1 to 3 = the same, 4 or more = one step heavier. One step at most, and never heavier on a day meant to be easier */
function nextFor(e, s) {
  const d = decision(), hold = program().deload ? 'deload week' : d && d.v !== 'push' ? { normal: 'Normal day', easy: 'Easy day', rest: 'Rest day' }[d.v] : '', low = e.bar ? e.barKg : e.step, n = { w: s.w, r: null, text: '' };
  if (s.left == null || s.keep) return n; if (s.left > 0 && s.left < 4) return { ...n, text: 'Same again. That is the right effort.' };
  if (s.left === 0) return s.w - e.step >= low - 1e-6 && s.w ? { ...n, w: Math.round((s.w - e.step) * 100) / 100, text: `${kg(e.step)} kg less, because you had 0 left` } : { ...n, r: -1, text: 'One rep fewer, because you had 0 left' };
  if (hold) return { ...n, text: `Same weight, because it is ${/^E/.test(hold) ? 'an' : 'a'} ${hold}` };
  return s.w ? { ...n, w: Math.round((s.w + e.step) * 100) / 100, text: `${kg(e.step)} kg more, because you had 4 or more left` } : { ...n, r: 1, text: 'One rep more, because you had 4 or more left' };
}
function setLeft(v, keep) {
  const u = lastSet(); if (!u || u.i !== A.idx) return; const e = curEx(), s = u.set; delete s.fix; if (keep) s.keep = true; else { s.left = s.left === v && !s.keep ? null : v; s.keep = false; }
  const n = nextFor(e, s); u.x.sets.forEach((q, i) => { if (q.done) return; q.w = n.w; if (u.was[i]) q.r = n.r ? Math.max(1, s.r + n.r) : u.was[i][1]; });
  save(); send(); const q = u.x.sets[nextSet()]; $('#pxW').value = q.w == null ? '' : kg(q.w); $('#pxR').value = q.r; drawLoad(); drawRest(); const b = $(`[data-left="${s.left}"]`) || $('[data-left]'); if (b) b.focus({ preventScroll: true });
}
/* a set that was far too hard or far too easy: offer a real change of weight, not just one step. It is his tap, and Keep takes it back */
function offer(e, u, q) { const d = decision(), x = e.body || e.meters || !u || u.i !== A.idx || u.set.keep || q.done ? null : RU().fix({ w: u.set.w, r: u.set.r, left: u.set.left }, { lo: e.lo, hi: e.hi, step: e.step, low: e.bar ? e.barKg : e.step }, program().deload || d && d.v !== 'push'); return x && Math.abs(x.w - q.w) > 1e-6 && (x.k === 'hard') === (x.w < q.w) ? x : null; }
function useFix() {
  const e = curEx(), u = lastSet(), x = offer(e, u, u && u.x.sets[nextSet()]); if (!x) return; u.x.sets.forEach(q => { if (!q.done) { q.w = x.w; q.r = x.r; } }); u.set.fix = x.w; save(); send(); $('#pxW').value = kg(x.w); $('#pxR').value = x.r; drawLoad(); drawRest(); const b = $('.px-next [data-px="keep"]'); if (b) b.focus({ preventScroll: true });
}
/* ───────── supersets: two lifts back to back, then one rest ───────── */
const mate = x => { const n = x && x.with, i = n ? A.ex.findIndex(q => q !== x && q.name === n && q.with === x.name) : -1; return i; };
function mateFor(i) { const x = A.ex[i], open = q => q.sets.some(s => !s.done); if (!x || !open(x)) return null; for (let j = i + 1; j < Math.min(A.ex.length, i + 4); j++) { if (A.ex[j].with || !open(A.ex[j])) continue; const p = RU().pair(exAt(A, i), exAt(A, j)); if (p.ok) return { j, ...p }; } return null; }
function pairUp() {
  readInputs(); const x = A.ex[A.idx], m = mate(x), P0 = read('program', null) || {}, all = P0.pairs && typeof P0.pairs === 'object' ? P0.pairs : {}, mine = (Array.isArray(all[A.id]) ? all[A.id] : []).filter(q => Array.isArray(q) && !q.includes(x.name)); let t;
  if (m >= 0) { delete A.ex[m].with; delete x.with; t = 'Back to one lift at a time'; } else { const f = mateFor(A.idx); if (!f) return; const y = A.ex[f.j]; x.with = y.name; y.with = x.name; mine.push([x.name, y.name]); t = `Superset on`; }
  write('program', { ...P0, pairs: { ...all, [A.id]: mine } }); save(); send(); drawPlayer(); toast(t);
}
/* the pairs he chose last time for this session */
function pairs(a) { const p = read('program', null), L = p && p.pairs && p.pairs[a.id]; (Array.isArray(L) ? L : []).forEach(q => { const [x, y] = [0, 1].map(k => a.ex.findIndex(z => z.name === q[k])); if (x >= 0 && y >= 0 && x !== y && !a.ex[x].with && !a.ex[y].with && RU().pair(exAt(a, x), exAt(a, y)).ok) { a.ex[x].with = a.ex[y].name; a.ex[y].with = a.ex[x].name; } }); }
/* ───────── a timed set: loaded walks are measured by the clock ───────── */
function timeStart() {
  if (pace) { const t = pace.t || 0; paceStop(); if (t > 0) { const s = A.ex[A.idx].sets[nextSet()]; s.secs = t; save(); paceShow(`${t} s. Tap Done`); say(`${t} seconds`); } return; }
  readInputs(); const s = A.ex[A.idx].sets[nextSet()]; if (s.done) return; delete s.secs; const t0 = Date.now() + 3000; pace = { n: 0, t: 0, timed: 1 }; P().scrollTop = 0;
  const step = () => { if (!pace || !$('#pxW')) return paceStop(true); const c = Math.floor((Date.now() - t0) / 1000), t = c < 0 ? String(-c) : clock(c); pace.t = Math.max(0, c); if (pace.was !== t) { if (c < 0) say(t); else if (c && c % 10 === 0) say(String(c)); pace.was = t; paceShow(t); } if (c >= 600) timeStart(); }; pace.id = setInterval(step, 100); step();
}
function undoRow() { const u = lastSet(); if (!u) return ''; const e = exAt(A, u.i); return `<span>${u.i === A.idx ? 'Set' : esc(short(e.name)) + ' set'} ${u.s + 1} saved, ${amount(e, u.set)}</span><button data-px="undo" aria-label="Undo the last set">Undo</button>`; }
function drawRest() {
  const o = $('.px-rest'); if (!o) return; const e = curEx(), x = A.ex[A.idx], si = nextSet(), q = x.sets[si], u = lastSet(), ask = u && u.i === A.idx && !q.done && !e.meters, n = ask ? nextFor(e, u.set) : null, F = ask ? offer(e, u, q) : null, fixed = ask && u.set.fix != null && !u.set.keep && q.w === u.set.fix, moved = n && (n.w !== u.set.w || n.r) || fixed;
  o.innerHTML = `${ask ? `<div class="px-left" role="group" aria-labelledby="pxAsk"><h2 id="pxAsk">How many more could you do?<span>Optional</span></h2><div>${[0, 1, 2, 3, 4].map(v => `<button data-left="${v}" aria-pressed="${u.set.left === v}" aria-label="${v === 4 ? '4 or more' : v} reps left">${v === 4 ? '4+' : v}</button>`).join('')}</div></div>` : ''}<div class="px-next ${moved || F ? 'moved' : ''}" aria-live="polite"><p><b>Next: ${q.w == null && !e.body && !e.meters ? 'set your weight' : amount(e, q)}</b>${F ? `You did ${u.set.r}, the aim is ${e.lo}–${e.hi}` : fixed ? `Changed from ${kg(u.set.w)} kg` : n && n.text || `${u && u.i !== A.idx ? esc(short(e.name)) + ', set' : 'Set'} ${si + 1} of ${x.sets.length}`}</p>${F ? `<button class="on" data-px="fix">Use ${kg(F.w)} kg</button>` : moved ? `<button data-px="keep">Keep ${u.set.w ? kg(u.set.w) : u.set.r + ' reps'}</button>` : '<button data-px="edit" aria-label="Change the next set">Edit</button>'}</div>`;
}
function drawPlayer() {
  paceStop(true); peek = false;
  const e = curEx(), x = A.ex[A.idx], n = A.ex.length, si = nextSet(), s = x.sets[si], all = x.sets.every(q => q.done);
  P().dataset.kind = PROGRAM[A.id].kind;
  if (sheet) { P().classList.remove('on-rest', 'at-rest'); P().innerHTML = sheet === 'list' ? listSheet() : finishSheet(); return; }
  const vid = API().EXERCISE_VIDEOS[e.name], undo = undoRow(), two = mate(x), can = two < 0 && !all ? mateFor(A.idx) : null;
  P().innerHTML = `
  <header class="px-top"><button class="px-ic" data-px="min" aria-label="Minimise workout">${ICON.close}</button><button class="px-clock" data-px="list" aria-label="All exercises"><b id="pxClock">${clock((Date.now() - A.start) / 1000)}</b><span>${A.idx + 1} of ${n}</span></button><button class="px-fin" data-px="finish">Finish</button></header>
  <div class="px-segs" aria-hidden="true">${A.ex.map((q, i) => `<i class="${i === A.idx ? 'now' : ''}"><u style="width:${q.sets.filter(z => z.done).length / q.sets.length * 100}%"></u></i>`).join('')}</div>
  <div class="px-main" data-steps>
    <div class="px-fold">
      <div class="fx-stage px-stage" data-story="set" data-demo="${esc(e.name)}"><div class="px-time"><b id="pxRest" role="timer"></b><span>${A.rest && A.rest.hop ? 'to change over' : 'rest'}</span></div><p class="px-breath" aria-hidden="true"></p>${!all && window.forgeCam && window.forgeCam.can(e.name) ? '<button class="px-count" data-px="count">${ICON.cam}Count my reps</button>' : ''}</div>
      <div class="px-bar" aria-hidden="true"><i></i></div>
      <div class="px-undo" ${undo ? '' : 'hidden'}>${undo}</div>
      <div class="px-rest"></div>
      <div class="px-set">
        <div class="px-name"><h1>${esc(short(e.name))}</h1><span>${all ? 'All done' : `${mate(x) >= 0 ? 'Superset, set' : 'Set'} ${si + 1} of ${x.sets.length}`}</span></div>
        <p class="px-why">${whyLine(e, x)}</p>
        <div class="px-ctl">
          <div class="px-load" role="group" aria-label="Weight"><input id="pxW" type="text" inputmode="decimal" value="${s.w == null ? '' : kg(s.w)}" placeholder="${e.body ? '0' : '–'}" aria-label="Weight in kg"><small>${e.body ? 'kg added' : e.db ? 'kg each' : 'kg'}<span class="px-plates">${esc(plateText(e, s))}</span></small><p><button data-dw="-1" aria-label="Lower weight by ${kg(e.step)} kg">${ICON.minus}</button><button data-dw="1" aria-label="Raise weight by ${kg(e.step)} kg">${ICON.plus}</button></p></div>
          <div role="group" aria-label="${e.meters ? 'Metres' : 'Reps'}"><input id="pxR" type="text" inputmode="numeric" value="${s.r}" aria-label="${e.meters ? 'Metres' : 'Reps'}"><small>${e.meters ? 'metres' : 'reps'}, aim ${esc(x.range.replace(/ m$/, ''))}</small><p><button data-dr="-1" aria-label="Fewer">${ICON.minus}</button><button data-dr="1" aria-label="More">${ICON.plus}</button></p></div>
        </div>
        <ol class="px-sets">${x.sets.map((q, i) => `<li class="${q.done ? 'done' : ''} ${i === si && !all ? 'now' : ''}"><button data-set="${i}" ${q.done ? '' : 'disabled'} aria-label="Set ${i + 1}${q.done ? `, ${kg(q.w)} kg for ${q.r}, tap to redo` : ''}">${q.done ? (q.w ? kg(q.w) + '<i>×</i>' : '') + q.r + (e.meters ? ' m' : '') : 'Set ' + (i + 1)}${q.pr ? '<em>Best</em>' : ''}</button></li>`).join('')}</ol>
      </div>
      <div class="px-extra"><button data-px="swap">Swap</button><button data-px="pain">Something hurts</button><button data-px="how">How to</button><button data-px="more">More</button></div>
    </div>
    <section class="px-more" id="pxMore" aria-label="More for this lift">
      <h2>${esc(e.name)}</h2>
      <div class="px-tools"><button data-px="sound" aria-pressed="${window.forgeSound.on()}">Sounds</button><button data-px="prev" ${A.idx ? '' : 'disabled'}>Previous lift</button><button data-px="next" ${A.idx < n - 1 ? '' : 'disabled'}>Next lift</button><button data-px="add">Add set</button>${x.sets.length > 1 && !x.sets[x.sets.length - 1].done ? '<button data-px="drop">Remove set</button>' : ''}${all || !FM() ? '' : `<button class="px-pace" data-px="pace" aria-pressed="false">${e.meters ? 'Time this set' : 'Pace me'}</button>`}${VO() && VO().ok() ? `<button data-px="voice" aria-pressed="${VO().on()}">Spoken cues</button>` : ''}${HOW(e.name) ? '<button data-px="form">Check form</button>' : ''}${vid ? '<button data-px="video">Video</button>' : ''}</div>
      ${two >= 0 ? `<div class="px-ss"><p><b>Superset with ${esc(short(exAt(A, two).name))}</b>One set of each, then rest.</p><button data-px="pair">Split them</button></div>` : can ? `<div class="px-ss"><p><b>Superset with ${esc(short(exAt(A, can.j).name))}?</b>Different muscles. ${can.go} s to change over, then ${can.rest} s rest.${can.saves ? ` Saves about ${can.saves} min.` : ''}</p><button data-px="pair">Pair them</button></div>` : ''}
      <details class="px-warm" hidden></details>
      <details class="px-how"><summary>How to do it</summary>${howList(e)}</details>
      <div class="px-musc"><div class="fx-bodies" id="pxBody"></div><p>${esc(e.muscles.replace(/RIR [\d-]+ · /, '').split(' — ')[0])}</p></div>
    </section>
  </div>
  <footer class="px-foot" id="pxFoot"></footer>`;
  $('.px-stage').forgeLoad = loadFor(e, s.w); $('.px-stage').forgeSweat = sweatNow(); $('.px-stage').forgeReps = s.r; $('.px-stage').forgeReact = react; react = null; const lit = {}; e.groups.forEach((g, i) => { lit[g] = i ? .35 : 1; }); paint($('#pxBody'), lit); drawPast(); drawWarm(); drawRest();
  foot(); if (FM()) FM().player();
}
/* update the plate text and the button in place, so a tap that closes the keyboard still lands */
function drawLoad() { const e = curEx(), s = A.ex[A.idx].sets[nextSet()]; $('.px-plates').textContent = plateText(e, s); { const st = $('.px-stage'); st.forgeLoad = loadFor(e, s.w); st.forgeReps = s.r; drawPast(); if (st.forgeRedo) st.forgeRedo(); } $('.px-load').classList.remove('need'); drawGo(); }
function drawPast() { const e = curEx(), x = A.ex[A.idx], i = nextSet(), st = $('.px-stage'); if (st && window.forgePast) window.forgePast.ghost(st, x.as || x.name, i, x.sets[i], e.meters); }
function drawGo() { const b = $('[data-px="log"]'); if (!b) return; const e = curEx(), si = nextSet(), s = A.ex[A.idx].sets[si], t = s.w == null && !e.body && !e.meters || !s.r ? `Done, set ${si + 1}` : 'Done, ' + amount(e, s); if (b.textContent !== t) b.textContent = t; }
function plateText(e, s) {
  if (!e.bar) return e.db ? '' : e.equip.split(' · ').slice(0, 2).join(', ');
  if (!s.w) return `the bar is ${e.barKg}`;
  const pl = plates(s.w, e.barKg);
  if (s.w < e.barKg) return `lighter than the ${e.barKg} kg bar`;
  return (pl.out.length ? pl.out.map(kg).join(' + ') + ' a side' : 'empty bar') + (pl.off ? `, ${kg(pl.off)} kg short` : '');
}
function foot() {
  const f = $('#pxFoot'); if (!f) return;
  const e = curEx(), x = A.ex[A.idx], si = nextSet(), all = x.sets.every(q => q.done), left = A.rest ? (A.rest.end - Date.now()) / 1000 : 0;
  const st = $('.px-stage'); if (st && !pace && (A.rest || !/^Set done|Tap Done$/.test($('.px-breath').textContent))) {
    const on = A.rest && left > 0, soon = on && left <= 8; st.forgeRest = on ? { left } : null; st.classList.toggle('resting', !!on); st.classList.toggle('soon', !!soon); P().classList.toggle('at-rest', !!on); if (soon && saidFor !== A.rest.end && left > 1) { saidFor = A.rest.end; const h = HOW(e.name); say(`Next, ${si ? 'set ' + (si + 1) : spoken(e.name)}. ${setLine(e, x.sets[si])}.${h && !si ? ' Avoid: ' + h.avoid : ''}`); } st.style.setProperty('--left', on ? Math.min(1, left / A.rest.total).toFixed(4) : 0);
    const s = x.sets[si], t = !on ? '' : soon ? `Next: ${s.w ? kg(s.w) + ' kg × ' : ''}${s.r}${e.meters ? ' m' : ''}` : matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Breathe slowly' : FM() && FM().inhale() ? 'Breathe in' : 'Breathe out', p = $('.px-breath', st); if (p.textContent !== t) p.textContent = t; if (st.forgeRedo && st.dataset.was !== String(on && !soon)) { st.dataset.was = on && !soon; st.forgeRedo(); }
  }
  /* the rest view and the set view share one place on the screen */
  const rest = !!A.rest && !peek; if (P().classList.contains('on-rest') !== rest) { P().classList.toggle('on-rest', rest); if (st && st.forgeRedo) st.forgeRedo(); if (rest) drawRest(); }
  if (A.rest) {
    if (!f.classList.contains('rest')) { f.className = 'px-foot rest'; f.innerHTML = '<button data-px="plus30">+30 s</button><button data-px="skip" class="solid"></button>'; }
    const T = left > 0 ? clock(Math.ceil(left)) : 'Go', b = $('.solid', f), t = left <= 0 ? 'Ready' : peek ? `Skip rest, ${T}` : 'Skip rest'; $('#pxRest').textContent = T; if (b.textContent !== t) b.textContent = t; $('.px-bar i').style.transform = `scaleX(${Math.max(0, Math.min(1, left / A.rest.total))})`; return;
  }
  f.className = 'px-foot';
  f.innerHTML = setsDone() === setsAll() ? `<button class="fx-go wide" data-px="finish">Finish workout</button>`
    : all ? `<button class="fx-go wide" data-px="nextopen">Next exercise</button>` : '<button class="fx-go wide" data-px="log"></button>'; drawGo();
}
function tick() {
  if (!A) return;
  const c = $('#pxClock'); if (c) c.textContent = clock((Date.now() - A.start) / 1000);
  if (!A.rest || sheet) { if (A.rest && A.rest.end < Date.now()) ding(); return; }
  if (A.rest.end <= Date.now()) ding();
  foot();
  if (A.rest && Date.now() - A.rest.end > 6000) { readInputs(); A.rest = null; peek = false; save(); foot(); }
}
function ding() {
  if (beeped) return; beeped = true; say('Go');
  window.forgeSound.play('rest');
}
const listSheet = () => `<header class="px-top"><span></span><h1>Exercises</h1><button class="px-fin" data-px="back">Close</button></header><ol class="px-list">${A.ex.map((x, i) => { const d = x.sets.filter(s => s.done).length; return `<li><button data-jump="${i}" class="${i === A.idx ? 'now' : ''} ${d === x.sets.length ? 'done' : ''}"><span>${esc(x.as || x.name)}</span><b>${d} / ${x.sets.length}</b></button></li>`; }).join('')}</ol>`;
const finishSheet = () => { const d = setsDone(), t = setsAll(); return `<div class="px-end"><h1>${d === t ? 'That’s all of it' : d ? 'Finish here?' : 'Nothing logged yet'}</h1><p>${d ? `${d} of ${t} sets done in ${clock((Date.now() - A.start) / 1000)}.` : 'Log a set first, or leave this workout.'}</p><div>${d ? '<button class="fx-go wide" data-px="save">Save workout</button>' : ''}<button class="fx-quiet wide" data-px="back">Keep going</button><button class="fx-text danger" data-px="${sheet === 'sure' ? 'discard' : 'sure'}">${sheet === 'sure' ? `Yes, delete ${d === 1 ? 'this set' : d ? 'these ' + d + ' sets' : 'it'}` : 'Discard workout'}</button></div></div>`; };

function readInputs() {
  if (!A || !$('#pxW')) return;
  const s = A.ex[A.idx].sets[nextSet()]; if (s.done) return;
  const w = parseFloat($('#pxW').value.replace(',', '.')), r = parseInt($('#pxR').value, 10);
  s.w = w >= 0 && w <= 1000 ? w : null; s.r = r >= 0 && r <= 999 ? r : s.r;
}
function logSet() {
  readInputs();
  const e = curEx(), x = A.ex[A.idx], si = nextSet(), s = x.sets[si];
  if (s.w == null && !e.body && !e.meters) { const i = $('#pxW'); i.focus(); i.closest('.px-load').classList.add('need'); $('.px-plates').textContent = 'enter the weight you lifted'; return; }
  if (!s.r) { $('#pxR').focus(); return; }
  A.undo = (Array.isArray(A.undo) ? A.undo : []).slice(-39).concat({ n: x.as || x.name, s: si, was: x.sets.map(q => [q.w, q.r]) });
  s.w = s.w || 0; s.done = true; delete s.left; delete s.keep; delete s.fix; const st0 = stuck(e.name), was = st0 ? `Stuck for ${st0.weeks} weeks. Not any more.` : '';
  const b = best(history(e.name)), here = x.sets.filter((q, i) => q.done && i !== si), top = Math.max(b.e, ...here.map(q => e1rm(q.w, q.r)));
  s.pr = b.e > 0 && s.w > 0 && !e.meters && (e1rm(s.w, s.r) > top + 1e-6 || s.w > Math.max(b.w, ...here.map(q => q.w)));
  x.sets.slice(si + 1).forEach(q => { if (!q.done) q.w = s.w; });
  window.forgeSound.play(s.pr ? 'best' : 'log');
  react = s.pr ? 'best' : x.sets.every(q => q.done) ? 'lift' : null;
  const mi = mate(x), M = mi >= 0 ? A.ex[mi] : null, cnt = q => q.sets.filter(z => z.done).length, more = M && M.sets.some(q => !q.done), hop = more && cnt(M) < cnt(x) && A.idx < mi, wait = hop ? RU().SWITCH : M ? RU().pair(e, exAt(A, mi)).rest || e.rest : e.rest;
  if (setsDone() < setsAll()) { A.rest = { end: Date.now() + wait * 1000, total: wait, ...(hop ? { hop: 1 } : {}) }; beeped = false; } else A.rest = null;
  if (more && (hop || mi < A.idx || x.sets.every(q => q.done))) A.idx = mi;
  else if (x.sets.every(q => q.done)) { const n = A.ex.findIndex((q, i) => i > A.idx && q.sets.some(z => !z.done)), m = n >= 0 ? n : A.ex.findIndex(q => q.sets.some(z => !z.done)); if (m >= 0) A.idx = m; }
  const same = curEx() === e, rs = A.rest ? A.rest.total : 0; save(); drawPlayer(); if (window.forgePast && !s.pr) window.forgePast.race($('.px-stage'), x.as || x.name, si, s, e.meters); say(`${s.pr ? 'New best! ' : ''}${hop ? `Straight to ${spoken(curEx().name)}.` : rs ? `Rest ${rs % 60 ? rs + ' seconds' : rs === 60 ? '1 minute' : rs / 60 + ' minutes'}.${same ? '' : ' Then ' + spoken(curEx().name) + '.'}` : 'That was the last set. Well done.'}`); P().scrollTop = 0; P().focus({ preventScroll: true }); send(); if (FM()) FM().set(s.pr && { w: s.w, r: s.r, name: e.name, each: e.db, up: s.w > b.w ? s.w - b.w : 0, e: e1rm(s.w, s.r) - b.e, lvl: levelUp(e.name, top, e1rm(s.w, s.r)) || was });
}
/* next session's weight for each lift just done, from the same rules that fill the next workout. Lifts going up come first */
function nextTime(went) {
  return went.map(([e, done], i) => { const p = plan(e, true, { date: today(), sets: done.map(s => ({ w: s.w, r: s.r })) }), was = Math.max(...done.map(s => s.w)), up = p.up && p.w > was, top = done.every(s => s.r >= e.hi && s.w === was);
    return { up, i, row: [e.name, up ? `You hit ${e.hi} on every set` : e.meters ? 'Same distance, steady walk' : top && !p.up ? `You hit ${e.hi}. Do all ${e.sets} sets to go up` : p.up ? 'Slow it down or add weight' : `Same until every set reaches ${e.hi}`, p.w ? kg(p.w) + ' kg' : 'Body weight', up] }; }).sort((x, y) => y.up - x.up || x.i - y.i).map(x => x.row);
}
/* against the last time he did the same session in the same place. Never a made-up number: no earlier one, no comparison */
function versus(a, n, vol, hist) {
  const name = PROGRAM[a.id].name, old = hist.filter(s => s && s.id === a.id && !s.home === !a.home && s.date < a.date && s.volume > 0).sort((x, y) => x.date < y.date ? 1 : -1)[0]; let b = old && { date: old.date, v: old.volume, n: old.sets };
  if (!b && !a.home) { const L = logs().filter(l => l.session === label(a.id) && l.date < a.date), d = L.map(l => l.date).sort().pop(); if (d) { const D = L.filter(l => l.date === d && !(EX[key(l.exercise)] || {}).meters), v = D.reduce((t, l) => t + (+l.weight || 0) * repList(l).reduce((q, r) => q + r, 0), 0); if (v > 0) b = { date: d, v, n: L.reduce((t, l) => t + (l.date === d ? repList(l).length : 0), 0) }; } }
  if (!b || !(vol > 0)) return `<b>${b ? 'Saved.' : `Your first ${name} ${a.home ? 'at home' : 'here'}.`}</b> Next time you will see how it compares.`;
  const c = Math.round((vol / b.v - 1) * 100), day = parse(b.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  return `<b>${Math.abs(c) < 1 ? 'About the same as last time.' : `${Math.abs(c)}% ${c > 0 ? 'more' : 'less'} than last time.`}</b> ${Math.round(b.v).toLocaleString('en-US')} kg on ${day}, ${b.n === n ? 'also' : 'with'} ${b.n} set${b.n === 1 ? '' : 's'}.`;
}
async function finish() {
  const a = A, wrk = PROGRAM[a.id], prs = [], bests = [], went = [], secs = (Date.now() - a.start) / 1000; let vol = 0, n = 0; const entries = [], lit = {};
  a.ex.concat(a.gone || []).forEach((x, i) => {
    const e = (i < a.ex.length ? exAt(a, i) : EX[key(x.name)]) || { groups: [] }, called = x.as || x.name, by = new Map(), done = x.sets.filter(s => s.done); if (!done.length) return;
    done.forEach(s => { n++; vol += e.meters ? 0 : s.w * s.r; if (!by.has(s.w)) by.set(s.w, []); by.get(s.w).push(s); });
    const pr = done.filter(s => s.pr).pop(); if (pr) { const b = best(history(called)); prs.push(`${called}: ${kg(pr.w)} kg × ${pr.r}`); bests.push([called, pr, pr.w > b.w ? `Heaviest yet, was ${kg(b.w)} kg` : `Best estimated max, ${Math.round(e1rm(pr.w, pr.r))} kg`]); }
    if (i < a.ex.length && !x.as && e.name) went.push([e, done]);
    e.groups.forEach((g, j) => { lit[g] = Math.max(lit[g] || 0, j ? .4 : 1); });
    by.forEach((S, w) => { const all = k => S.some(s => s[k] != null) ? { [k]: S.map(s => s[k] == null ? '' : s[k]).join(',') } : {}; entries.push({ date: a.date, session: label(a.id), exercise: called, weight: w, sets: S.length, reps: S.map(s => s.r).join(','), ...all('left'), ...all('secs'), id: a.start + entries.length }); });
  });
  const N = nextTime(went), open = localStorage.getItem('forge_active');
  /* the logs are saved before the open workout is let go. On a full phone its own space is used, and if that is not enough it stays open */
  try { API().forgeDB.addAll(entries); } catch { localStorage.removeItem('forge_active'); try { API().forgeDB.addAll(entries); } catch { if (open) localStorage.setItem('forge_active', open); toast('This phone is full, so nothing was closed. Free some space, then finish again.'); return; } }
  localStorage.removeItem('forge_active'); clearInterval(tickId);
  const hist = read('sessions', []), row = ([t, sub, v, up]) => `<li><span>${esc(short(t))}<small>${esc(sub)}</small></span><b>${esc(v)}${up ? '<em>up</em>' : ''}</b></li>`, show = bests.length ? 2 : 3;
  SND().play(prs.length ? 'best' : 'done'); P().classList.remove('on-rest', 'at-rest'); P().innerHTML = `<div class="px-done"><div class="fx-cat" aria-hidden="true"></div><div class="px-donebody ${N.length > 1 || bests.length ? '' : 'few'}"><h1>${wrk.name} done</h1><dl><div><dt>Time</dt><dd>${clock(secs)}</dd></div><div><dt>Sets</dt><dd>${n}</dd></div><div><dt>Lifted</dt><dd>${Math.round(vol).toLocaleString('en-US')}<i> kg</i></dd></div></dl><p class="px-vs">${versus(a, n, vol, hist)}</p>${bests.length ? `<h2 class="hi">${bests.length} new best${bests.length > 1 ? 's' : ''}</h2><ul class="px-out">${bests.map(([t, s, why]) => row([t, why, `${kg(s.w)} kg × ${s.r}`])).join('')}</ul>` : ''}${N.length ? `<h2>Next ${a.home ? 'time at home' : wrk.name}</h2><ul class="px-out">${N.slice(0, show).map(row).join('')}</ul><div class="px-row">${N.length > show ? `<details class="px-all"><summary>See all ${N.length} lifts</summary><ul class="px-out">${N.slice(show).map(row).join('')}</ul></details>` : ''}${prs.length ? `<button class="px-link" data-px="share" data-lift="${esc(prs[0].replace(/: [^:]*$/, ''))}">Share this best</button>` : ''}</div>` : ''}<p class="px-walk">Last thing: 15–20 min incline walk at 10–12%.</p><button class="fx-go wide" data-px="exit">Done</button></div></div>`;
  P().scrollTop = 0; if (FM()) FM().done();
  hist.push({ date: a.date, id: a.id, secs: Math.round(secs), sets: n, volume: Math.round(vol), prs, ...(a.home ? { home: 1 } : {}) }); write('sessions', hist);
  A = a;
  API().renderWorkoutLogs();
}

/* ───────────── events ───────────── */
let toastId;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastId); toastId = setTimeout(() => t.classList.remove('show'), 2600); }

function playerClick(b) {
  const x = A && A.ex[A.idx], px = b.dataset.px;
  if (b.dataset.dw || b.dataset.dr) {
    readInputs(); const e = curEx(), s = x.sets[nextSet()]; if (s.done) return;
    if (b.dataset.dw) { const base = s.w == null ? (e.bar ? e.barKg - (+b.dataset.dw > 0 ? e.step : 0) : 0) : s.w; s.w = Math.max(0, Math.round((base + b.dataset.dw * e.step) * 100) / 100); } else s.r = Math.max(0, s.r + +b.dataset.dr);
    save(); $('#pxW').value = s.w == null ? '' : kg(s.w); $('#pxR').value = s.r; drawLoad(); if (b.dataset.dw) drawWarm(); return;
  }
  if (b.dataset.left) return setLeft(+b.dataset.left);
  if (b.dataset.warm) { const i = +b.dataset.warm, d = x.warm || []; x.warm = d.includes(i) ? d.filter(q => q !== i) : [...d, i]; save(); b.setAttribute('aria-pressed', x.warm.includes(i)); return; }
  if (b.dataset.set) { readInputs(); const s = x.sets[+b.dataset.set]; s.done = false; s.pr = false; A.rest = null; save(); send(); drawPlayer(); return; }
  if (b.dataset.jump) { A.idx = +b.dataset.jump; sheet = null; save(); drawPlayer(); P().scrollTop = 0; return; }
  const go = d => { readInputs(); A.idx = Math.min(A.ex.length - 1, Math.max(0, A.idx + d)); save(); drawPlayer(); P().scrollTop = 0; };
  ({
    pain: () => { readInputs(); save(); openPain(curEx().name); },
    min: () => { readInputs(); save(); closePlayer(); }, prev: () => go(-1), next: () => go(1),
    nextopen: () => { const m = A.ex.findIndex(q => q.sets.some(z => !z.done)); A.idx = m; save(); drawPlayer(); P().scrollTop = 0; },
    log: logSet, list: () => { readInputs(); sheet = 'list'; drawPlayer(); }, finish: () => { readInputs(); sheet = 'finish'; drawPlayer(); }, back: () => { sheet = null; drawPlayer(); }, sure: () => { sheet = 'sure'; drawPlayer(); },
    discard: () => { localStorage.removeItem('forge_active'); send(); closePlayer(); toast('Workout discarded'); }, save: finish, exit: () => { closePlayer(); show('today'); },
    add: () => { readInputs(); const l = x.sets[x.sets.length - 1]; x.sets.push({ w: l.w, r: l.r, done: false }); save(); drawPlayer(); }, drop: () => { readInputs(); x.sets.pop(); save(); drawPlayer(); },
    plus30: () => { A.rest.end = Math.max(A.rest.end, Date.now()) + 30000; A.rest.total += 30; beeped = false; save(); foot(); }, skip: () => { readInputs(); A.rest = null; peek = false; save(); foot(); }, undo: undoSet, keep: () => setLeft(null, true), edit: () => { peek = true; foot(); $('#pxW').focus({ preventScroll: true }); },
    more: () => $('#pxMore').scrollIntoView({ behavior: calm.matches ? 'instant' : 'smooth' }), how: () => { const h = $('.px-how'); h.open = true; h.scrollIntoView({ behavior: calm.matches ? 'instant' : 'smooth' }); },
    swap: () => { readInputs(); save(); openSwap(); },
    voice: () => { const v = VO().toggle(); b.setAttribute('aria-pressed', v); }, sound: () => b.setAttribute('aria-pressed', window.forgeSound.toggle()), pace: () => curEx().meters ? timeStart() : paceStart(), fix: useFix, pair: pairUp,
    count: () => { paceStop(); readInputs(); save(); const i = A.idx, set = nextSet(); window.forgeCam.open(curEx().name, n => { if (!A || A.idx !== i || nextSet() !== set) return; $('#pxR').value = n; readInputs(); save(); drawLoad(); toast(`${n} reps filled in. Tap Done to log them`); }); },
    form: () => { paceStop(); readInputs(); save(); openForm(curEx().name); }, share: () => window.forgeShare.lift(b.dataset.lift),
    video: () => window.forgeOpenVideo && window.forgeOpenVideo(curEx().name)
  }[px] || (() => {}))();
}

async function click(e) {
  if (rescue(e)) return;
  const b = e.target.closest('button, a'); if (!b) return;
  if (b.closest('#fxPlayer')) { playerClick(b); return; }
  const d = b.dataset;
  if (b.classList.contains('log-quick-btn')) { e.stopImmediatePropagation(); e.preventDefault(); const id = b.closest('.sb').id; if (PROGRAM[id]) start(id, b.dataset.exercise); return; }
  if (d.go) { show(d.go); if (d.to) setTimeout(() => { const t = document.getElementById(d.to); if (t) t.scrollIntoView({ block: 'center', behavior: calm.matches ? 'instant' : 'smooth' }); }, 420); return; }
  if (d.start) return start(d.start);
  if (d.dc) return dayClick(b);
  if (d.pain) return openPain(d.pain);
  if (d.painok) return painOk(d.painok);
  if (d.swapback) return swapBack(d.swapback);
  if (d.span) { span = +d.span; return renderSum(); }
  if (d.map) { mapMode = d.map; return muscleMap(mapNow.want, mapNow.got, mapNow.start); }
  if (d.muscle) return pickMuscle(d.muscle, true);
  if (d.side) return $('#fxMap').forgeRedo && $('#fxMap').forgeRedo(+d.side * Math.PI);
  if (d.road) return roadPlay();
  if ('warmcalc' in d) return openWarm();
  if (d.untune) { closeSheet(true); return untune(d.untune); }
  if (d.swpick) return swapPick(d.swpick);
  if ('swgo' in d) return swapGo();
  if (d.wkind) { wk.kind = d.wkind; $$('[data-wkind]').forEach(q => q.setAttribute('aria-pressed', q === b)); return warmOut(); }
  if (d.formCheck) return openForm(d.formCheck);
  if (d.sharelift) return window.forgeShare.lift(d.sharelift);
  if ('sharewk' in d) return window.forgeShare.week();
  if (d.part) return holdPhase(b);
  if (d.fc && link) { link.speed = +d.fc; link.go = 1; $$('[data-fc]').forEach(q => q.setAttribute('aria-pressed', q === b)); return formRedo(); }
  if (d.fcturn && link) { link.turn = +d.fcturn * Math.PI / 180 - link.base; $$('[data-fcturn]').forEach(q => q.setAttribute('aria-pressed', q === b)); return formRedo(); }
  if (d.lift) return vt('open', () => openLift(d.lift, d.in));
  if (d.startat) { hideSheet(); return start(d.startat, d.name); }
  if (d.video) return window.forgeOpenVideo && window.forgeOpenVideo(d.video);
  if (d.sheet === 'close') return closeSheet();
  if (d.pick) return vt('day', () => { pick = d.pick; const y = scrollY; renderTrain(); scrollTo({ top: y < 700 ? y : 0, behavior: 'instant' }); $$(`#fxPick [data-pick="${pick}"]`)[0].focus({ preventScroll: true }); });
  if (d.mealinfo) { openMeal = openMeal === +d.mealinfo ? null : +d.mealinfo; $$('#fxMeals [data-mealinfo]').forEach(e => { const on = +e.dataset.mealinfo === openMeal; e.setAttribute('aria-expanded', on); e.closest('li').querySelector('.mx').classList.toggle('open', on); }); return; }
  if (d.count) return window.forgeCam.open(d.count, n => toast(`${n} reps counted. Start the workout to log them`), n => `Done, ${n} reps`);
  if (d.supp) { const f = fuelDay(), l = f.supps || []; f.supps = tookIt(l, d.supp) ? l.filter(x => !tookIt([x], d.supp)) : [...l, d.supp]; saveFuel(f); renderFuelTab(); $$('[data-supp]').find(x => x.dataset.supp === d.supp).focus({ preventScroll: true }); return; }
  if ('suppedit' in d) return openSupp(d.suppedit);
  if (d.suppdel) { if (!d.sure) { d.sure = 1; b.textContent = 'Tap again to delete'; return; } const x = SUPPS().find(q => q.id === d.suppdel); if (x) putSupp({ id: x.id, n: x.n, x: 1, at: Date.now() }); return suppDone('Deleted'); }
  if (d.phase) { seePhase = +d.phase; renderFuelTab(); $(`[data-phase="${d.phase}"]`).focus({ preventScroll: true }); return; }
  if ('weigh' in d) { show('today'); setTimeout(() => $('#fxWeight').scrollIntoView({ block: 'center', behavior: calm.matches ? 'instant' : 'smooth' }), 420); return; }
  if (d.sync) return syncAct(d.sync);
  if ('resume' in d) return openPlayer(read('active', null));
  if (d.peek || 'openflow' in d) { pick = d.peek || 'rest-wed'; return show('train'); }
  if ('more' in d) { const p = $('#fxPlan'); p.dataset.open = p.dataset.open === '1' ? '' : '1'; return renderPlan(); }
  if (d.meal) { const f = fuelDay(), i = +d.meal, tab = view === 'fuel', inHero = b.closest('.fx-hero'), next = 'next' in d; f.meals = f.meals.includes(i) ? f.meals.filter(x => x !== i) : [...f.meals, i]; saveFuel(f); if (tab) renderFuelTab(); else { renderFuel(); renderNext(); } if (next) { toast(FN(i) + ' logged'); const y = $('#fxNext button'); if (y) y.focus({ preventScroll: true }); return; } const n = inHero ? $('.fx-row button', $('#fxFuelHero')) : $(`${tab ? '#fxMeals' : '#fxFuelToday'} [data-meal="${i}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (d.water) { const f = fuelDay(); f.water = Math.max(0, f.water + +d.water); saveFuel(f); return view === 'fuel' ? renderFuelTab() : renderFuel(); }
  if (d.w) { touched = true; draftW = Math.round(((parseFloat($('#fxW').value) || draftW) + +d.w) * 10) / 10; $('#fxW').value = draftW.toFixed(1); return; }
  if ('savew' in d) return saveWeight();
  if ('autoweek' in d) { setWeek(0); render(); return toast('Week ' + program().week + ', from your logs'); }
  if ('setweek' in d) { setWeek(+$('#fxWk').value); return render(); }
  if (d.text) { SND().text(+d.text); $$('[data-text]').forEach(q => q.setAttribute('aria-pressed', q === b)); window.dispatchEvent(new Event('resize')); return; }
  if ('sound' in d) return b.setAttribute('aria-checked', SND().toggle());
  if ('coach' in d) return window.forgeCoach.open();
  if (d.tool) { show('log', { to: 'tracker' }); API().activateTrackerTab(d.tool); return; }
  if ('boxing' in d) {
    if (doneOn(today()) === 'boxing') return toast('Already marked done today');
    await API().forgeDB.addWorkout({ date: today(), session: 'Boxing', exercise: 'Boxing class', weight: 0, sets: 1, reps: '', id: Date.now() });
    API().renderWorkoutLogs(); render(); toast('Boxing marked done');
  }
}
/* what Coach may read: compact, built fresh for each question */
const setsOf = h => h.sets.map(s => (s.w ? kg(s.w) + 'x' : '') + s.r).join(' ');
function coachProgram() { return WEEK.map(d => { const id = byDay(d), P = id && PROGRAM[id]; return DAYNAME[d] + ': ' + (P ? P.name + ' (' + P.sub + ')' + (P.ex.length ? ': ' + planned(id).map(e => `${e.name} ${e.sets}x${e.lo === e.hi ? e.lo : e.lo + '-' + e.hi}`).join('; ') : '') : 'Rest and mobility'); }).join('\n') + '\nPhases: ' + PHASES.map((p, i) => { const n = API().NUTRITION['p' + (i + 1)]; return `weeks ${p[0]}-${p[1]} ${p[2]} ${n.cal} kcal, ${n.protein} g protein`; }).join('; ') + '\nExpected weight: ' + MILES.map(m => `week ${m[0]} ${m[1]} kg`).join(', '); }
function coachData() {
  const p = program(), N = window.forgeTune.target(p.phase), f = fuelDay(), now = new Date(), id = idOn(today()), P = id && PROGRAM[id], meal = m => `${mealName(m)} (${m.time}, ${macro(m, /(\d+)\s*kcal/)} kcal, ${macro(m, /P:\s*(\d+)/)} g protein): ${m.desc}`, F = read('fuel', {}), w = worked();
  const names = [...new Set(logs().map(l => key(l.exercise)))].filter(k => EX[k]);
  return {
    now: DAYNAME[now.getDay()] + ' ' + today() + ', ' + ['night', 'morning', 'afternoon', 'evening'][Math.floor(now.getHours() / 6)], plan: p.set ? { week: p.week, phase: PHASES[p.phase][2], deload: p.deload } : 'week not set yet',
    today: P ? { session: P.name, done: !!doneOn(today()), lifts: P.ex.length ? planned(id).map(e => { const x = plan(e, true); /* WHOOP data stays out of the coach */ return `${e.name}: ${x.sets}x${x.range}${x.w ? ' at ' + kg(x.w) + ' kg' : ''}. ${x.why}`; }) : null } : { session: 'Rest', lifts: null },
    recentWorkouts: names.map(k => ({ lift: EX[k].name, target: EX[k].lo + '-' + EX[k].hi, last: history(k).slice(0, 5).map(h => h.date + ' ' + setsOf(h)), best1RM: Math.round(best(history(k)).e) || undefined })),
    stillRecovering: Object.keys(w).filter(g => w[g] >= .7).map(g => GNAME[g]), weight: bodyLog('weight').slice(-14).map(b => b.date + ' ' + b.y + ' kg'), waist: bodyLog('waist').slice(-6).map(b => b.date + ' ' + b.y + ' in'),
    food: { target: `${N.cal} kcal, ${N.protein} g protein, ${N.carbs} g carbs, ${N.fat} g fat`, eatenSoFar: (e => `${e.cal} kcal, ${e.pro} g protein, ${e.carb} g carbs, ${e.fat} g fat`)(eatenToday(N, f)), eaten: N.meals.filter((_, i) => f.meals.includes(i)).map(meal), extraFood: window.forgeFood.list(f).map(x => `${x.n}${x.q ? ' (' + x.q + ')' : ''}: ${x.kcal} kcal, ${x.p} g protein`), notEaten: N.meals.filter((_, i) => !f.meals.includes(i)).map(meal), waterLitres: f.water * .5, supplements: SUPPS().map(x => `${x.n}${x.d ? ' (' + x.d + ')' : ''}, ${x.w ? 'once a week' : 'daily'}`), supplementsTaken: f.supps || [], last7days: Object.keys(F).filter(d => d < today()).sort().slice(-7).map(d => `${d}: ${(F[d].meals || []).length} meals ticked, ${window.forgeFood.total(F[d]).kcal} kcal extra, ${(F[d].water || 0) * .5} L water`) }
  };
}

/* the phase the reported week belonged to: a week with a workout has already moved the plan on */
function phaseOn(D) { const p = program(), w = Math.max(1, p.week - (!D.sunday && ((read('program', null) || {}).start || trainedWeeks().includes(D.from)) ? 1 : 0)); return PHASES.findIndex(x => w >= x[0] && w <= x[1]); }
/* the panther's mood follows today's recovery score: 1 recovered, 0 okay or unknown, -1 low */
const mood = () => { const d = read('whoop', null), v = d && d.v === 2 && !d.old && d.rec && d.rec.day === today() ? d.rec.v : null; return typeof v !== 'number' ? 0 : v >= 67 ? 1 : v >= 34 ? 0 : -1; };
document.addEventListener('input', e => { if (e.target.id === 'wuW' || e.target.id === 'wuBar') warmOut(); });
/* what the coach's changes are checked against (forge-act.js) */
const forAct = {
  key, named, spoken, dayAt, dayTo, doneOn, idOn, sess, stuck, shift, META, monday: ds => iso(monday(parse(ds))), lifts: id => PROGRAM[id].ex.length, lift: n => tuned(EX[key(n)]), planned: planned0, base: n => EX[key(n)],
  sessions: () => Object.keys(META).filter(i => META[i].day != null && PROGRAM[i].ex.length).map(i => ({ id: i, name: META[i].name, ex: slots(i) })),
  hurts: n => { const T = pains(); return Object.keys(T).some(k => k === key(n) || key(T[k].as) === key(n)); }, easy: n => { const T = pains(); return !T[key(n)] && Object.values(T).every(q => q.part === 'o' || DY().eased(key(n), q.part)); },
  allowed: n => { const S = forAct.sessions().filter(s => s.ex.some(x => key(x.own.name) === key(n))); return altsFor(n, S.flatMap(s => s.ex.flatMap(x => [x.own.name, x.now.name])), 40); },
  refresh() { called = null; if (A) return; pick = null; render(); }
};
window.forgeUI = { bare, DRAW, loadFor, openLift, topFirst: TOPFIRST, plan: program, show, weekOf, PHASES, expect, altsFor, best, mood, muscles: (from, to) => { const got = {}; logs().forEach(l => { const e = EX[key(l.exercise)]; if (e && l.date >= from && l.date <= to) e.groups.forEach((g, i) => { got[g] = (got[g] || 0) + (repList(l).length || +l.sets || 0) * (i ? .35 : 1); }); }); return got; }, gname: g => GNAME[g], history, e1rm, tops: H => RU().sessions(H), eatenToday, bodyLog, phaseOn, metres: n => !!(EX[key(n)] || {}).meters, act: forAct, liftPlan: e => plan(e, true), eatenNow: () => { const f = fuelDay(); return eatenToday(window.forgeTune.target(program().phase), { ...f, meals: f.meals || [] }); }, coachData, coachProgram,  $, $$, esc, ICON, toast, openSheet, closeSheet, hideSheet, lineChart, hero, today, iso, parse, daysAgo, shortDate, ago, kg, field, card, show, dirty: v => { if (S) S.dirty = v; }, view: () => view };

document.addEventListener('DOMContentLoaded', () => {
  if (!API()) return;
  readProgram();
  $('#fxNav').innerHTML = `<button class="fx-brand" data-go="today" aria-label="FORGE, go to Today">FORGE</button>` + TABS.map(([v, n]) => `<button data-go="${v}">${ICON[v]}<span>${n}</span></button>`).join('');
  document.addEventListener('click', e => { const h = e.target.closest('.fold > .fx-cardhead'); if (!h || innerWidth >= 1000) return; const c = h.parentElement, on = c.classList.toggle('is-open'); h.querySelector('[data-fold]').setAttribute('aria-expanded', on); if (on && FM()) FM().scan(); });
  document.addEventListener('click', click, true); document.addEventListener('pointerdown', () => SND().wake(), true);
  document.addEventListener('input', e => { if (e.target.id === 'fxW') { const v = parseFloat(e.target.value.replace(',', '.')); if (v > 0) { touched = true; draftW = v; } } if (e.target.id === 'fxRoad') { cancelAnimationFrame(roadRun); road(+e.target.value); } });
  $('#fxLift').addEventListener('change', e => { lift = e.target.value; renderProgress(); });
  P().addEventListener('change', e => { if (e.target.id === 'pxW' || e.target.id === 'pxR') { readInputs(); save(); drawLoad(); } });
  P().addEventListener('input', e => { if (A && (e.target.id === 'pxW' || e.target.id === 'pxR')) { readInputs(); drawLoad(); } });
  P().addEventListener('focusin', e => { if (e.target.matches('input')) e.target.select(); });
  P().addEventListener('keydown', e => { if (e.key === 'Escape' && A) { if (sheet) { sheet = null; drawPlayer(); } else if ($('#pxFoot')) playerClick($('[data-px="min"]', P())); } });
  /* new data never redraws the page under a finger: the button would be replaced and the tap lost. It waits until the tap is over */
  let finger = false, due = null; const calmly = f => () => { if (finger) due = f; else f(); }, tapped = () => setTimeout(() => { finger = false; const f = due; due = null; if (f) f(); }, 60);
  document.addEventListener('pointerdown', () => { finger = true; }, true); for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, tapped, true);
  window.addEventListener('forge:data', calmly(() => { if (!A && !S) render(); }));
  const redo = () => { if (A || S) return; if (view === 'today') renderPlan(); else if (view === 'train') renderTrain(); if (FM()) FM().scan(); };
  window.addEventListener('forge:ready', calmly(redo));
  document.addEventListener('click', e => { if (!e.target.closest('[data-ease]')) return; const r = decision(); called = null; DY().set({ [today()]: { pick: r && r.own && r.v === 'push' ? null : 'push' } }); called = null; redo(); if (view === 'today') renderHero(); const b = $$('[data-ease]').find(x => x.offsetParent); if (b) b.focus({ preventScroll: true }); });
  window.addEventListener('popstate', () => { if (skipPop) { skipPop = false; return; } if (S) { if (mayClose()) hideSheet(); else window.history.pushState({ sheet: 1 }, ''); return; } route(true); });
  $('#fxSheet').addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  $('#fxSheet').addEventListener('input', () => { if (S && S.form) S.dirty = true; });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form="connect"], [data-form="signin"]'); if (f) { e.preventDefault(); syncForm(f, e.submitter); } const sf = e.target.closest('[data-form="supp"]'); if (sf) { e.preventDefault(); saveSupp(sf); } });
  document.addEventListener('change', async e => { if (e.target.id === 'fxRestore' && e.target.files[0]) { await window.forgeStore.restore(e.target.files[0]); e.target.value = ''; } });
  window.addEventListener('forge:sync', () => { if (view === 'sync') renderSync(); });
  window.addEventListener('hashchange', () => route(true));
  let rw = innerWidth; window.addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; if (view === 'progress') renderProgress(); if (view === 'health' || view === 'waist') render(); } });
  let day = today();
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (A) { tick(); if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {}); } else if (day !== today()) { day = today(); draftW = null; render(); } });
  setInterval(() => { const c = $('#fxResClock'), a = !A && c && read('active', null); if (a) c.textContent = clock((Date.now() - a.start) / 1000); }, 1000);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('#hero').addEventListener('pointermove', e => { const c = $('#heroCat'), r = c.getBoundingClientRect(); c.style.setProperty('--px', (e.clientX - r.left) / r.width * 100 + '%'); c.style.setProperty('--py', (e.clientY - r.top) / r.height * 100 + '%'); }, { passive: true });
  route(true); window.forgeStarted = true;
});
})();
