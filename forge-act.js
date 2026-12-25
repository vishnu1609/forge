/* FORGE: changes the coach may propose. The coach only sends a request; everything here is checked in code against the plan,
   shown as before and after, and written only when Apply is tapped. Every change keeps what it replaced, so Undo works after a reload too.
   Reasons that touch pain or recovery are shown on this phone and never go back to the coach. */
(() => {
'use strict';
const U = () => window.forgeUI, X = () => window.forgeUI.act, D = () => window.forgeStore, T = () => window.forgeTune, F = () => window.forgeFood, esc = s => U().esc(s), kg = v => U().kg(v), n0 = v => Math.round(v).toLocaleString('en-US');
/* the private database may hand a record back with its fields in another order */
const flat = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x), same = (a, b) => flat(a) === flat(b), DATE = /^\d{4}-\d\d-\d\d$/, DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], cap = s => s[0].toUpperCase() + s.slice(1);
const stop = (why, limit, near) => ({ no: true, why, limit: limit || '', near: near || null }), list = L => L.join(', ').replace(/, ([^,]*)$/, ' and $1');

/* ───────── reading the request ───────── */
/* the words without the request, also while the answer is still arriving */
const words = t => t.replace(/`{3}[\s\S]*$/, '').replace(/\{\s*"do"[\s\S]*$/, '').replace(/(`{1,2}|\{\s*("(d(o)?)?)?)$/, '').trim();
function read(t) {
  const at = t.search(/\{\s*"do"/); if (at < 0) return /`{3}\s*forge/.test(t) ? { broken: true } : null;
  let deep = 0, str = false; for (let i = at; i < t.length; i++) { const c = t[i]; if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; } if (c === '"') str = true; if (c === '{') deep++; if (c === '}' && !--deep) { try { return JSON.parse(t.slice(at, i + 1)); } catch { break; } } } return { broken: true };
}
/* a date, or a day by name: the next one coming */
function dateOf(v) {
  const s = String(v || '').trim().toLowerCase(), t = U().today(); if (DATE.test(s)) return isNaN(U().parse(s)) || U().iso(U().parse(s)) !== s ? '' : s; if (s === 'today') return t; if (s === 'tomorrow') return X().dayAt(t, 1);
  const d = DAYS.findIndex(x => s.length > 2 && x.startsWith(s)); if (d < 0) return ''; for (let i = 0; i < 7; i++) { const x = X().dayAt(t, i); if (U().parse(x).getDay() === d) return x; } return '';
}
/* the exact lift, or the one lift whose name without brackets matches */
function liftOf(v, L) { const k = X().key(String(v || '')), bare = n => X().key(n).replace(/\s*\(.*?\)/g, '').trim(); if (!k) return null; const hit = L.filter(e => X().key(e.name) === k); if (hit.length) return hit[0]; const near = L.filter(e => bare(e.name) === bare(k)); return near.length && near.every(e => X().key(e.name) === X().key(near[0].name)) ? near[0] : null; }

/* ───────── the five changes ───────── */
const reps = p => `${p.sets} sets, ${p.range}${/[a-z]/i.test(p.range) ? '' : ' reps'}`;
const MAKE = {
  swap(q) {
    const S = X().sessions(), all = S.flatMap(s => s.ex), from = liftOf(q.from, all.map(x => x.now).concat(all.map(x => x.own))); if (!from) return stop('That lift is not in your plan.', 'Only lifts from your five training days can be swapped.');
    const K = e => X().key(e.name), slot = all.find(x => K(x.now) === K(from)) || all.find(x => K(x.own) === K(from)), own = slot.own, where = S.filter(s => s.ex.some(x => K(x.own) === K(own))).map(s => s.name), back = K(slot.now) !== K(own);
    if (X().hurts(own.name) || X().hurts(slot.now.name)) return stop('You already swapped this lift because something hurt.', 'Change it with Something hurts on the lift’s own page.');
    if (q.to && liftOf(q.to, [slot.now])) return stop(`${X().named(slot.now.name)} is already in your plan.`, 'Nothing needs to change.');
    const match = X().allowed(own.name).filter(e => K(e) !== K(slot.now)), ok = match.filter(e => X().easy(e.name)), to = q.to ? liftOf(q.to, ok.concat(back ? [own] : [])) : ok[0];
    const make = e => { const a = U().liftPlan(slot.now), b = U().liftPlan(e), home = K(e) === K(own), top = b.last ? Math.max(...b.last.sets.map(s => s.w)) : 0; return { k: 'swap', title: 'Swap a lift', sub: `${list(where)}, every week until you change it back.`, a: [X().named(slot.now.name), reps(a)], b: [X().named(e.name), reps(b)], note: home ? 'This is your planned lift.' : top ? `You lifted ${kg(top)} kg on it last time.` : b.last ? 'You have done this one before.' : 'First time here, so you pick the starting weight.', put: { from: X().key(own.name), as: home ? null : e.name } }; };
    if (to) return make(to);
    if (q.to && liftOf(q.to, match)) return stop(`${X().named(liftOf(q.to, match).name)} loads the part that hurts.`, 'FORGE never swaps in a lift that does.', ok.length ? { lead: 'This one is easier on it:', ...make(ok[0]) } : null);
    if (!ok.length) return stop(`There is no close match for ${X().spoken(own.name)}.`, 'FORGE only swaps a lift for one that trains the same main muscle.');
    return stop(`${q.to ? cap(String(q.to).slice(0, 60)) : 'That'} is not a match for ${X().spoken(own.name)}.`, 'A swap must train the same main muscle.', { lead: 'The closest match is this one:', ...make(ok[0]) });
  },
  move(q) {
    const t = U().today(), META = X().META, id = q.session ? Object.keys(META).find(i => META[i].day != null && X().key(String(q.session)).startsWith(X().key(META[i].name))) : null, off = q.off ? dateOf(q.off) : '', to = q.to ? dateOf(q.to) : ''; if (!(off || id && to)) return stop('FORGE could not tell which day to move.', 'Name the day you can’t train, or the workout and its new day.');
    const at = off || to; if (at < t) return stop('That day has passed.', 'Only today and later can change.'); if (at > X().dayAt(t, 13) || X().monday(at) > X().monday(X().dayAt(t, 7))) return stop('That is too far ahead.', 'FORGE can move days in this week and the next.');
    if (X().doneOn(at)) return stop(`You already trained ${at === t ? 'today' : 'that day'}.`, 'Finished days stay as they are.'); if (off && !X().idOn(off)) return stop(`${cap(X().dayTo(off))} is already a rest day.`, 'Nothing needs to move.'); if (id && X().idOn(to) === id) return stop(`${META[id].name} is already on that day.`, 'Nothing needs to move.');
    const p = X().shift({ off, id, to }); if (p && p.gone) return stop(`${META[id].name} is not waiting in that week.`, 'A workout can only move inside its own week, once.'); if (!p) return stop('That does not fit.', 'It would put two leg days or two upper body days next to each other.');
    const rows = p.days.filter(d => !X().doneOn(d) && (X().idOn(d) || '') !== p.plan[d]), name = i => i ? META[i].name : 'Rest'; if (!rows.length) return stop('Nothing would change.', ''); if (rows.includes(t) && D().get('active', null)) return stop('A workout is open.', 'Finish it first, then move the day.');
    const lost = p.dropped.map(i => META[i].name), full = p.days.every(d => d < t || X().doneOn(d) || p.plan[d]) && p.days.filter(d => d >= t).length > 3;
    return { k: 'move', title: 'Move a day', rows: rows.map(d => [cap(DAYS[U().parse(d).getDay()]), name(X().idOn(d)), name(p.plan[d])]), note: `${X().monday(at) === X().monday(t) ? 'This' : 'Next'} week only.${lost.length ? ` ${list(lost)} ${lost.length > 1 ? 'are' : 'is'} left out.` : ''}${full ? ' It leaves no rest day.' : ''}`, put: Object.fromEntries(rows.map(d => [d, p.plan[d]])) };
  },
  short(q) {
    const t = U().today(), id = X().idOn(t), min = Math.round(+q.minutes); if (!(min > 0)) return stop('FORGE could not read the minutes.', 'Say how long you have, such as 35 minutes.'); if (!id || !X().lifts(id)) return stop('There is no lifting session today.', 'Only today’s workout can be shortened.');
    if (D().get('active', null)) return stop('Your workout is already open.', 'Tap Finish whenever you run out of time. Every set you did is kept.'); if (X().doneOn(t)) return stop('You already trained today.', 'There is nothing left to shorten.'); if (window.forgeDay.get(t).home) return stop('The home version is already short.', 'FORGE does not cut it further.');
    const now = X().sess(id), make = m => { const s = X().sess(id, { time: m, home: false }), sets = L => L.reduce((x, y) => x + y.n, 0), nm = e => X().spoken(e.name).replace(/^dumbbell /, ''), kept = s.L.map(x => nm(x.e)), left = now.L.filter(x => !s.L.some(y => y.e === x.e)).map(x => nm(x.e)); return s.mins >= now.mins ? null : { k: 'short', title: 'Shorten today', a: [now.mins + ' min', `${now.L.length} lifts, ${sets(now.L)} sets`], b: [s.mins + ' min', `${s.L.length} lifts, ${sets(s.L)} sets`], items: [['You keep', kept.join(', ')], ['Left out today', left.length ? left.join(', ') : 'Only a few sets']], note: s.mins > m ? `Your two main lifts always stay, so it can’t get shorter than ${s.mins} minutes.` : '', put: { time: m } }; };
    if (min < 15) return stop(`${min} minutes is too short to lift safely.`, 'FORGE keeps time to warm up and your two main lifts.', (x => x && { lead: 'The shortest version is this one:', ...x })(make(15))); return make(Math.min(min, 120)) || stop(`Today already fits in ${min} minutes.`, `It takes about ${now.mins}.`);
  },
  food(q) {
    const num = (v, m) => { const x = +v; return x > 0 ? Math.min(m, Math.round(x)) : 0; }, L = (Array.isArray(q.items) ? q.items : []).filter(x => x && typeof x === 'object' && String(x.name || '').trim()).map(x => { const p = num(x.protein, 999), c = num(x.carbs, 999), f = num(x.fat, 999), sum = 4 * p + 4 * c + 9 * f, k = num(x.kcal, 99999); /* calories must agree with the grams */ return { n: String(x.name).trim().slice(0, 60), q: String(x.amount || '').trim().slice(0, 60), p, c, f, kcal: sum && Math.abs(k - sum) > Math.max(40, sum * .3) ? sum : k }; });
    if (!L.length || L.some(x => !x.kcal)) return stop('FORGE could not read that food.', 'Add it on the Fuel page instead.'); const add = L.reduce((s, x) => ({ k: s.k + x.kcal, p: s.p + x.p }), { k: 0, p: 0 });
    if (L.length > 12 || L.some(x => x.kcal > 2500) || add.k > 4000) return stop(`${n0(add.k)} kcal at once looks wrong.`, 'The most the coach can log is 2,500 kcal for one food and 4,000 together. Add it on the Fuel page if it is right.');
    const e = U().eatenNow(); return { k: 'food', title: 'Log food', foods: L, a: [n0(e.cal) + ' kcal', `${n0(e.pro)} g protein today`], b: [n0(e.cal + add.k) + ' kcal', `${n0(e.pro + add.p)} g protein today`], note: 'These are estimates.', yes: L.length === 1 ? 'Add it' : L.length === 2 ? 'Add both' : `Add all ${L.length}`, put: { items: L } };
  },
  target(q) {
    const want = Math.round(+q.kcal), r = T().step(want), N = r.N; if (!(want > 0)) return stop('FORGE could not read the calories.', 'Say the number you want.'); if (want === N.cal) return stop(`Your target is already ${n0(N.cal)} kcal.`, '');
    const RULE = `The target can move by ${T().STEP} kcal at a time, and never more than ${T().MOST} from your plan.`, gap = `${n0(want)} kcal is ${n0(Math.abs(want - N.cal))} ${want < N.cal ? 'below' : 'above'} your target.`;
    if (r.s === 'most') return stop(gap, `You are already ${T().MOST} kcal ${want < N.cal ? 'below' : 'above'} your plan, and that is the limit. Ask your doctor or a dietitian before going further.`); if (r.s === 'wait') return stop(gap, `You changed the target ${r.ago ? `${r.ago} ${r.ago === 1 ? 'day' : 'days'} ago` : 'today'}. Give it two weeks to show on the scale.`);
    const c = { k: 'target', title: 'Change calorie target', a: [n0(N.cal) + ' kcal', N.protein + ' g protein'], b: [n0(r.cal) + ' kcal', N.protein + ' g protein'], note: `${r.swap} Protein stays the same.`, put: { d: r.d } }; return want === r.cal ? c : stop(gap, RULE, { lead: Math.abs(want - N.cal) > T().STEP ? 'The biggest step allowed is this one:' : 'The nearest step is this one:', ...c });
  },
  /* only the Sunday review makes this one: a stuck lift, 10% lighter once */
  reset(q) {
    const x = X().stuck(q.lift); if (!x) return stop('That lift is not stuck any more.', ''); const e = X().lift(q.lift), p = U().liftPlan(e);
    return { k: 'reset', name: x.name, title: 'Lighter weight once', sub: `${cap(X().spoken(x.name))} has not moved in ${x.weeks} weeks, so go lighter once and build back up.`, a: [kg(x.from) + ' kg', reps(p)], b: [kg(x.w) + ' kg', `${p.sets} sets of ${e.hi} clean reps`], put: { lift: X().key(x.name), w: x.w, from: x.from } };
  },
  /* the next two also come only from FORGE's own rules (forge-rules.js), never from the coach */
  range(q) {
    const x = X().stuck(q.lift), e = X().lift(q.lift); if (!x || !e) return stop('That lift is not stuck any more.', ''); const r = window.forgeRules.range(e.lo, e.hi, X().hurts(e.name)); if (!r) return stop('A new rep range does not suit this lift.', ''); const p = U().liftPlan(e), w = window.forgeRules.load(Math.max(0, ...U().tops(U().history(e.name).slice(0, 3)).map(t => t.y)), Math.round((r[0] + r[1]) / 2), e.step, e.bar ? e.barKg : e.step);
    return { k: 'range', name: x.name, title: 'New rep range', sub: `${cap(X().spoken(x.name))}, until you change it back.`, a: [`${e.lo}–${e.hi} reps`, kg(x.from) + ' kg last time'], b: [`${r[0]}–${r[1]} reps`, `${p.sets} sets, about ${kg(w)} kg`], put: { lift: X().key(e.name), lo: r[0], hi: r[1] } };
  },
  sets(q) {
    const e = X().lift(q.lift), b = X().base(q.lift), d = q.d === 1 || q.d === -1 ? q.d : 0; if (!e || !b || !d) return stop('That lift is not in your plan.', ''); const n = e.sets + d, all = n - b.sets; if (n < 2 || n > 5 || Math.abs(all) > 2) return stop('That lift has enough changes already.', 'FORGE keeps every lift between 2 and 5 sets.');
    return { k: 'sets', name: e.name, title: d > 0 ? 'One more set' : 'One set less', sub: `${cap(X().spoken(e.name))}, every week until you change it back.`, a: [`${e.sets} sets`, `${e.lo}–${e.hi} reps`], b: [`${n} sets`, 'Same weight and reps'], note: q.why || '', put: { lift: X().key(e.name), d: all } };
  }
};
const MINE = ['reset', 'range', 'sets'];
function propose(q) { if (!q || typeof q !== 'object' || q.broken) return stop('The suggested change could not be read.', 'Ask again in other words.'); const f = Object.hasOwn(MAKE, q.do) && !MINE.includes(q.do) ? MAKE[q.do] : null; if (!f) return stop('That is not something the coach can change.', 'It can swap a lift, move a day, shorten today, log food or change the calorie target.'); try { return f(q); } catch (e) { console.warn('Change not understood:', e); return stop('The suggested change could not be read.', 'Ask again in other words.'); } }

/* ───────── apply and undo ───────── */
const log = () => { const l = D().get('coach_log', []); return Array.isArray(l) ? l.filter(x => x && x.id && x.k && x.was && x.put) : []; }, find = id => log().find(x => x.id === id), keep = x => D().put('coach_log', [...log().filter(y => y.id !== x.id), x].slice(-30));
const program = () => D().get('program', null) || {}, setIn = (box, k, v) => { const p = program(), o = { ...(p[box] && typeof p[box] === 'object' ? p[box] : {}) }; if (v == null) delete o[k]; else o[k] = v; D().put('program', { ...p, [box]: o }); };
const part = (box, k) => { const o = program()[box]; return o && typeof o === 'object' && o[k] || null; }, dayBit = (d, keys) => { const x = window.forgeDay.get(d); return Object.fromEntries(keys.map(k => [k, x[k] == null ? null : x[k]])); };
/* each writes the change and returns [what was there, what is there now], in a form that can be compared later */
const DO = {
  swap({ from, as }) { const was = part('swap', from), now = as ? { as, at: U().today() } : null; setIn('swap', from, now); return [was, now]; },
  move(put) { const mv = Date.now(), was = {}, now = {}; for (const d in put) { was[d] = dayBit(d, ['id', 'mv']); now[d] = { id: put[d], mv }; } window.forgeDay.set(now); return [was, now]; },
  short({ time }) { const d = U().today(), was = { [d]: dayBit(d, ['time', 'home']) }, now = { [d]: { time, home: null } }; window.forgeDay.set(now); return [was, now]; },
  food({ items }) { return [{}, { day: U().today(), ids: F().put(items) }]; },
  target({ d }) { return T().put(d); },
  reset({ lift, w, from }) { const was = part('resets', lift), now = { w, from, date: U().today() }; setIn('resets', lift, now); return [was, now]; },
  range({ lift, lo, hi }) { const was = part('range', lift), now = { lo, hi, at: U().today() }; setIn('range', lift, now); return [was, now]; },
  sets({ lift, d }) { const was = part('vol', lift), now = d ? { d, at: U().today() } : null; setIn('vol', lift, now); return [was, now]; }
};
const holds = { range: x => same(part('range', x.put.lift), x.now), sets: x => same(part('vol', x.put.lift), x.now), swap: x => same(part('swap', x.put.from), x.now), reset: x => same(part('resets', x.put.lift), x.now), target: x => T().is(x.now), food: x => F().has(x.now.day, x.now.ids) };
holds.move = holds.short = x => Object.keys(x.now).every(d => same(dayBit(d, Object.keys(x.now[d])), x.now[d]));
/* a day that has been trained keeps its workout, and food is only taken back on its own day */
const can = x => !x.undone && holds[x.k](x) && !(x.k === 'move' && Object.keys(x.now).some(d => d >= x.day && d < U().today() || X().doneOn(d))) && !(x.k === 'short' && (x.day !== U().today() || X().doneOn(x.day) || D().get('active', null))) && !(x.k === 'food' && x.day !== U().today());
function apply(c, extra) { const [was, now] = DO[c.k](c.put); const x = { id: D().uid(), k: c.k, day: U().today(), t: Date.now(), title: c.title, text: c.rows ? c.rows.map(r => `${r[0]}: ${r[2]}`).join(', ') : c.foods ? c.foods.map(f => f.n).join(', ') : `${c.a[0]} to ${c.b[0]}`, put: c.put, was: was || {}, none: !was, now, ...extra }; keep(x); X().refresh(); return x; }
function undo(id) {
  const x = find(id); if (!x || x.undone) return false; if (!can(x)) { U().toast('This has changed since, so it can’t be undone here'); return false; } const was = x.none ? null : x.was;
  if (x.k === 'swap') setIn('swap', x.put.from, was); if (x.k === 'reset') setIn('resets', x.put.lift, was); if (x.k === 'range') setIn('range', x.put.lift, was); if (x.k === 'sets') setIn('vol', x.put.lift, was); if (x.k === 'target') T().undo(x.now, was); if (x.k === 'food') F().take(x.now.day, x.now.ids); if (x.k === 'move' || x.k === 'short') window.forgeDay.set(was);
  keep({ ...x, undone: true }); X().refresh(); return true;
}

/* ───────── the card ───────── */
const two = (c, on) => `<div class="ac-ba"><div><span>${on ? 'Before' : 'Now'}</span><b>${esc(c.a[0])}</b><small>${esc(c.a[1])}</small></div><div><span>${on ? 'Now' : 'After'}</span><b>${esc(c.b[0])}</b><small>${esc(c.b[1])}</small></div></div>`;
/* m: { c: the checked change, id: its log entry once applied, no: turned down } */
function card(m, i) {
  const c = m.c; if (c.no) return `<section class="ac ac-no"><h2>FORGE blocked this change</h2><p><b>${esc(c.why)}</b> ${esc(c.limit)}</p></section>${c.near ? `<div class="co-m"><p>${esc(c.near.lead)}</p></div>${card({ ...m, c: c.near }, i)}` : ''}`;
  const x = m.id && find(m.id), on = !!(x && !x.undone);
  const mid = c.rows ? `<table class="ac-wk"><tr><td></td><th scope="col">${on ? 'Before' : 'Now'}</th><th scope="col">${on ? 'Now' : 'After'}</th></tr>${c.rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${esc(r[1])}</td><td class="n">${esc(r[2])}</td></tr>`).join('')}</table>` : (c.foods ? `<ul class="ac-ls">${c.foods.map(f => `<li><span>${esc(f.n)}<small>${esc(f.q)}</small></span><b>${n0(f.kcal)} kcal</b></li>`).join('')}</ul>` : '') + two(c, on) + (c.items ? `<ul class="ac-ls">${c.items.map(([t, s]) => `<li><span>${t}<small>${esc(s)}</small></span></li>`).join('')}</ul>` : '');
  const foot = on ? `<div class="ac-on"><p>${c.k === 'food' ? 'Added' : 'Applied'}</p>${can(x) ? `<button data-ac="undo" data-i="${i}" aria-label="Undo: ${esc(c.title)}">Undo</button>` : ''}</div>` : x ? '<div class="ac-on"><p>Undone</p></div>' : m.no ? '<div class="ac-on"><p>Left as it was.</p></div>' : `<div class="ac-rw"><button class="ap" data-ac="yes" data-i="${i}">${c.yes || 'Apply'}</button><button data-ac="no" data-i="${i}">${c.k === 'food' ? 'Edit' : m.wk ? 'Skip' : 'No thanks'}</button></div>`;
  return `<section class="ac" aria-label="${esc(c.title)}"><h2>${esc(c.title)}</h2>${c.sub ? `<p>${esc(c.sub)}</p>` : ''}${mid}${c.note ? `<p>${esc(c.note)}</p>` : ''}${foot}</section>`;
}
/* checked again on the tap: the plan, the food log or the date may have moved since the card was drawn */
function tap(m, redraw, extra) {
  if (m.id || m.busy) return; const c = m.c.no ? m.c.near : m.c, again = (MINE.includes(m.q.do) ? MAKE[m.q.do] : propose)(m.q), now = again.no ? again.near : again;
  if (!now || !same(now.put, c.put) || !same(now.a, c.a) || !same(now.b, c.b) || !same(now.rows, c.rows)) { m.c = again; redraw(); U().toast('Your plan changed since. Check it again.'); return; }
  m.id = apply(c, extra).id; redraw(); U().toast(c.k === 'food' ? `${n0(c.foods.reduce((s, f) => s + f.kcal, 0))} kcal added` : 'Done. You can undo it.');
}
/* changes that can still be taken back, for when the chat itself is gone */
const recent = () => log().filter(x => !x.undone && x.day >= X().dayAt(U().today(), -7) && can(x)).slice(-3).reverse();
const recentHtml = () => { const L = recent(); return L.length ? `<h2 class="fd-h">Recent changes</h2><ul class="ac-ls ac-re">${L.map(x => `<li><span>${esc(x.title)}<small>${esc(x.text)}</small></span><button data-ac="undolog" data-id="${esc(x.id)}" aria-label="Undo: ${esc(x.title)}, ${esc(x.text)}">Undo</button></li>`).join('')}</ul>` : ''; };
/* what the coach hears back: only the kind of change and how it ended. The minutes of an eased session would give away a low recovery score, so those stay here */
const told = m => { const c = m.c.no ? m.c.near : m.c, x = m.id && find(m.id), n = (c || { title: 'A change' }).title; return x ? `${n} (${x.k === 'short' ? x.put.time + ' minutes' : x.text}): ${x.undone ? 'applied, then undone' : 'applied'}` : m.c.no ? `${n}: blocked by FORGE’s limits` : `${n}: ${m.no ? 'he said no' : 'not answered yet'}`; };
window.forgeAct = { words, read, propose, make: q => MAKE[q.do](q), lift: n => X().spoken(n).toLowerCase().replace('barbell ', ''), card, tap, undo, find, recent, recentHtml, told, log, can, swapList: () => [...new Map(X().sessions().flatMap(s => s.ex).map(x => [X().key(x.own.name), x.own])).values()].map(e => { const L = X().allowed(e.name).slice(0, 2).map(q => q.name); return L.length ? `${e.name} -> ${L.join(' or ')}` : ''; }).filter(Boolean).join('; '), saved: (m, ids, items) => { const x = { id: D().uid(), k: 'food', day: U().today(), t: Date.now(), title: 'Log food', text: items.map(f => f.n).join(', '), put: { items }, was: {}, now: { day: U().today(), ids } }; keep(x); m.id = x.id; const e = U().eatenNow(), s = items.reduce((t, f) => ({ k: t.k + f.kcal, p: t.p + f.p }), { k: 0, p: 0 }); m.c = { ...m.c, foods: items, a: [n0(e.cal - s.k) + ' kcal', `${n0(e.pro - s.p)} g protein today`], b: [n0(e.cal) + ' kcal', `${n0(e.pro)} g protein today`] }; X().refresh(); } };
})();
