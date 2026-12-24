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
  const first = L.reduce((m, l) => l.date < m ? l.date : m, '9'), phase = u.phaseOn(D), N = window.forgeAPI.NUTRITION['p' + (phase + 1)], way = WAY[phase];
  const W = u.bodyLog('weight'), a = W.filter(p => inWeek(p.date)).map(p => p.y), b = W.filter(p => p.date >= D.before && p.date <= D.end).map(p => p.y), change = a.length && b.length ? avg(a) - avg(b) : null;
  /* best set of the week against the last time before it */
  const lifts = [...new Set(L.filter(l => inWeek(l.date)).map(l => l.exercise))].map(name => { const h = u.history(name), top = x => Math.max(...x.sets.map(s => u.e1rm(s.w, s.r))), wk = h.filter(x => inWeek(x.date)), old = h.filter(x => x.date < D.from); if (!wk.length || !old.length || u.metres(name)) return null; const n = Math.max(...wk.map(top)), was = top(old[0]); return was > 0 ? { name, d: n - was, best: n > Math.max(...old.map(top)) + .05 } : null; }).filter(Boolean);
  const up = lifts.filter(x => x.d > .05).sort((x, y) => y.d - x.d), down = lifts.filter(x => x.d < -.05).sort((x, y) => x.d - y.d);
  /* the day still running would always look low */
  const F = read('fuel', {}), food = Object.keys(F).filter(d => inWeek(d) && d < now).map(d => ({ water: 0, ...F[d], meals: (F[d] && F[d].meals) || [] })).filter(d => d.meals.length || window.forgeFood.list(d).length).map(d => u.eatenToday(N, d));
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
  if (r.down.length >= 3 && r.down.length > r.up.length) return { t: 'Win your strength back', s: `${r.down.length} lifts went down. Rest fully between sets and match your last numbers before adding weight.` };
  if (r.food < 4) return { t: 'Log your food', s: `Food was logged on ${r.food} ${r.food === 1 ? 'day' : 'days'}. Four or more give you real averages.` };
  if (r.a.length < 2) return { t: 'Weigh in more often', s: 'Two or three mornings a week show the real trend.' };
  return { t: 'Nothing to fix', s: 'Good week. Do the same again.', ok: true };
}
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
  const r = build(), side = `${shortDate(r.D.from)} to ${shortDate(r.D.to)}`, top = `<div class="fx-cardhead"><h2>Week report</h2><span>${side}</span></div>`, tip = r.fix && `<div class="wk-fix ${r.fix.ok ? 'ok' : ''}"><span>${r.fix.ok ? 'This week' : 'Fix this next'}</span><b>${r.fix.t}</b><p>${r.fix.s}</p></div>`;
  T.hidden = r.empty || day > 1; T.innerHTML = T.hidden ? '' : `${top}${tip}<div class="fx-row wk-row"><button class="fx-go" data-story>Play my week</button><button class="fx-quiet" data-go="progress">Full report</button></div>`;
  G.innerHTML = r.empty ? `${top}<p class="fx-note">Nothing logged that week. Your next report is ready on Sunday.</p>` : top + tip + '<div class="fx-row wk-row"><button class="fx-go" data-story>Play my week</button></div>' + full(r);
}
/* ───────── the week as a story: one thing on screen at a time, tap to go on ───────── */
let deck = [], at = 0;
function slides(r) {
  const { esc, kg, shortDate, gname, muscles, bodyLog } = U(), ex = n => (window.forgeEx || {})[n.toLowerCase()] || {}, { N } = r, out = [], put = (kind, cls, html) => out.push({ kind, cls, html });
  put('rest', 'cover', `<i class="st-cat" aria-hidden="true"></i><div><p>${shortDate(r.D.from)} to ${shortDate(r.D.to)}</p><h1>Your week</h1><div class="st-days" role="img" aria-label="${r.days} of 5 workouts">${[0, 1, 2, 3, 4].map(i => `<i class="${i < r.days ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div><p><b>${r.days} of 5</b> workouts done</p></div>`);
  if (r.a.length) {
    const P = bodyLog('weight').filter(p => p.date <= r.D.to).slice(-14), ys = P.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), s = Math.max(1, hi - lo), X = i => 14 + i / Math.max(1, P.length - 1) * 332, Y = v => 22 + (hi - v) / s * 150;
    put('rest', 'weight', `${P.length > 1 ? `<svg viewBox="0 0 360 200" role="img" aria-label="Weight from ${kg(ys[0])} to ${kg(ys[ys.length - 1])} kg"><path class="ln" pathLength="1" d="${P.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('')}"/>${P.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.y)}" r="${i === P.length - 1 ? 8 : 3.5}" style="--i:${i / P.length}"/>`).join('')}</svg>` : ''}<div><p>Body weight</p><h1 data-count>${r.change == null ? kg(Math.round(avg(r.a) * 10) / 10) : signed(r.change, '')}<small>kg</small></h1><p>${r.change == null ? 'Your average this week.' : `Your average is ${kg(Math.round(avg(r.a) * 10) / 10)} kg, against the week before.`}</p></div>`);
  }
  if (r.up.length) { const b = r.up[0]; put(ex(b.name).kind || 'upper', 'lift', `<div class="fx-stage" data-demo="${esc(b.name)}" data-quiet></div><div><p>${b.best ? 'New best' : 'Strongest gain'}</p><h1 data-count>${signed(b.d, '')}<small>kg</small></h1><p><b>${esc(b.name)}</b><br>Estimated 1-rep max. ${r.up.length === 1 ? 'One lift went up.' : r.up.length + ' lifts went up.'}</p></div>`); }
  const m = muscles(r.D.from, r.D.to), top = Object.keys(m).filter(g => gname(g)).sort((x, y) => m[y] - m[x]);
  if (top.length) put('upper', 'body', `<div class="fx-stage" data-demo="idle" data-quiet data-pad="1"></div><div><p>You trained most</p><h1>${gname(top[0])}</h1><p>${top.length > 1 ? 'Then ' + top.slice(1, 3).map(g => gname(g).toLowerCase()).join(' and ') + '.' : ''}</p></div>`);
  if (r.food) put('lower', 'food', `<svg viewBox="0 0 220 220" aria-hidden="true"><circle class="tr" cx="110" cy="110" r="96"/><circle class="ar" pathLength="1" cx="110" cy="110" r="96" transform="rotate(-90 110 110)" style="--v:${Math.min(1, r.pro / N.protein).toFixed(3)}"/></svg><div><p>Protein a day</p><h1 data-count>${num(r.pro)}<small>g</small></h1><p>Target ${N.protein} g. You logged ${num(r.cal)} of ${num(N.cal)} kcal, on ${r.food} ${r.food === 1 ? 'day' : 'days'}.</p></div>`);
  if (r.nights) put('rest', 'sleep', `<div class="st-nights" aria-hidden="true">${r.each.map((h, i) => `<i style="--h:${Math.min(1, h / 10).toFixed(2)};--i:${i}"></i>`).join('')}</div><div><p>Sleep a night</p><h1>${hm(r.sleep)}</h1><p>${r.need ? `You needed ${hm(r.need)}. ` : ''}${r.rec == null ? '' : `Average recovery ${Math.round(r.rec)}%.`}</p></div>`);
  if (r.fix) put('upper', 'end', `<i class="st-cat" aria-hidden="true"></i><div><p>${r.fix.ok ? 'This week' : 'One thing to fix'}</p><h1>${r.fix.t}</h1><p>${r.fix.s}</p><button class="fx-go wide" data-sheet="close">Done</button></div>`);
  deck.lit = Object.fromEntries(top.map(g => [g, Math.min(1, .25 + .75 * m[g] / m[top[0]])])); return out;
}
function showCard(i) {
  const box = $('.st'); if (!box) return; at = Math.max(0, Math.min(deck.length - 1, i)); const c = deck[at], calm = matchMedia('(prefers-reduced-motion: reduce)').matches; box.dataset.kind = c.kind;
  $('.st-seg', box).innerHTML = deck.map((_, k) => `<i class="${k <= at ? 'on' : ''}"></i>`).join(''); const s = $('.st-card', box); s.className = 'st-card ' + c.cls; s.innerHTML = c.html; void s.offsetWidth; s.classList.add('go');
  $('[data-step-to="-1"]', box).disabled = !at; $('[data-step-to="1"]', box).hidden = at === deck.length - 1;
  const st = s.querySelector('.fx-stage'); if (st && c.cls === 'body') { st.forgeLit = deck.lit; st.forgeMap = { sel: null, tap() {} }; } if (window.forgeMotion) window.forgeMotion.scan();
  const n = s.querySelector('[data-count]'), t = n && n.firstChild; if (t && !calm) { const full = t.nodeValue, q = full.match(/^(\D*)([\d.,]+)$/); if (q) { const to = parseFloat(q[2].replace(/,/g, '')), dp = (q[2].split('.')[1] || '').length, t0 = performance.now(); const step = now => { if (!t.isConnected) return; const k = Math.min(1, (now - t0) / 1100); t.nodeValue = k === 1 ? full : q[1] + (to * (1 - Math.pow(1 - k, 4))).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }
}
function play() {
  const r = build(); if (r.empty) return; deck = []; deck = Object.assign(slides(r), { lit: deck.lit }); if (window.forgeMotion && window.forgeMotion.claws) window.forgeMotion.claws('#1dacd6');
  U().openSheet('<div class="st"><div class="st-seg" aria-hidden="true"></div><div class="st-card" aria-live="polite"></div><button class="st-go l" data-step-to="-1" aria-label="Back"></button><button class="st-go r" data-step-to="1" aria-label="Next"></button></div>', { title: '', kind: 'upper' }); showCard(0);
}
document.addEventListener('click', e => { if (e.target.closest('[data-story]')) return play(); const b = e.target.closest('[data-step-to]'); if (b) showCard(at + +b.dataset.stepTo); });
document.addEventListener('keydown', e => { if ($('.st') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) showCard(at + (e.key === 'ArrowRight' ? 1 : -1)); });
window.addEventListener('forge:history', render);
window.forgeWeek = { render, build };
})();
