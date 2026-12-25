/* What can I eat? Plates made from the plan's own foods, sized to the calories left today. Amounts and numbers are the diet page's (diet.html, FOODS).
   Raw chicken stays inside the plan's limit for the day, counting what was already eaten. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, F = () => window.forgeFood, $ = s => document.querySelector(s), CAP = 400, EGGS = 6;
/* kcal, protein, carbs, fat for the plan's amount */
const P = { chicken: [350, 420, 78.8, 0, 9.1], paneer: [200, 420, 46, 8, 24], egg: [6, 430, 37.8, 2.4, 30], skyr: [100, 63, 11, 4, .2], whey: [2, 260, 50, 8, 3], perugu: [100, 60, 3.5, 4.5, 3], oil1: [1, 45, 0, 0, 5], oilHalf: [1, 22, 0, 0, 2.5], masala: [1, 40, 1.5, 8, .2], masalaHalf: [1, 20, .7, 4, .1], jonna: [1, 140, 4, 29, 1.4], ragi: [1, 131, 2.9, 28.8, .5], koora: [1, 62, 2, 7, 2.6], guava: [1, 68, 2.6, 14, 1], banana: [1, 90, 1.1, 23, .3] };
/* [id, name, what comes with it, the main food, amounts to try from large to small, the rest of the plate] */
const PLATES = [
  ['paneer', q => `Paneer kura, ${q} g`, 'with 1 ragi sangati, 40 g flour', 'paneer', [200, 150, 100], ['oilHalf', 'masalaHalf', 'ragi']], ['kodi', q => `Kodi kura, ${q} g raw`, 'with 1 jonna rotte, 40 g flour', 'chicken', [350, 300, 250, 200, 150, 100], ['oil1', 'masala', 'jonna']],
  ['eggs', q => `${q} eggs`, 'bhurji with 1 jonna rotte, 40 g flour', 'egg', [6, 5, 4, 3, 2], ['oilHalf', 'masalaHalf', 'jonna']], ['kodi0', q => `Kodi fry, ${q} g raw`, 'with 150 g koora, no rotte', 'chicken', [350, 300, 250, 200, 150, 100], ['oil1', 'masala', 'koora']],
  ['eggs0', q => `${q} boiled eggs`, 'with karam', 'egg', [4, 3, 2], []], ['skyr', q => `Skyr, ${q} g`, 'with 1 guava', 'skyr', [200, 100], ['guava']], ['whey', q => `Whey, ${q} scoop${q > 1 ? 's' : ''}`, 'in water', 'whey', [2, 1], []], ['perugu', q => `Curd, ${q} g`, 'with 1 banana', 'perugu', [200, 100], ['banana']], ['koora', () => 'Koora, 150 g', 'with 1 jonna rotte, 40 g flour', 'koora', [1], ['jonna']]
];
const sum = (main, q, rest) => { const t = P[main].slice(1).map(v => v * q / P[main][0]); rest.forEach(k => P[k].slice(1).forEach((v, i) => { t[i] += v; })); return { kcal: Math.round(t[0]), p: Math.round(t[1]), c: Math.round(t[2]), f: Math.round(t[3]) }; };
function state() {
  const u = U(), t = u.today(), N = window.forgeTune.target(u.plan().phase), d = { water: 0, ...(D().get('fuel', {})[t] || {}) }; d.meals = Array.isArray(d.meals) ? d.meals : [];
  const e = u.eatenToday(N, d), text = i => window.forgeShop.dinner(N.meals[i].desc, u.parse(t).getDay()), ate = d.meals.filter(i => N.meals[i]).map(text), grab = re => ate.reduce((s, x) => s + +((x.match(re) || [0, 0])[1]), 0);
  let hen = grab(/(\d+)g raw Kodi/), eggs = grab(/(\d+) whole Eggs/), unsure = false;
  F().list(d).forEach(x => { const s = x.n + ' ' + x.q; if (/chicken|kodi(?!\s*gudd)/i.test(x.n)) { const g = s.match(/([\d.]+)\s*(kg|g)\b/i); if (g) hen += g[1] * (/kg/i.test(g[2]) ? 1000 : 1); else unsure = true; } if (/\beggs?\b|guddu/i.test(x.n)) eggs += +((s.match(/\d+/) || [1])[0]); });
  return { N, d, left: Math.round(N.cal - e.cal), pro: Math.max(0, Math.round(N.protein - e.pro)), hen: Math.round(hen), eggs, unsure, todo: N.meals.map((m, i) => ({ m, i })).filter(x => !d.meals.includes(x.i)) };
}
/* the biggest plate that fits, but no bigger than the protein still needed */
function ideas(s) {
  const room = { chicken: s.unsure ? 0 : CAP - s.hen, egg: EGGS - s.eggs }, L = PLATES.map(([id, name, side, main, Q, rest]) => {
    const fit = Q.filter(q => q <= (room[main] == null ? 1e9 : room[main])).map(q => ({ id, q, n: name(q), side, ...sum(main, q, rest) })).filter(x => x.kcal <= s.left); if (!fit.length) return null; const enough = fit.filter(x => x.p >= s.pro); return enough.length ? enough[enough.length - 1] : fit[0];
  }).filter(Boolean);
  /* covering the protein comes first, then the fewest calories. When nothing covers it, the most protein wins */
  return L.sort((a, b) => { const A = a.p >= s.pro, B = b.p >= s.pro; return A !== B ? (A ? -1 : 1) : A ? a.kcal - b.kcal : b.p - a.p; });
}
const mac = (m, re) => +((m.macros.match(re) || [0, 0])[1]), short = m => m.name.replace(/^Meal \d+:\s*/, '').replace(/\s*\(.*/, '');
/* fresh: food was logged, so redraw once the sheet has gone. The page behind does not redraw while a sheet is open */
let all = false, pick = 0, L = [], fresh = false;
function open(again) {
  const u = U(), s = state(), n0 = v => v.toLocaleString('en-US'), next = s.todo[0]; if (!again) { all = false; pick = 0; }
  L = ideas(s); if (next) { const m = next.m, x = { meal: next.i, n: short(m), side: 'the next meal on your plan', kcal: mac(m, /(\d+)\s*kcal/), p: mac(m, /P:\s*(\d+)/) }; if (x.kcal <= s.left) L.unshift(x); }
  const show = all ? L : L.slice(0, 3), x = show[pick] || show[0], names = s.todo.filter(q => !L.some(o => o.meal === q.i)).map(q => short(q.m)), why = s.unsure ? 'Chicken is left out. You logged some without an amount, and your limit is 400 g raw a day.' : s.hen && CAP - s.hen < 100 ? `Chicken is left out. You have had ${s.hen} g raw today and your limit is ${CAP} g.` : '';
  const plan = names.length ? ` Still on your plan: ${names.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : '';
  const html = s.left < 60 || !L.length ? `<h1>${s.left < 0 ? n0(-s.left) + ' kcal over' : s.left < 60 ? 'All eaten' : n0(s.left) + ' kcal left'}</h1><p class="rt-ld">${s.left < 60 ? `You have reached today’s ${n0(s.N.cal)} kcal.` : 'That is too little for a plate from your plan.'} If you are still hungry, plain koora is the lightest food on your plan, about 62 kcal for 150 g.</p>`
    : `<h1>${n0(s.left)} kcal left</h1><p class="rt-ld">${s.pro ? `And ${s.pro} g of protein to go.` : 'Your protein is done.'} These fit, from your plan’s foods.${plan}</p><div role="radiogroup" aria-label="Ideas">${show.map((o, i) => `<button class="op" role="radio" aria-checked="${o === x}" data-eatpick="${i}"><span>${u.esc(o.n)}<small>${u.esc(o.side)}</small></span><b>${o.kcal}<em>kcal</em></b><b>${o.p}<em>g protein</em></b></button>`).join('')}</div>${why ? `<p class="fx-note">${why}</p>` : ''}<div class="rt-bt"><button class="fx-go" data-eatlog>Log ${u.esc(x.n.split(',')[0])}</button>${all || L.length < 4 ? '' : '<button class="fx-quiet" data-eatmore>More ideas</button>'}</div>`;
  const top = again ? $('#fxSheet').scrollTop : 0; u.openSheet(`<div class="rt">${html}</div>`, { title: 'What can I eat?', kind: 'upper', end: () => { if (fresh) { fresh = false; window.dispatchEvent(new Event('forge:data')); } } }); if (again) $('#fxSheet').scrollTop = top;
}
function log() {
  const x = (all ? L : L.slice(0, 3))[pick]; if (!x || fresh) return; const s = state(); if (x.kcal > s.left) return open(true);
  if (x.meal != null) { const f = D().get('fuel', {}), t = U().today(), d = { water: 0, ...(f[t] || {}) }; d.meals = [...new Set([...(d.meals || []), x.meal])]; f[t] = d; D().put('fuel', f); }
  else F().put([{ n: x.n, q: x.side, kcal: x.kcal, p: x.p, c: x.c, f: x.f }]);
  fresh = true; U().closeSheet(true); U().toast(`${x.kcal} kcal added`);
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-eat]')) return open(); const b = e.target.closest('[data-eatpick]');
  if (b) { pick = +b.dataset.eatpick; open(true); const n = $(`[data-eatpick="${pick}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (e.target.closest('[data-eatmore]')) { all = true; open(true); const n = $('[data-eatpick="3"]'); if (n) n.focus(); } if (e.target.closest('[data-eatlog]')) log();
});
window.forgeEat = { state, ideas, P };
})();
