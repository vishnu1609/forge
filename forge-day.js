/* FORGE: the one decision of the day, and where a moved workout goes.
   Everything here is plain arithmetic on numbers the caller passes in, so every answer can show its reasons.
   Check-in answers stay on this phone and in the private database. They are never given to the coach. */
(() => {
'use strict';
const D = () => window.forgeStore, DATE = /^\d{4}-\d\d-\d\d$/, IDS = ['upper-a', 'lower-a', 'upper-b', 'lower-b', 'boxing'], CALLS = ['push', 'normal', 'easy', 'rest'], TIMES = [20, 35, 50];
const SORE = ['None', 'Some', 'Very'], ENERGY = ['Low', 'OK', 'High'];

/* one record per day. A field that is not understood is dropped, so a damaged file or backup cannot reach the screen */
function ok(x) {
  if (!x || typeof x !== 'object') return null; const o = {}, n = v => typeof v === 'number' && isFinite(v);
  ['sore', 'energy'].forEach(k => { if ([0, 1, 2].includes(x[k])) o[k] = x[k]; }); if (TIMES.includes(x.time)) o.time = x.time; if (x.skip === true) o.skip = true;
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
  const open = c.days.filter(d => d >= c.from && !c.done[d]), did = Object.values(c.done).filter(Boolean), todo = c.days.filter(d => d >= (c.since || '') && c.plan[d] && !c.done[d] && !did.includes(c.plan[d])).map(d => ({ id: c.plan[d], d })), sun = c.days[6]; let best = null;
  const near = (x, y) => x && y && x !== 'box' && x === y;
  const cost = put => {
    const at = {}; c.days.forEach(d => { at[d] = c.done[d] && c.kind(c.done[d]); }); put.forEach((d, i) => { if (d) at[d] = c.kind(todo[i].id); });
    for (let i = 0; i < 7; i++) if (put.includes(c.days[i]) && near(at[c.days[i]], at[c.days[i - 1]]) || put.includes(c.days[i + 1]) && near(at[c.days[i]], at[c.days[i + 1]])) return Infinity;
    if (put.includes(sun) && near(at[sun], c.next)) return Infinity;
    let s = 0, run = 0; put.forEach((d, i) => { s += !d ? (c.kind(todo[i].id) === 'box' ? 8 : 30) : d === todo[i].d ? 0 : 2 + (d === sun ? 3 : 0); put.forEach((e, j) => { if (j > i && d && e && e < d) s += 1; }); }); c.days.forEach(d => { run = at[d] ? run + 1 : 0; if (run > 4) s += 2; }); return s;
  };
  const go = (i, put) => { if (i === todo.length) { const s = cost(put); if (s < Infinity && (!best || s < best.s)) best = { s, put: put.slice() }; return; } open.forEach(d => { if (!put.includes(d)) go(i + 1, [...put, d]); }); go(i + 1, [...put, '']); };
  go(0, []); if (!best) return null; const plan = {}, moved = [], dropped = []; c.days.forEach(d => { if (!c.done[d]) plan[d] = d >= (c.since || '') ? '' : c.plan[d] || ''; });
  best.put.forEach((d, i) => { const t = todo[i]; if (!d) { dropped.push(t.id); if (t.d < c.from) plan[t.d] = t.id; } else { plan[d] = t.id; if (d !== t.d) moved.push({ id: t.id, from: t.d, to: d }); } }); return { plan, moved, dropped };
}
window.forgeDay = { ok, get, all, set, decide, shuffle, SORE, ENERGY, TIMES, DATE };
})();
