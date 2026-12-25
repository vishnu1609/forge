/* Weekly report, Monday to Sunday: weight, strength, food, sleep, and the one thing worth fixing next. Worked out on this device only. */
(function () {
'use strict';
const U = () => window.forgeUI, $ = s => document.querySelector(s), read = (k, d) => { try { return JSON.parse(localStorage.getItem('forge_' + k)) || d; } catch { return d; } };
const avg = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : null, num = v => Math.round(v).toLocaleString('en-US'), hm = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
const signed = (v, u) => { const r = Math.round(v * 10) / 10; return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r) + u; };
const WAY = ['down', 'down', 'hold', 'down', 'down', 'up', 'hold'];

/* on a Sunday it is this week, on any other day the last full one */
function dates() {
  const { iso, parse, today } = U(), t = parse(today()), back = t.getDay(), at = n => iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - back + n));
  return { to: at(0), from: at(-6), before: at(-13), end: at(-7), sunday: back === 0 };
}
function build() {
  const u = U(), D = dates(), now = u.today(), inWeek = d => d >= D.from && d <= D.to, L = read('workout', []).filter(l => l && l.date), days = new Set(L.filter(l => inWeek(l.date)).map(l => l.date)).size;
  const first = L.reduce((m, l) => l.date < m ? l.date : m, '9'), phase = u.phaseOn(D), N = window.forgeTune.target(phase, D.to < now ? D.to : now), way = WAY[phase];
  const W = u.bodyLog('weight'), a = W.filter(p => inWeek(p.date)).map(p => p.y), b = W.filter(p => p.date >= D.before && p.date <= D.end).map(p => p.y), change = a.length && b.length ? avg(a) - avg(b) : null;
  /* best set of the week against the last time before it */
  const lifts = [...new Set(L.filter(l => inWeek(l.date)).map(l => l.exercise))].map(name => { const h = u.history(name), top = x => Math.max(...x.sets.map(s => u.e1rm(s.w, s.r))), wk = h.filter(x => inWeek(x.date)), old = h.filter(x => x.date < D.from); if (!wk.length || !old.length || u.metres(name)) return null; const n = Math.max(...wk.map(top)), was = top(old[0]); const set = l => l.reduce((m, s) => !m || u.e1rm(s.w, s.r) > u.e1rm(m.w, m.r) ? s : m, null); return was > 0 ? { name, d: n - was, was: set(old[0].sets), now: set(wk.flatMap(x => x.sets)), best: n > Math.max(...old.map(top)) + .05 } : null; }).filter(Boolean);
  const up = lifts.filter(x => x.d > .05).sort((x, y) => y.d - x.d), down = lifts.filter(x => x.d < -.05).sort((x, y) => x.d - y.d);
  /* the day still running would always look low */
  const F = read('fuel', {}), food = Object.keys(F).filter(d => inWeek(d) && d < now).map(d => ({ day: d, water: 0, ...F[d], meals: (F[d] && F[d].meals) || [] })).filter(d => d.meals.length || window.forgeFood.list(d).length).map(d => u.eatenToday(window.forgeTune.target(phase, d.day), d));
  const cal = avg(food.map(f => f.cal)), pro = avg(food.map(f => f.pro));
  const T = read('whoop_days', {}), pickDays = k => Object.keys(T[k] || {}).filter(inWeek).map(d => T[k][d]), slept = pickDays('slept'), need = avg(pickDays('need')), rec = avg(pickDays('rec')), sleep = avg(slept);
  const r = { D, days, started: first < D.from, a, b, change, way, lifts, up, down, food: food.length, cal, pro, N, sleep, nights: slept.length, each: slept, need, rec };
  r.empty = !days && !a.length && !food.length && !slept.length; r.fix = r.empty ? null : fix(r); return r;
}
/* the biggest gap wins. Averages need at least four days behind them. */
function fix(r) {
  const c = [], put = (gap, t, s) => c.push({ gap, t, s }), { N } = r;
  if (r.started && r.days <= 3) put((5 - r.days) / 5, 'Train more often', `You trained ${r.days} of 5 days. Aim for ${r.days + 1} next week, even if one is short.`);
  if (r.food >= 4 && r.pro < N.protein * .85) put(1 - r.pro / N.protein, 'Eat more protein', `You logged ${num(r.pro)} g a day and need ${N.protein} g. Cooked chicken breast has about 30 g per 100 g. If you ate more than you ticked, tick every meal.`);
  if (r.food >= 4 && r.way !== 'up' && r.cal > N.cal * 1.08) put(r.cal / N.cal - 1, 'Bring calories down', `You logged ${num(r.cal)} kcal a day, ${num(r.cal - N.cal)} over target. Cut the extras first and keep the protein.`);
  if (r.nights >= 4) { const goal = r.need || 7.5; if (r.sleep < goal * .87) put(1 - r.sleep / goal, 'Sleep more', `You slept ${hm(r.sleep)} a night and needed ${hm(goal)}. Go to bed ${Math.min(60, Math.max(15, Math.round((goal - r.sleep) * 4) * 15))} minutes earlier.`); }
  if (c.length) return c.sort((x, y) => y.gap - x.gap)[0];
  const sure = r.a.length > 1 && r.b.length > 1, pc = sure ? r.change / avg(r.b) * 100 : 0;
  if (sure && r.way === 'down' && pc < -1.2) return { t: 'Slow the weight loss', s: `You lost ${Math.abs(r.change).toFixed(1)} kg in a week. That fast can cost muscle, so eat your full target every day.` };
  if (sure && r.way === 'down' && pc > .2) return { t: 'Get the weight moving down', s: 'Your average went up this week. One week can be water. Hit your calories every day and check again next Sunday.' };
  if (sure && r.way === 'up' && pc < -.2) return { t: 'Eat a little more', s: 'You are meant to be gaining now, and your average went down.' };
  const act = change(r); if (act) return act;
  if (r.down.length >= 3 && r.down.length > r.up.length) return { t: 'Win your strength back', s: `${r.down.length} lifts went down. Rest fully between sets and match your last numbers before adding weight.` };
  if (r.food < 4) return { t: 'Log your food', s: `Food was logged on ${r.food} ${r.food === 1 ? 'day' : 'days'}. Four or more give you real averages.` };
  if (r.a.length < 2) return { t: 'Weigh in more often', s: 'Two or three mornings a week show the real trend.' };
  return { t: 'Nothing to fix', s: 'Good week. Do the same again.', ok: true };
}
/* a change FORGE can make itself: a calorie step the weight trend asks for, or a stuck lift 10% lighter once. What he chose for this week stays */
function change(r) {
  const A = window.forgeAct, L = A.log().filter(x => x.wk === r.D.to).pop(), T = m => { const c = m.c; return { t: c.k === 'reset' ? `Go lighter on ${A.lift(c.name)} once` : c.k === 'range' ? `New reps for ${A.lift(c.name)}` : c.k === 'swap' ? `Swap ${c.a[0]}` : c.k === 'sets' ? `${c.title} of ${A.lift(c.name)}` : `Move calories to ${c.b[0]}`, s: c.sub || c.note, m }; };
  if (L && L.c) return T({ q: L.q, c: L.c, id: L.id, wk: r.D.to }); if (read('review_skip', '') === r.D.to || r.D.to < U().act.dayAt(U().today(), -6)) return null;
  const t = window.forgeTune.check(), make = q => { const c = A.make(q); return c.no ? null : T({ q, c, wk: r.D.to }); }; if (t.s === 'ask') { const m = make({ do: 'target', kcal: t.N.cal - t.d + t.next }); if (m) return m; }
  const S = stalled()[0], q = S && (S.fix.k === 'swap' ? { do: 'swap', from: S.name, to: S.alt } : { do: S.fix.k, lift: S.name }); if (q) { const m = make(q) || make({ do: 'reset', lift: S.name }); if (m) return m; }
  const v = window.forgeTips.pick(); return v ? make(v) : null;
}
const stalled = since => [...new Set(read('workout', []).filter(l => l && l.date).map(l => l.exercise))].map(n => U().act.stuck(n, since)).filter(Boolean).sort((a, b) => b.weeks - a.weeks);
const cell = (t, v, s) => `<div><dt>${t}</dt><dd>${v}</dd><p>${s}</p></div>`;
function full(r) {
  const { esc, kg } = U(), { N } = r;
  const wt = r.a.length ? r.change == null ? [kg(Math.round(avg(r.a) * 10) / 10) + ' kg', 'Average. Next week shows the change.'] : [signed(r.change, ' kg'), `Average ${kg(Math.round(avg(r.a) * 10) / 10)} kg, against the week before`] : ['–', 'No weigh-ins'];
  const st = r.lifts.length ? [r.up.length + ' up', `${r.down.length} down, ${r.lifts.length - r.up.length - r.down.length} the same`] : ['–', r.days ? 'Needs a second week to compare' : 'No lifts logged'];
  const fd = r.food ? [num(r.pro) + ' g', `of ${N.protein} g protein a day. ${num(r.cal)} of ${num(N.cal)} kcal, ${r.food} ${r.food === 1 ? 'day' : 'days'} logged`] : ['–', 'No food logged'];
  const sl = r.nights ? [hm(r.sleep), `a night${r.need ? `, needed ${hm(r.need)}` : ''}${r.rec == null ? '' : `. Recovery ${Math.round(r.rec)}%`}`] : ['–', 'No sleep from WHOOP for this week'];
  const row = x => `<li><span>${esc(x.name)}${x.best ? '<i>New best</i>' : ''}</span><b>${signed(x.d, ' kg')}</b></li>`, moved = [...r.up.slice(0, 3), ...r.down.slice(0, 2)];
  return `<dl class="wk-grid">${cell('Trained', `${r.days} of 5`, 'days')}${cell('Weight', ...wt)}${cell('Strength', ...st)}${cell('Food', ...fd)}${cell('Sleep', ...sl)}</dl>${moved.length ? `<h3 class="wk-h">Estimated 1-rep max</h3><ul class="fx-recs">${moved.map(row).join('')}</ul>` : ''}`;
}
function render() {
  if (!U()) return; const { shortDate } = U(), day = new Date().getDay(), T = $('#fxReportToday'), G = $('#fxReport'), v = U().view(); if (v !== 'today' && v !== 'progress') return;
  renderMonth(); const r = build(), side = `${shortDate(r.D.from)} to ${shortDate(r.D.to)}`, top = `<div class="fx-cardhead"><h2>Week report</h2><span>${side}</span></div>`, tip = r.fix && `<div class="wk-fix ${r.fix.ok ? 'ok' : ''}"><span>${r.fix.ok ? 'This week' : 'Fix this next'}</span><b>${r.fix.t}</b><p>${r.fix.s}</p></div>`;
  T.hidden = r.empty || day > 1; T.innerHTML = T.hidden ? '' : `${top}${tip}<div class="fx-row wk-row"><button class="fx-go" data-review>Open review</button><button class="fx-quiet" data-go="progress">Full report</button></div>`;
  G.innerHTML = r.empty ? `${top}<p class="fx-note">Nothing logged that week. Your next report is ready on Sunday.</p>` : top + tip + '<div class="fx-row wk-row"><button class="fx-go" data-story>Play my week</button><button class="fx-quiet" data-sharewk>Share</button></div><button class="fx-text" data-review>What worked and what stalled</button>' + full(r);
}
/* ───────── Sunday review: what worked, what stalled, one change ───────── */
let mine = null;
function review() {
  const u = U(), r = build(), { esc, kg } = u, sp = n => u.act.named(n), set = s => `${s.w ? kg(s.w) + ' kg' : 'Bodyweight'} × ${s.r}`, li = (t, s, b) => `<li><span>${esc(t)}<small>${esc(s)}</small></span><b>${esc(b)}</b></li>`, good = [], bad = [], { N } = r, k = v => signed(v, ' kg'), wt = r.a.length > 1 && r.b.length > 1 && r.way !== 'hold', right = wt && (r.way === 'down' ? r.change < -.05 : r.change > .05), day = d => u.parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), one = r.D.from.slice(0, 7) === r.D.to.slice(0, 7);
  r.up.slice(0, 3).forEach(x => good.push(li(sp(x.name), `${set(x.was)} to ${set(x.now)}`, k(x.d) + ' max')));
  const food = `${r.food} of ${r.D.sunday && u.today() === r.D.to ? 6 : 7} days logged, target ${N.protein} g`, pro = r.food >= 4 && li('Protein', food, num(r.pro) + ' g a day'); if (pro) (r.pro >= N.protein * .9 ? good : bad).push(pro);
  if (wt) (right ? good : bad).push(li('Weight', `Average ${kg(Math.round(avg(r.b) * 10) / 10)} kg to ${kg(Math.round(avg(r.a) * 10) / 10)} kg`, k(r.change)));
  const slow = stalled(r.D.to); slow.slice(0, 2).forEach(x => { const h = u.history(x.name), top = y => Math.max(...y.sets.map(s => s.w)); let n = 0; while (n < h.length && top(h[n]) === x.from) n++; bad.push(li(sp(x.name), n > 1 ? `${kg(x.from)} kg on your last ${n} sessions` : `No new best in ${x.v.length - 1 - x.i} sessions`, x.weeks + ' weeks')); });
  r.down.filter(x => !slow.some(s => s.name === x.name)).slice(0, 2).forEach(x => bad.push(li(sp(x.name), `${set(x.was)} to ${set(x.now)}`, k(x.d) + ' max')));
  const none = t => `<p class="fx-note">${t}</p>`, thin = !r.lifts.length && r.food < 4; mine = r.fix && r.fix.m || null;
  return `<div class="sr"><h1>Your week</h1><p>${one ? +r.D.from.slice(8) : day(r.D.from)} to ${day(r.D.to)}. ${r.days} of 5 days trained.</p>${r.empty ? none('Nothing was logged this week, so there is nothing to review. Log a workout and FORGE has something to go on.') : `<h2>What worked</h2>${good.length ? `<ul class="ac-ls">${good.slice(0, 4).join('')}</ul>` : none(thin ? 'Too little to compare yet. FORGE needs the same lift in two different weeks, or four days of food.' : 'No clear win this week.')}<h2>What stalled</h2>${bad.length ? `<ul class="ac-ls">${bad.slice(0, 3).join('')}</ul>` : none(thin ? 'Too early to tell.' : 'Nothing stalled.')}${mine ? window.forgeAct.card({ ...mine, c: { ...mine.c, title: 'One change for next week' } }, 0) : r.fix ? `<section class="ac"><h2>${r.fix.ok ? 'Nothing to change' : 'One change for next week'}</h2><p>${r.fix.ok ? esc(r.fix.s) : `<b>${r.fix.t}.</b> ${r.fix.s}`}</p></section>` : ''}`}<div class="fx-row wk-row">${r.empty ? '' : '<button class="fx-quiet" data-story>Play my week</button>'}</div></div>`;
}
const openReview = () => U().openSheet(review(), { title: 'Sunday review', kind: 'upper' });
function answer(b) {
  if (!mine) return; const A = window.forgeAct, k = b.dataset.ac, wk = mine.wk, redraw = () => { const s = $('#fxSheet .sr'), y = $('#fxSheet').scrollTop; if (!s) return; s.outerHTML = review(); $('#fxSheet').scrollTop = y; const e = $('.sr [data-ac]') || $('.sr .ac'); if (e) { if (!e.matches('button')) e.tabIndex = -1; e.focus({ preventScroll: true }); } };
  if (k === 'yes') A.tap(mine, redraw, { wk, c: mine.c, q: mine.q }); if (k === 'undo') { if (A.undo(mine.id)) U().toast('Undone'); redraw(); } if (k === 'no') { window.forgeStore.put('review_skip', wk); redraw(); U().toast('Left as it was'); render(); }
}
/* ───────── the month ───────── */
const monthName = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), MO = /^\d{4}-\d\d-\d\d$/;
let chosen = '';
function months() { const t = U().today(), s = new Set(); [...read('workout', []), ...read('body', [])].forEach(l => { if (l && MO.test(l.date) && l.date <= t) s.add(l.date.slice(0, 7)); }); return [...s].sort().reverse(); }
/* the last full month, or this one while it is all there is or on its last day */
function month(m) {
  const u = U(), t = u.today(), all = months(), cur = t.slice(0, 7), size = (y => new Date(+y.slice(0, 4), +y.slice(5), 0).getDate()); const lifted = new Set(read('workout', []).map(l => l && MO.test(l.date) ? l.date.slice(0, 7) : '')), done = all.filter(x => lifted.has(x)), pick = done.length ? done : all; m = m || (pick[0] === cur && +t.slice(8) < size(cur) && pick[1]) || pick[0]; if (!m) return { empty: true };
  const D = { from: m + '-01', to: m + '-' + String(size(m)).padStart(2, '0') }, part = m === cur && t < D.to, last = part ? t : D.to, inM = d => d >= D.from && d <= last, L = read('workout', []).filter(l => l && l.date && inM(l.date)), on = [...new Set(L.map(l => l.date))].sort();
  const reps = l => String(l.reps || '').split(',').map(Number).filter(n => n > 0); let volume = 0, sets = 0; L.forEach(l => { const R = reps(l); sets += R.length || +l.sets || 0; if (!u.metres(l.exercise)) volume += (+l.weight || 0) * R.reduce((a, b) => a + b, 0); });
  const top = x => Math.max(...x.sets.map(s => u.e1rm(s.w, s.r))), up = [...new Set(L.map(l => l.exercise))].map(name => { if (u.metres(name)) return null; const h = u.history(name), a = h.filter(x => inM(x.date)).map(top), b = h.filter(x => x.date < D.from).map(top), first = h.filter(x => inM(x.date)).sort((x, y) => x.date.localeCompare(y.date)); if (!a.length) return null; const was = b.length ? Math.max(...b) : first.length > 1 ? top(first[0]) : 0; return was > 0 ? { name, d: Math.max(...a) - was } : null; }).filter(x => x && x.d > .05).sort((x, y) => y.d - x.d);
  const W = u.bodyLog('weight').filter(p => inM(p.date)), wide = W.length >= 4 && (u.parse(W[W.length - 1].date) - u.parse(W[0].date)) / 864e5 >= 14, n = Math.min(3, Math.floor(W.length / 2)), change = wide ? avg(W.slice(-n).map(p => p.y)) - avg(W.slice(0, n).map(p => p.y)) : null;
  const ph = u.phaseOn({ from: D.from, to: last, sunday: true }), N = window.forgeTune.target(ph, last), F = read('fuel', {}), food = Object.keys(F).filter(d => inM(d) && d < t).map(d => ({ day: d, water: 0, ...F[d], meals: (F[d] && F[d].meals) || [] })).filter(d => d.meals.length || window.forgeFood.list(d).length).map(d => u.eatenToday(window.forgeTune.target(ph, d.day), d)), T = read('whoop_days', {}), slept = Object.keys(T.slept || {}).filter(inM).map(d => T.slept[d]);
  const weeks = (u.parse(last) - u.parse(D.from)) / 6048e5 + 1 / 7, each = on.length / weeks, pro = avg(food.map(f => f.pro)), sleep = avg(slept);
  const r = { m, title: monthName(m), D, last, part, size: size(m), on, volume, sets, up, W, change, food: food.length, pro, protein: N.protein, sleep, nights: slept.length }; r.empty = !on.length && !W.length;
  r.fix = each < 3.5 ? { t: 'Train more often', s: `You averaged ${each.toFixed(1)} workouts a week. Aim for one more each week.` } : r.nights >= 8 && sleep < 6.5 ? { t: 'Sleep more', s: `You averaged ${hm(sleep)} a night. Start with 30 minutes earlier to bed.` } : r.food < 10 ? { t: 'Log more food', s: `You logged food on ${r.food} ${r.food === 1 ? 'day' : 'days'}. Ten or more shows how you really eat.` } : null; return r;
}
function monthSlides(r) {
  const { esc, kg, gname, muscles, shortDate } = U(), ex = n => (window.forgeEx || {})[n.toLowerCase()] || {}, out = [], put = (kind, cls, html) => out.push({ kind, cls, html }), lead = (U().parse(r.D.from).getDay() + 6) % 7, name = r.title.split(' ')[0];
  put('rest', 'cover', `<i class="st-cat" aria-hidden="true"></i><div><p>${r.part ? 'So far, to ' + shortDate(r.last) : r.title}</p><h1>${name}</h1><div class="st-month" role="img" aria-label="${r.on.length} workout days">${'<s></s>'.repeat(lead)}${Array.from({ length: r.size }, (_, i) => `<i class="${r.on.includes(r.m + '-' + String(i + 1).padStart(2, '0')) ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div><p><b>${r.on.length}</b> ${r.on.length === 1 ? 'day' : 'days'} trained</p></div>`);
  if (r.volume) put('upper', 'load', `<i class="st-cat" aria-hidden="true"></i><div><p>You lifted</p><h1 data-count>${num(r.volume)}<small>kg</small></h1><p>Across ${r.sets} sets. Every rep added together.</p></div>`);
  if (r.up.length) { const b = r.up[0]; put(ex(b.name).kind || 'upper', 'lift', `<div class="fx-stage" data-demo="${esc(b.name)}" data-quiet></div><div><p>Biggest gain</p><h1 data-count>${signed(b.d, '')}<small>kg</small></h1><p><b>${esc(b.name)}</b><br>Estimated 1-rep max. ${r.up.length === 1 ? 'One lift went up.' : r.up.length + ' lifts went up.'}</p></div>`); }
  const m = muscles(r.D.from, r.last), top = Object.keys(m).filter(g => gname(g)).sort((x, y) => m[y] - m[x]); if (top.length) put('upper', 'body', `<div class="fx-stage" data-demo="idle" data-quiet data-pad="1"></div><div><p>You trained most</p><h1>${gname(top[0])}</h1><p>${top.length > 1 ? 'Then ' + top.slice(1, 3).map(g => gname(g).toLowerCase()).join(' and ') + '.' : ''}</p></div>`);
  if (r.W.length) put('rest', 'weight', `${line(r.W)}<div><p>Body weight</p><h1 data-count>${r.change == null ? kg(r.W[r.W.length - 1].y) : signed(r.change, '')}<small>kg</small></h1><p>${r.change == null ? 'Your latest weigh-in. A few more across the month show the change.' : 'Last weigh-ins against the first ones, averaged.'}</p></div>`);
  if (r.food >= 4) put('lower', 'food', `<svg viewBox="0 0 220 220" aria-hidden="true"><circle class="tr" cx="110" cy="110" r="96"/><circle class="ar" pathLength="1" cx="110" cy="110" r="96" transform="rotate(-90 110 110)" style="--v:${Math.min(1, r.pro / r.protein).toFixed(3)}"/></svg><div><p>Protein a day</p><h1 data-count>${num(r.pro)}<small>g</small></h1><p>Target ${r.protein} g, on the ${r.food} days you logged.</p></div>`);
  if (r.nights >= 4) put('rest', 'sleepm', `<i class="st-cat" aria-hidden="true"></i><div><p>Sleep a night</p><h1>${hm(r.sleep)}</h1><p>Average of ${r.nights} nights.</p></div>`);
  put('upper', 'end', `<i class="st-cat" aria-hidden="true"></i><div><p>${r.fix ? r.part ? 'For the rest of the month' : 'For next month' : name}</p><h1>${r.fix ? r.fix.t : 'Strong month'}</h1><p>${r.fix ? r.fix.s : 'Do the same again.'}</p><div class="st-end"><button class="fx-go" data-sheet="close">Done</button>${r.on.length ? '<button class="fx-quiet" data-sharemo>Share</button>' : ''}</div></div>`);
  deck.lit = Object.fromEntries(top.map(g => [g, Math.min(1, .25 + .75 * m[g] / m[top[0]])])); return out;
}
function renderMonth() {
  const el = $('#fxMonth'), all = months(); if (!el) return; if (!all.includes(chosen)) chosen = ''; const r = month(chosen); el.hidden = r.empty; if (r.empty) return;
  el.innerHTML = `<div class="fx-cardhead"><h2>Month recap</h2>${all.length > 1 ? `<select id="fxMonthPick" aria-label="Choose a month">${all.map(m => `<option value="${m}" ${m === r.m ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select>` : `<span>${r.title}</span>`}</div><p class="mo-line"><b>${r.on.length}</b> ${r.on.length === 1 ? 'day' : 'days'} trained<b>${num(r.volume)}</b> kg lifted<b>${r.up.length}</b> ${r.up.length === 1 ? 'lift' : 'lifts'} up</p><div class="fx-row wk-row"><button class="fx-go" data-storym>Play ${r.title.split(' ')[0]}</button>${r.on.length ? '<button class="fx-quiet" data-sharemo>Share</button>' : ''}</div>`;
}
const line = P0 => { const { kg } = U(), P = P0.slice(-31), ys = P.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), s = Math.max(1, hi - lo), X = i => 14 + i / Math.max(1, P.length - 1) * 332, Y = v => 22 + (hi - v) / s * 150; return P.length > 1 ? `<svg viewBox="0 0 360 200" role="img" aria-label="Weight from ${kg(ys[0])} to ${kg(ys[ys.length - 1])} kg"><path class="ln" pathLength="1" d="${P.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('')}"/>${P.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.y)}" r="${i === P.length - 1 ? 8 : 3.5}" style="--i:${i / P.length}"/>`).join('')}</svg>` : ''; };
/* ───────── the week as a story: one thing on screen at a time, tap to go on ───────── */
let deck = [], at = 0;
function slides(r) {
  const { esc, kg, shortDate, gname, muscles, bodyLog } = U(), ex = n => (window.forgeEx || {})[n.toLowerCase()] || {}, { N } = r, out = [], put = (kind, cls, html) => out.push({ kind, cls, html });
  put('rest', 'cover', `<i class="st-cat" aria-hidden="true"></i><div><p>${shortDate(r.D.from)} to ${shortDate(r.D.to)}</p><h1>Your week</h1><div class="st-days" role="img" aria-label="${r.days} of 5 workouts">${[0, 1, 2, 3, 4].map(i => `<i class="${i < r.days ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div><p><b>${r.days} of 5</b> workouts done</p></div>`);
  if (r.a.length) {
    put('rest', 'weight', `${line(bodyLog('weight').filter(p => p.date <= r.D.to).slice(-14))}<div><p>Body weight</p><h1 data-count>${r.change == null ? kg(Math.round(avg(r.a) * 10) / 10) : signed(r.change, '')}<small>kg</small></h1><p>${r.change == null ? 'Your average this week.' : `Your average is ${kg(Math.round(avg(r.a) * 10) / 10)} kg, against the week before.`}</p></div>`);
  }
  if (r.up.length) { const b = r.up[0]; put(ex(b.name).kind || 'upper', 'lift', `<div class="fx-stage" data-demo="${esc(b.name)}" data-quiet></div><div><p>${b.best ? 'New best' : 'Strongest gain'}</p><h1 data-count>${signed(b.d, '')}<small>kg</small></h1><p><b>${esc(b.name)}</b><br>Estimated 1-rep max. ${r.up.length === 1 ? 'One lift went up.' : r.up.length + ' lifts went up.'}</p></div>`); }
  const m = muscles(r.D.from, r.D.to), top = Object.keys(m).filter(g => gname(g)).sort((x, y) => m[y] - m[x]);
  if (top.length) put('upper', 'body', `<div class="fx-stage" data-demo="idle" data-quiet data-pad="1"></div><div><p>You trained most</p><h1>${gname(top[0])}</h1><p>${top.length > 1 ? 'Then ' + top.slice(1, 3).map(g => gname(g).toLowerCase()).join(' and ') + '.' : ''}</p></div>`);
  if (r.food) put('lower', 'food', `<svg viewBox="0 0 220 220" aria-hidden="true"><circle class="tr" cx="110" cy="110" r="96"/><circle class="ar" pathLength="1" cx="110" cy="110" r="96" transform="rotate(-90 110 110)" style="--v:${Math.min(1, r.pro / N.protein).toFixed(3)}"/></svg><div><p>Protein a day</p><h1 data-count>${num(r.pro)}<small>g</small></h1><p>Target ${N.protein} g. You logged ${num(r.cal)} of ${num(N.cal)} kcal, on ${r.food} ${r.food === 1 ? 'day' : 'days'}.</p></div>`);
  if (r.nights) put('rest', 'sleep', `<div class="st-nights" aria-hidden="true">${r.each.map((h, i) => `<i style="--h:${Math.min(1, h / 10).toFixed(2)};--i:${i}"></i>`).join('')}</div><div><p>Sleep a night</p><h1>${hm(r.sleep)}</h1><p>${r.need ? `You needed ${hm(r.need)}. ` : ''}${r.rec == null ? '' : `Average recovery ${Math.round(r.rec)}%.`}</p></div>`);
  if (r.fix) put('upper', 'end', `<i class="st-cat" aria-hidden="true"></i><div><p>${r.fix.ok ? 'This week' : 'One thing to fix'}</p><h1>${r.fix.t}</h1><p>${r.fix.s}</p><div class="st-end"><button class="fx-go" data-sheet="close">Done</button><button class="fx-quiet" data-sharewk>Share</button></div></div>`);
  deck.lit = Object.fromEntries(top.map(g => [g, Math.min(1, .25 + .75 * m[g] / m[top[0]])])); return out;
}
function showCard(i) {
  const box = $('.st'); if (!box) return; at = Math.max(0, Math.min(deck.length - 1, i)); const c = deck[at], calm = matchMedia('(prefers-reduced-motion: reduce)').matches; box.dataset.kind = c.kind;
  $('.st-seg', box).innerHTML = deck.map((_, k) => `<i class="${k <= at ? 'on' : ''}"></i>`).join(''); const s = $('.st-card', box); s.className = 'st-card ' + c.cls; s.innerHTML = c.html; void s.offsetWidth; s.classList.add('go');
  $('[data-step-to="-1"]', box).disabled = !at; $('[data-step-to="1"]', box).hidden = at === deck.length - 1;
  const st = s.querySelector('.fx-stage'); if (st && c.cls === 'body') { st.forgeLit = deck.lit; st.forgeMap = { sel: null, tap() {} }; } if (window.forgeMotion) window.forgeMotion.scan();
  const n = s.querySelector('[data-count]'), t = n && n.firstChild; if (t && !calm) { const full = t.nodeValue, q = full.match(/^(\D*)([\d.,]+)$/); if (q) { const to = parseFloat(q[2].replace(/,/g, '')), dp = (q[2].split('.')[1] || '').length, t0 = performance.now(); const step = now => { if (!t.isConnected) return; const k = Math.min(1, (now - t0) / 1100); t.nodeValue = k === 1 ? full : q[1] + (to * (1 - Math.pow(1 - k, 4))).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }
}
function play(mo) {
  const r = mo ? month(chosen) : build(); if (r.empty) return; deck = []; deck = Object.assign(mo ? monthSlides(r) : slides(r), { lit: deck.lit }); if (window.forgeMotion && window.forgeMotion.claws) window.forgeMotion.claws('#1dacd6');
  U().openSheet('<div class="st"><div class="st-seg" aria-hidden="true"></div><div class="st-card" aria-live="polite"></div><button class="st-go l" data-step-to="-1" aria-label="Back"></button><button class="st-go r" data-step-to="1" aria-label="Next"></button></div>', { title: '', kind: 'upper' }); showCard(0);
}
document.addEventListener('click', e => { if (e.target.closest('[data-review]')) return openReview(); const ac = e.target.closest('.sr [data-ac]'); if (ac) return answer(ac); if (e.target.closest('[data-story]')) return play(); if (e.target.closest('[data-storym]')) return play(true); if (e.target.closest('[data-sharemo]')) return window.forgeShare.month(month(chosen)); const b = e.target.closest('[data-step-to]'); if (b) showCard(at + +b.dataset.stepTo); });
document.addEventListener('keydown', e => { if ($('.st') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) showCard(at + (e.key === 'ArrowRight' ? 1 : -1)); });
document.addEventListener('change', e => { if (e.target.id === 'fxMonthPick') { chosen = e.target.value; renderMonth(); } });
window.addEventListener('forge:history', render);
window.forgeWeek = { render, build, month };
})();
