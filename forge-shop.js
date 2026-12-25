/* Shopping list: the next seven days of the meal plan, added up. It reads the same meals the Fuel page shows, so a new phase or calorie target changes the list too.
   Ticks stay on this phone and last as long as the list does. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, DAY = 864e5, DATE = /^\d{4}-\d\d-\d\d$/;
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
/* [what the plan calls it, group, name on the list, amount for one day, unit]. A number in the text wins over the one here. */
const FOOD = [
  [/^(\d+)g raw Kodi/, 0, 'Chicken, raw', 0, 'g'], [/^(\d+) whole Eggs/, 0, 'Eggs', 0, ''], [/^(\d+)g High-protein paneer/, 0, 'High-protein paneer', 0, 'g'], [/^(\d+)g Perugu/, 0, 'Curd', 0, 'g'], [/^(\d+)g Skyr/, 0, 'Skyr yogurt', 0, 'g'], [/^(\d+) scoops? .*Whey/, 0, 'Whey', 0, 'scoops'],
  [/^(\d+)g Koora/, 1, 'Vegetables for koora', 0, 'g'], [/^~(\d+)g Onion \+ tomato/, 1, 'Onion and tomato', 0, 'g'], [/^(\d+) \(~100g\) Jamakaya/, 1, 'Guava', 0, ''], [/^(\d+) \(~100g\) Arati pandu/, 1, 'Bananas', 0, ''], [/^(\d+)g \+ \d+g Mixed berries/, 1, 'Mixed berries', 0, 'g'],
  [/^(\d+)g Chia/, 2, 'Chia seeds', 0, 'g'], [/^(\d+)g Flax/, 2, 'Flax seeds', 0, 'g'], [/^(\d+)g Muesli/, 2, 'Muesli', 0, 'g'], [/^(\d+)g Sunflower/, 2, 'Sunflower, pumpkin and watermelon seeds', 0, 'g'], [/Almonds \(~(\d+)g\)/, 2, 'Almonds', 0, 'g'], [/^\d+g \+ (\d+)g Mixed berries/, 2, 'Kishmish', 0, 'g'],
  [/\((\d+)g flour\) Jonna/, 2, 'Jonna or sajja flour', 0, 'g'], [/\((\d+)g flour\) Ragi/, 2, 'Ragi flour', 0, 'g'], [/Pappu \((\d+)g dry/, 2, 'Moong or toor dal', 0, 'g'], [/^(\d+)g cooked Annam/, 2, 'Rice, weighed cooked', 0, 'g'],
  [/^1 tsp \((\d+)g\) Oil/, 2, 'Oil', 0, 'g'], [/1\/2 tsp (?:Oil|oil)/, 2, 'Oil', 2.5, 'g'], [/^(\d+) tbsp Gongura/, 2, 'Gongura or tomato pachadi', 0, 'tbsp'], [/\+ (\d+) tsp neyyi/, 2, 'Neyyi', 0, 'tsp']
], HEAD = ['Protein', 'Vegetables and fruit', 'Dry and other'], ROTTE = /Jonna rotte or sajja rotte/, WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/* dinner has two versions, and the plan names the weekdays of the second one */
function dinner(desc, wd) { const m = desc.match(/^(.*?)\. Paneer days \(([^)]+)\): (.*)$/s); return m ? m[2].split('/').includes(WD[wd]) ? m[3] : m[1] : desc; }
const parts = t => t.replace(/\.$/, '').split(' · ').map(x => x.trim()).filter(Boolean);
const read = x => FOOD.map((f, i) => { const m = x.match(f[0]); return m && [i, m[1] ? +m[1] : f[3]]; }).filter(Boolean);
const phase = d => { const u = U(), mon = x => +u.parse(u.act.monday(x)), w = Math.min(32, Math.max(1, u.plan().week + Math.round((mon(d) - mon(u.today())) / (7 * DAY)))); return Math.max(0, u.PHASES.findIndex(p => w >= p[0] && w <= p[1])); };
function build(from) {
  const sum = new Map(), ph = [], days = Array.from({ length: 7 }, (_, i) => U().act.dayAt(from, i)); let pappu = false;
  days.forEach(d => {
    const p = phase(d), wd = U().parse(d).getDay(); if (!ph.includes(p)) ph.push(p);
    window.forgeTune.target(p, d).meals.forEach(m => {
      let L = parts(dinner(m.desc, wd));
      /* the plan swaps the lunch rotte for pappu, without neyyi, three days a week when lunch has no pappu of its own */
      if ([1, 3, 5].includes(wd) && L.some(x => ROTTE.test(x)) && !L.some(x => /Pappu/.test(x))) { L = L.map(x => ROTTE.test(x) ? 'Pappu (35g dry moong/toor)' : x); pappu = true; }
      L.forEach(x => read(x).forEach(([i, n]) => { const k = FOOD[i][2], o = sum.get(k) || { g: FOOD[i][1], n: k, q: 0, u: FOOD[i][4], i }; o.q += n; sum.set(k, o); }));
    });
  });
  return { days, ph, pappu, items: [...sum.values()].sort((a, b) => a.g - b.g || a.i - b.i) };
}
const qty = x => x.u !== 'g' ? `${x.q}${x.u ? ' ' + x.u : ''}` : x.q >= 1000 ? +(Math.ceil(x.q / 50 - 1e-9) * .05).toFixed(2) + ' kg' : Math.ceil(x.q / 5 - 1e-9) * 5 + ' g';
/* a list lasts its seven days, then a new one starts by itself */
function state() { const s = D().get('shop', null), t = U().today(); if (s && DATE.test(s.from) && s.from <= t && U().act.dayAt(s.from, 6) >= t && Array.isArray(s.got)) return s; return { from: t, got: [] }; }
const nice = d => U().parse(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
function open(again) {
  const s = state(), L = build(s.from), got = L.items.filter(x => s.got.includes(x.n)).length, names = L.ph.map(p => p + 1);
  const html = `<div class="rt"><h1>7 days of food</h1><p class="rt-ld">From your meal plan, phase${names.length > 1 ? 's' : ''} ${names.join(' and ')}. Raw weights, ${nice(L.days[0])} to ${nice(L.days[6])}.</p>${HEAD.map((h, g) => `<h2 class="sp-h">${h}</h2>${L.items.filter(x => x.g === g).map(x => `<button class="sp-i" role="checkbox" aria-checked="${s.got.includes(x.n)}" data-shopi="${U().esc(x.n)}"><i aria-hidden="true">${TICK}</i><span>${U().esc(x.n)}</span><b>${qty(x)}</b></button>`).join('')}`).join('')}
    <p class="fx-note">${L.pappu ? 'Counts pappu in place of the lunch rotte on 3 days. ' : ''}Weekend pesarattu, extra foods, spices and other supplements are not counted.</p><button class="fx-quiet wide" data-shopnew ${got || s.from !== U().today() ? '' : 'hidden'}>Start a new list</button></div>`;
  const top = again ? document.querySelector('#fxSheet').scrollTop : 0; U().openSheet(html, { title: 'Shopping', kind: 'upper' }); if (again) document.querySelector('#fxSheet').scrollTop = top;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-shop]')) return open();
  const b = e.target.closest('[data-shopi]'); if (b) { const s = state(), n = b.dataset.shopi, on = !s.got.includes(n), got = on ? [...s.got, n] : s.got.filter(x => x !== n); D().put('shop', { from: s.from, got }); b.setAttribute('aria-checked', on); document.querySelector('[data-shopnew]').hidden = !got.length && s.from === U().today(); return; }
  if (e.target.closest('[data-shopnew]')) { D().put('shop', { from: U().today(), got: [] }); open(); U().toast('New list started'); }
});
window.forgeShop = { build, qty, known: x => read(x).length > 0, parts, dinner };
})();
