/* FORGE extra food: say what you ate, the AI works out the calories, you check the numbers, then it counts towards today.
   Only the words typed here are sent. Without a key, or offline, the numbers can be typed in. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, C = () => window.forgeCoach, esc = s => U().esc(s), $ = s => document.querySelector(s);
const NUM = [['kcal', 'Calories', 9999], ['p', 'Protein, g', 999], ['c', 'Carbs, g', 999], ['f', 'Fat, g', 999]];
const num = (v, max) => { const n = parseFloat(String(v).replace(',', '.')); return n > 0 ? Math.min(max, Math.round(n)) : 0; };
let items = [], words = '', editing = null, job = null, changed = false, saved = null, usual = [], put = {}, last = null;

/* logs can come from a backup or another device, so every number is checked again when it is read */
const list = d => (Array.isArray(d && d.extra) ? d.extra : []).filter(x => x && x.id).map(x => ({ id: String(x.id), n: String(x.n || 'Food').slice(0, 60), q: String(x.q || '').slice(0, 60), kcal: num(x.kcal, 9999), p: num(x.p, 999), c: num(x.c, 999), f: num(x.f, 999) }));
const total = d => list(d).reduce((s, x) => ({ kcal: s.kcal + x.kcal, p: s.p + x.p, c: s.c + x.c, f: s.f + x.f }), { kcal: 0, p: 0, c: 0, f: 0 });
function store(fn) { const F = D().get('fuel', {}), t = U().today(), d = F[t] || { meals: [], water: 0 }; F[t] = { ...d, extra: fn(list(d)) }; D().put('fuel', F); changed = true; }
/* the foods added most often in the last 60 logged days, newest first when two are level, with the numbers used last time */
const same = x => x.n.toLowerCase() + '|' + x.q.toLowerCase();
const recent = () => { const F = D().get('fuel', {}), seen = new Map(); Object.keys(F).sort().reverse().slice(0, 60).forEach(d => list(F[d]).reverse().forEach(x => { const o = seen.get(same(x)); if (o) o.t++; else seen.set(same(x), { x, t: 1 }); })); return [...seen.values()].sort((a, b) => b.t - a.t).slice(0, 6).map(o => o.x); };
const yesterday = () => list(D().get('fuel', {})[U().act.dayAt(U().today(), -1)]);

const sheet = (html, title) => U().openSheet(html, { title: title || '', kind: 'upper', form: true, end: () => { if (job) job.abort(); job = null; if (!$('[data-form="foodsave"]')) saved = null; flush(); } });
/* the page redraws only once the sheet has closed */
function flush() { if (changed) { changed = false; window.dispatchEvent(new Event('forge:data')); } }
const fail = t => { const e = $('#fdErr'); if (e) { e.textContent = t; e.hidden = false; } };
const done = t => { U().dirty(false); U().closeSheet(true); U().toast(t); };

/* one tap adds a usual food and stays here, a second tap takes that one back */
const foods = n => `${n} food${n === 1 ? '' : 's'}`;
function usuals() { usual = recent(); if (!usual.length) return open(); put = {}; last = null; words = ''; sheet(`<div class="fu"><h1>Your usuals</h1><p class="sh-sub">The foods you add most. One tap logs it, one tap undoes it.</p><div id="fuBody"></div><p class="fu-say" role="status" id="fuSay"></p></div>`, 'Add food'); drawUsuals(''); }
function drawUsuals(say, focus) {
  const day = U().today(), now = list(D().get('fuel', {})[day]), y = yesterday(), on = k => !!put[k] && put[k].day === day;
  $('#fuBody').innerHTML = `<div class="fu-g">${usual.map((x, i) => { const n = now.filter(q => same(q) === same(x)).length; return `<button data-food="tap" data-k="${i}" aria-pressed="${on(i)}">${esc(x.n)}${x.q ? ', ' + esc(x.q) : ''}<small>${x.kcal} kcal, ${x.p} g protein</small>${n ? `<small class="on">${n > 1 ? n + ' times' : 'Once'} today</small>` : ''}</button>`; }).join('')}</div>${y.length ? `<button class="fx-go wide" data-food="tap" data-k="y" aria-pressed="${on('y')}">${on('y') ? `Undo yesterday’s ${foods(y.length)}` : `Same as yesterday, ${foods(y.length)}`}</button>` : ''}<button class="fx-quiet wide" data-food="else">Something else</button>`;
  $('#fuSay').innerHTML = say ? `${esc(say)}${last != null ? ' <button class="fx-text" data-food="undo">Undo</button>' : ''}` : '';
  if (focus != null) { const b = $(`#fuBody [data-k="${focus}"]`); if (b) b.focus({ preventScroll: true }); }
}
function tap(k) {
  const day = U().today(), was = put[k], name = k === 'y' ? foods(yesterday().length) : usual[k] && usual[k].n; if (!name) return;
  if (was && was.day === day) { store(l => l.filter(x => !was.ids.includes(x.id))); delete put[k]; last = null; drawUsuals(`Removed ${name}.`, k); return; }
  const N = (k === 'y' ? yesterday() : [usual[k]]).map(x => ({ ...x, id: D().uid() })); store(l => [...l, ...N]); put[k] = { day, ids: N.map(x => x.id) }; last = k; drawUsuals(`Added ${name}.`, k);
}

function open(keep) {
  if (!keep) words = ''; items = []; editing = null; const ai = C().ready();
  sheet(`<h1>Add food</h1><p class="sh-sub">Anything you ate outside your plan.</p>
    <form class="fx-form" data-form="food">${U().field('What did you eat?', `<textarea name="what" rows="3" maxlength="400" placeholder="2 samosas and a cup of chai" enterkeyhint="done">${esc(words)}</textarea>`, 'Add amounts if you know them. It makes the numbers closer.')}
    <p class="fx-err" id="fdErr" role="alert" hidden></p>${ai ? '<button class="fx-go wide" id="fdAsk">Work out calories</button>' : '<button type="button" class="fx-go wide" data-food="key">Set up free AI</button>'}<button type="button" class="fx-quiet wide" data-scan="open">Scan a barcode</button><button type="button" class="fx-quiet wide" data-food="self">Type the numbers myself</button></form>
    <p class="fx-note">${ai ? `Only what you type here goes to ${C().goesTo()}.` : 'The AI needs a free Gemini or Groq key. It is the same one Coach uses.'}</p>`);
}

const row = (x, i) => `<fieldset class="hx-row" data-fd="${i}"><legend>${items.length > 1 ? 'Food ' + (i + 1) : 'Food'}</legend>${items.length > 1 ? `<button type="button" class="fx-text" data-food="drop" data-i="${i}">Remove</button>` : ''}${U().field('Name', `<input name="n" value="${esc(x.n)}" maxlength="60" autocomplete="off">`)}${U().field('Amount', `<input name="q" value="${esc(x.q)}" maxlength="60" placeholder="1 plate" autocomplete="off">`)}<div class="hx-two">${NUM.map(([k, l]) => U().field(l, `<input name="${k}" type="text" inputmode="decimal" value="${x[k] === '' ? '' : x[k]}" placeholder="0">`)).join('')}</div></fieldset>`;
const pull = () => { document.querySelectorAll('[data-fd]').forEach(e => { const x = items[+e.dataset.fd], v = k => e.querySelector(`[name="${k}"]`).value; if (!x) return; x.n = v('n').trim(); x.q = v('q').trim(); NUM.forEach(([k, , m]) => { x[k] = v(k).trim() === '' ? '' : num(v(k), m); }); }); };
const sum = () => items.reduce((s, x) => s + (+x.kcal || 0), 0).toLocaleString('en-US');
function review(ai) {
  sheet(`<h1>${editing ? 'Edit food' : ai ? 'Check it' : 'Add food'}</h1><p class="sh-sub">${ai ? `${C().by()}’s best estimate. Fix anything that looks wrong.` : 'Calories are enough. The rest is optional.'}</p>
    <form class="fx-form" data-form="foodsave">${items.map(row).join('')}<p class="fd-sum" aria-live="polite"><span>Total</span><b id="fdSum">${sum()}</b><i>kcal</i></p><p class="fx-err" id="fdErr" role="alert" hidden></p><button class="fx-go wide">${editing ? 'Save' : 'Add to today'}</button></form>${editing ? '<button class="fx-text danger" data-food="remove">Remove from today</button>' : ''}`);
  if (ai) U().dirty(true);
}

async function ask() {
  if (job) return; if (!words) { fail('Type what you ate first.'); return; }
  const mine = job = new AbortController(), b = $('#fdAsk'); let late = false; const t = setTimeout(() => { late = true; mine.abort(); }, 45000);
  b.disabled = true; b.textContent = 'Working it out'; $('#fdErr').hidden = true;
  try {
    const got = (await C().food(words, mine.signal)).map(x => ({ id: D().uid(), n: String(x.name || '').trim().slice(0, 60), q: String(x.amount || '').trim().slice(0, 60), kcal: num(x.kcal, 9999), p: num(x.protein, 999), c: num(x.carbs, 999), f: num(x.fat, 999) })).filter(x => x.n).slice(0, 12);
    if (job !== mine) return; job = null; if (!got.length) throw Object.assign(new Error(), { say: 'I could not find any food in that. Try “2 rotis and a bowl of dal”.' });
    items = got; review(true);
  } catch (e) { if (job && job !== mine || !$('#fdAsk')) return; job = null; b.disabled = false; b.textContent = 'Work out calories'; fail(e.say || (late ? 'That took too long. Try again, or type the numbers yourself.' : C().why(e))); }
  finally { clearTimeout(t); }
}

function edit(id) { const x = list(D().get('fuel', {})[U().today()]).find(q => q.id === id); if (!x) return; editing = id; items = [x]; review(false); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-food]'); if (!b) return; const k = b.dataset.food, w = $('[data-form="food"] [name="what"]'); if (w) words = w.value.trim();
  if (k === 'add') usuals(); if (k === 'else') open(); if (k === 'tap') tap(b.dataset.k); if (k === 'undo' && last != null) tap(last); if (k === 'edit') edit(b.dataset.id);
  if (k === 'key') C().setup(() => open(true));
  if (k === 'self') { items = [{ id: D().uid(), n: words.slice(0, 60), q: '', kcal: '', p: '', c: '', f: '' }]; review(false); }
  if (k === 'drop') { pull(); items.splice(+b.dataset.i, 1); review(!editing); }
  if (k === 'remove') { store(l => l.filter(x => x.id !== editing)); done('Removed'); }
});
document.addEventListener('input', e => { if (e.target.closest('[data-fd]')) { pull(); $('#fdSum').textContent = sum(); } });
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form="food"], [data-form="foodsave"]'); if (!f) return; e.preventDefault();
  if (f.dataset.form === 'food') { words = f.elements.what.value.trim(); if (C().ready()) ask(); else C().setup(() => open(true)); return; }
  pull(); if (items.some(x => !x.n)) return fail('Give each food a name.'); if (items.some(x => !(x.kcal || x.p || x.c || x.f))) return fail('Enter the calories.');
  const now = items.map(x => ({ ...x, kcal: +x.kcal || Math.round(4 * x.p + 4 * x.c + 9 * x.f), p: +x.p || 0, c: +x.c || 0, f: +x.f || 0 })), id = editing;
  store(l => id ? l.map(x => x.id === id ? now[0] : x) : [...l, ...now]); if (saved && !id) saved(now.map(x => x.id), now); saved = null; done(id ? 'Saved' : `${now.reduce((s, x) => s + x.kcal, 0)} kcal added`);
});
window.forgeFood = { list, total, add: x => { store(l => [...l, { ...x, id: D().uid() }]); }, flush,
  /* for food the coach suggests: add it, look whether it is still there, take it back, or open it here to correct first */
  put: L => { const N = L.map(x => ({ id: D().uid(), n: x.n, q: x.q, kcal: x.kcal, p: x.p, c: x.c, f: x.f })); store(l => [...l, ...N]); changed = false; return N.map(x => x.id); },
  has: (day, ids) => { const l = list(D().get('fuel', {})[day]); return ids.every(i => l.some(x => x.id === i)); },
  take: (day, ids) => { if (day !== U().today()) return; store(l => l.filter(x => !ids.includes(x.id))); changed = false; },
  check: (L, then) => { editing = null; items = L.map(x => ({ ...x, id: D().uid() })); saved = then; review(true); } };
})();
