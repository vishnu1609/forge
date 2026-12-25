/* FORGE calorie target: compares the weight trend with the plan and suggests one small step. Nothing changes until it is approved.
   Approved steps are kept in program.eat as { ph, d, at, t } and only count inside the phase they were made for.
   One step is 150 kcal, which is one rotte or about 120 g of cooked rice, so the meals change with the target. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, DAY = 864e5, STEP = 150, MOST = 300, DATE = /^\d{4}-\d\d-\d\d$/;
const n0 = v => Math.round(v).toLocaleString('en-US'), r1 = v => (Math.round(Math.abs(v) * 10) / 10).toFixed(1);
const add = (d, n) => { const x = U().parse(d); x.setDate(x.getDate() + n); return U().iso(x); }, gap = (a, b) => Math.round((U().parse(b) - U().parse(a)) / DAY);
const steps = () => { const p = D().get('program', null), l = p && Array.isArray(p.eat) ? p.eat : []; return l.filter(x => x && !x.off && Number.isInteger(x.ph) && Math.abs(x.d) <= MOST && x.d % STEP === 0 && DATE.test(x.at)).sort((a, b) => a.at.localeCompare(b.at) || (a.t || 0) - (b.t || 0)); };
const active = (ph, date) => steps().filter(x => x.ph === ph && x.at <= date).pop() || null;

/* the phase's numbers and meals on a day, with the approved step built in */
const shift = (m, k, c) => m.replace(/C:\s*(\d+)/, (_, n) => 'C: ' + Math.max(0, +n + c)).replace(/(\d+)\s*kcal/, (_, n) => +n + k + ' kcal');
const LESS = [[/Lunch/, / · 1 \(40g flour\) Jonna rotte or sajja rotte/g], [/Dinner/, / · 1 \(40g flour\) Ragi sangati/g]];
function target(ph, date) {
  const B = window.forgeAPI.NUTRITION['p' + (ph + 1)], s = active(ph, date || U().today()), d = s ? s.d : 0; if (!d) return B;
  const n = Math.abs(d) / STEP, meals = B.meals.map(m => ({ ...m })), change = (re, k, c, f) => { const m = meals.find(x => re.test(x.name)); if (m) { m.macros = shift(m.macros, k, c); m.desc = f(m.desc); } };
  if (d < 0) LESS.slice(0, n).forEach(([re, cut]) => change(re, -STEP, -35, t => t.replace(cut, '')));
  else change(/Lunch/, d, 35 * n, t => /\d+g cooked Annam/.test(t) ? t.replace(/(\d+)g cooked Annam/, (_, g) => +g + 120 * n + 'g cooked Annam') : t + ` · ${120 * n}g cooked Annam (sona masoori)`);
  return { ...B, cal: B.cal + d, carbs: B.carbs + Math.sign(d) * 35 * n, meals, base: B.cal, step: s };
}
const swap = d => d === 0 ? 'Meals go back to the plan.' : d === -150 ? 'Leave out the rotte at lunch, or the pappu on pappu days.' : d === -300 ? 'Leave out the rotte at lunch and the ragi sangati at dinner.' : `Add ${120 * d / STEP} g of cooked annam at lunch.`;

/* kilos a week, from a straight line through every weigh-in, so one odd morning does not decide it */
function slope(W) { const x = W.map(p => +U().parse(p.date) / (7 * DAY)), y = W.map(p => p.y), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length; let t = 0, b = 0; x.forEach((v, i) => { t += (v - mx) * (y[i] - my); b += (v - mx) ** 2; }); return b ? t / b : 0; }
function check() {
  const u = U(), p = u.plan(), P = u.PHASES[p.phase], weeks = P[1] - P[0] + 1, today = u.today(), goal = (u.expect(P[1]) - u.expect(P[0] - 1)) / weeks, now = active(p.phase, today), d = now ? now.d : 0, N = target(p.phase), out = { p, P, N, goal, d, now };
  if (!p.began) return { ...out, s: 'start' }; if (weeks < 3) return { ...out, s: 'short' };
  /* the first days of a phase or of a new target are mostly water */
  const t = u.parse(today), begin = u.iso(new Date(t.getFullYear(), t.getMonth(), t.getDate() - (t.getDay() + 6) % 7 - (p.week - P[0]) * 7)), from = [add(begin, 5), now ? add(now.at, 5) : '', add(today, -21)].sort().pop();
  const W = u.bodyLog('weight').filter(x => x.date >= from && x.date <= today), span = W.length > 1 ? gap(W[0].date, W[W.length - 1].date) : 0;
  const F = D().get('fuel', {}), start = [from, add(today, -14)].sort().pop(), food = Object.keys(F).filter(x => DATE.test(x) && x >= start && x < today && F[x]).map(x => [x, { water: 0, ...F[x], meals: F[x].meals || [] }]).filter(([, f]) => f.meals.length || window.forgeFood.list(f).length);
  const o = { ...out, W: W.length, span, food: food.length }; if (W.length < 5 || span < 12 || food.length < 10) return { ...o, s: 'wait' };
  const rate = slope(W), ate = food.reduce((s, [x, f]) => s + u.eatenToday(target(p.phase, x), f).cal, 0) / food.length, slow = Math.max(.2, Math.abs(goal) * .4), fast = Math.max(.25, Math.abs(goal) * .5), diff = rate - goal, r = { ...o, rate, ate, lo: goal - fast, hi: goal + slow };
  if (diff <= slow && diff >= -fast) return { ...r, s: 'ok' };
  if (ate < N.cal * .8) return { ...r, s: 'partial' }; if (diff > 0 && ate > N.cal * 1.07) return { ...r, s: 'over' }; if (diff < 0 && ate < N.cal * .93) return { ...r, s: 'under' };
  const next = d + (diff > 0 ? -STEP : STEP); if (Math.abs(next) > MOST) return { ...r, s: 'limit' };
  const skip = D().get('eat_skip', ''); return { ...r, s: DATE.test(skip) && skip <= today && gap(skip, today) < 7 ? 'later' : 'ask', next, back: DATE.test(skip) ? add(skip, 7) : '' };
}

const pace = v => Math.abs(v) < .05 ? 'holding steady' : `${v < 0 ? 'losing' : 'gaining'} ${r1(v)} kg a week`, want = g => Math.abs(g) < .05 ? 'to hold steady' : `${g < 0 ? 'to lose' : 'to gain'} about ${r1(g)} kg a week`;
function gauge(r) {
  const a = Math.min(r.lo, r.rate, 0) - .15, b = Math.max(r.hi, r.rate, 0) + .15, x = v => (v - a) / (b - a) * 100;
  return `<div class="tn-g" role="img" aria-label="You are ${pace(r.rate)}. The plan is ${want(r.goal)}."><u style="left:${x(r.lo)}%;width:${x(r.hi) - x(r.lo)}%"></u><s style="left:${x(0)}%"></s><b style="left:${x(r.rate)}%"></b></div><div class="tn-k" aria-hidden="true"><span><i></i>Plan</span><span><i class="me"></i>You</span><span>Line: no change</span></div>`;
}
const need = (t, v, of, unit) => `<li><span>${t}</span><b class="${v >= of ? 'ok' : ''}">${Math.min(v, of)} of ${of}${unit}</b></li>`;
function render() {
  const el = document.getElementById('fxTune'); if (!el || !U()) return; const r = check(), k = n0(r.N.cal);
  const T = {
    start: ['Starts with your first workout', 'After about three weeks of weigh-ins and food logs, FORGE checks whether this target suits you.'], short: ['Stays as it is', 'This phase is only two weeks long, too short to judge your weight.'],
    wait: ['Still learning', r.now ? 'Checking how the new target works for you.' : 'FORGE suggests a change only when it has enough to go on.'], ok: ['On track', r.rate == null ? '' : `You are ${pace(r.rate)}. Keep this target.`],
    partial: ['Log everything first', `Your logs add up to ${n0(r.ate || 0)} kcal a day, far below the target. If you ate more than that, tick every meal and add the extras.`], over: ['Hit this target first', `You are ${pace(r.rate || 0)}, and you logged ${n0(r.ate || 0)} kcal a day. Get down to ${k} before changing it.`],
    under: ['Eat the full target first', `You are ${pace(r.rate || 0)}, and you logged only ${n0(r.ate || 0)} kcal a day. Eat all ${k}.`], limit: ['Time to ask someone', `FORGE never moves the target by more than ${MOST} kcal. Ask your doctor or a dietitian before going further.`],
    later: ['Left as it is', `FORGE will ask again on ${r.back ? U().shortDate(r.back) : ''}.`], ask: [`Try ${n0(r.N.cal + (r.next || 0) - r.d)} kcal`, r.rate == null ? '' : `You are ${pace(r.rate)}. The plan is ${want(r.goal)}.`]
  }[r.s];
  el.innerHTML = `<div class="fx-cardhead"><h2>Is your target right?</h2><span>${k} kcal now</span></div><h3 class="tn-h" data-s="${r.s}">${T[0]}</h3><p class="fx-lead">${T[1]}</p>${r.rate == null ? '' : gauge(r)}
    ${r.s === 'wait' ? `<ul class="fx-recs tn-need">${need('Weigh-ins', r.W, 5, '')}${need('Spread over', r.span, 12, ' days')}${need('Days of food, last two weeks', r.food, 10, '')}</ul>` : ''}
    ${r.s === 'ask' ? `<p class="tn-do"><b>${r.next > r.d ? '+' : '−'}${STEP} kcal a day</b>${swap(r.next)} Protein stays at ${r.N.protein} g.</p><div class="fx-row"><button class="fx-go" data-tune="yes">Use ${n0(r.N.cal + r.next - r.d)} kcal</button><button class="fx-quiet" data-tune="no">Not now</button></div>` : ''}
    ${r.d ? `<p class="fx-note">Changed by ${r.d > 0 ? '+' : '−'}${Math.abs(r.d)} kcal on ${U().shortDate(r.now.at)}. ${swap(r.d)} It ends with this phase. The recipes page still shows the original amounts.</p><button class="fx-text" data-tune="back">Go back to ${n0(r.N.base)} kcal</button>` : ''}`;
}
function set(d) { const p = D().get('program', null) || {}, at = U().today(), ph = U().plan().phase; D().put('program', { ...p, eat: [...steps().filter(x => !(x.at === at && x.ph === ph)), { ph, d, at, t: Date.now() }] }); window.dispatchEvent(new Event('forge:data')); U().toast(`Target is now ${n0(target(ph).cal)} kcal`); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tune]'); if (!b) return; const k = b.dataset.tune, r = check();
  if (k === 'yes' && r.s === 'ask') set(r.next); if (k === 'back') set(0); if (k === 'no') { D().put('eat_skip', U().today()); render(); }
  render(); const h = document.querySelector('#fxTune .tn-h'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
});
/* for a change the coach proposes: one step towards what was asked, never past the limit. Away from the plan, a new step waits two weeks for the scale to show the last one */
const phase = () => U().plan().phase, all = () => { const p = D().get('program', null); return p && Array.isArray(p.eat) ? p.eat : []; }, save = eat => { D().put('program', { ...(D().get('program', null) || {}), eat }); };
function step(want) {
  const ph = phase(), N = target(ph), now = active(ph, U().today()), d = now ? now.d : 0, next = d + (want < N.cal ? -STEP : STEP), ago = now ? gap(now.at, U().today()) : 99, far = Math.abs(next) > Math.abs(d);
  return { N, d: next, cal: N.cal - d + next, swap: swap(next), ago, s: Math.abs(next) > MOST ? 'most' : now && d && far && ago < 14 ? 'wait' : '' };
}
/* a step taken back stays in the list, marked off, so an older copy from another phone cannot bring it back */
const put = d => { const at = U().today(), ph = phase(), mine = x => x && x.at === at && x.ph === ph, was = all().find(mine) || null, now = { ph, d, at, t: Date.now() }; save([...all().filter(x => !mine(x)), now]); return [was, now]; };
const undo = (now, was) => save([...all().filter(x => !(x && x.at === now.at && x.ph === now.ph)), was ? { ...was, t: Date.now() } : { ...now, d: 0, off: 1, t: Date.now() }]), is = now => { const a = active(phase(), U().today()); return !!a && a.t === now.t; };
window.forgeTune = { target, check, render, step, put, undo, is, STEP, MOST };
})();
