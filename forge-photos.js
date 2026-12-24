/* FORGE progress photos: a private before and after.
   Each photo is a health record { id, type: 'photo', date, pose, files: [one] }, so it uses the same private storage as reports.
   Photos are never sent to the coach and never used on share cards. */
(function () {
'use strict';
const D = () => window.forgeStore, U = () => window.forgeUI, POSE = { front: 'Front', side: 'Side', back: 'Back' };
const all = () => D().get('health', []), photos = p => all().filter(h => h.type === 'photo' && (!p || h.pose === p) && h.files && h.files[0]).sort((a, b) => a.date.localeCompare(b.date));
let pose = 'front', shown = false, from = null, to = null, cut = 50, urls = [], run = 0;
/* the weight logged closest to that day, within a week */
const weightOn = d => { const t = U().parse(d), p = U().bodyLog('weight').map(x => [Math.abs(U().parse(x.date) - t) / 864e5, x.y]).filter(x => x[0] <= 7).sort((a, b) => a[0] - b[0])[0]; return p ? p[1] : null; };
const gap = (a, b) => { const n = Math.round((U().parse(b) - U().parse(a)) / 864e5); return n < 14 ? `${n} day${n === 1 ? '' : 's'}` : `${Math.round(n / 7)} weeks`; };
function render() {
  const { $, esc, shortDate, kg } = U(), el = $('#fxPhotos'); if (!el) return; const any = photos(); if (any.length && !photos(pose).length) pose = any[any.length - 1].pose; const L = photos(pose);
  if (!L.some(p => p.id === from)) from = L.length ? L[0].id : null; if (!L.some(p => p.id === to)) to = L.length ? L[L.length - 1].id : null;
  const a = L.find(p => p.id === from), b = L.find(p => p.id === to), two = a && b && a !== b, wa = a && weightOn(a.date), wb = b && weightOn(b.date), pickers = (id, sel, name) => `<label><span>${name}</span><select id="${id}">${L.map(p => `<option value="${esc(p.id)}" ${p.id === sel ? 'selected' : ''}>${shortDate(p.date)}</option>`).join('')}</select></label>`;
  el.innerHTML = `<div class="fx-cardhead"><h2>Progress photos</h2><span>${any.length ? `${any.length} saved, private` : 'Private'}</span></div>
    ${any.length ? `<div class="fx-seg" role="group" aria-label="Pose">${Object.keys(POSE).map(p => `<button data-ph="pose" data-p="${p}" aria-pressed="${p === pose}" ${photos(p).length ? '' : 'disabled'}>${POSE[p]}</button>`).join('')}</div>` : ''}
    ${!any.length ? '<p class="fx-note">Take one today, then one every two weeks in the same spot and light. Drag the line to compare them.</p>'
      : !shown ? '<button class="ph-hide" data-ph="show"><b>Photos are hidden</b><span>Tap to show them</span></button>'
      : `<div class="ph-box ${two ? '' : 'one'}" style="--cut:${cut}%"><img data-pic="${esc(a.id)}" alt="${POSE[pose]}, ${shortDate(a.date)}">${two ? `<img class="after" data-pic="${esc(b.id)}" alt="${POSE[pose]}, ${shortDate(b.date)}"><i aria-hidden="true"></i><input type="range" id="phCut" min="0" max="100" value="${cut}" aria-label="Compare the two photos">` : ''}<span class="l">${shortDate(a.date)}${wa ? `, ${kg(wa)} kg` : ''}</span>${two ? `<span class="r">${shortDate(b.date)}${wb ? `, ${kg(wb)} kg` : ''}</span>` : ''}</div>
        ${two ? `<div class="ph-pick">${pickers('phFrom', from, 'Before')}${pickers('phTo', to, 'After')}</div><p class="ph-sum"><b>${wa && wb ? (wb - wa > 0 ? '+' : wb - wa < 0 ? '−' : '') + kg(Math.round(Math.abs(wb - wa) * 10) / 10) + ' kg' : gap(a.date, b.date)}</b>${wa && wb ? ' in ' + gap(a.date, b.date) : ' apart'}</p>` : '<p class="fx-note">Add a second one from the same side to compare.</p>'}`}
    <div class="fx-row"><button class="fx-go" data-ph="add">Add photo</button>${any.length ? '<button class="fx-quiet" data-ph="list">All photos</button>' : ''}</div>`;
  if (shown) load(el);
}
async function load(root) {
  const n = ++run, old = urls; urls = [];
  for (const i of root.querySelectorAll('[data-pic]')) { const r = all().find(h => h.id === i.dataset.pic), b = r && await D().file(r.files[0].id).catch(() => null); if (n !== run) return; if (b) { const u = URL.createObjectURL(b); urls.push(u); i.src = u; } else { i.alt = 'This photo is not on this phone yet'; i.classList.add('gone'); } }
  setTimeout(() => old.forEach(u => URL.revokeObjectURL(u)), 1000);
}
function add() {
  const t = U().today(), f = U().field; U().openSheet(`<form class="fx-form" data-form="photo" novalidate><p class="fx-note">Kept on this phone. If you are signed in, a copy goes to your private database. It is never sent to the coach.</p>
    <label class="ph-file"><span id="phName">Take or choose a photo</span><input type="file" name="file" accept="image/*"></label>
    <div class="hx-chips" role="radiogroup" aria-label="Pose">${Object.keys(POSE).map(p => `<label><input type="radio" name="pose" value="${p}" ${p === pose ? 'checked' : ''}><span>${POSE[p]}</span></label>`).join('')}</div>
    ${f('Date', `<input name="date" type="date" value="${t}" max="${t}">`)}<p class="fx-err" id="phErr" role="alert" hidden></p><button class="fx-go wide">Save photo</button></form>`, { title: 'New photo', kind: 'upper', form: true });
}
/* always redrawn before saving, so the place and time hidden inside a phone photo are dropped */
async function plain(f) {
  let b; try { b = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new Error('This photo type cannot be read here. Try a JPG.'); }
  const k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); if (!o) throw new Error('This photo could not be saved'); return new File([o], 'progress.jpg', { type: 'image/jpeg' });
}
let busy = false;
async function save(form) {
  const err = m => { const e = U().$('#phErr'); if (e) { e.textContent = m; e.hidden = false; } }, f = form.elements.file.files[0], date = form.elements.date.value, p = form.elements.pose.value; if (busy) return;
  if (!f) return err('Choose a photo first'); if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > U().today()) return err('Pick today or an earlier date');
  busy = true; let x = null; try { x = await D().addFile(await plain(f)); const r = { id: D().uid(), type: 'photo', date, pose: p, files: [x] }; D().put('health', [...all(), r]); pose = p; to = r.id; from = null; shown = true; U().dirty(false); U().closeSheet(true); render(); U().toast('Photo saved'); }
  catch (e) { if (x) D().dropFile(x.id); err(/quota|full/i.test(e.name + e.message) ? 'This phone is out of storage' : e.message); } finally { busy = false; }
}
function list() {
  const { esc, shortDate } = U(), L = photos().reverse(); if (!L.length) return U().closeSheet(true);
  const el = U().openSheet(`<ul class="ph-list">${L.map(p => `<li><img data-pic="${esc(p.id)}" alt="${POSE[p.pose] || ''}, ${shortDate(p.date)}"><span><b>${shortDate(p.date)}</b>${POSE[p.pose] || ''}</span><button class="fx-text danger" data-ph="ask" data-id="${esc(p.id)}">Delete</button></li>`).join('')}</ul>`, { title: 'All photos', kind: 'upper', end: () => { render(); } }); load(el);
}
function drop(id) { const l = all(), r = l.find(h => h.id === id); if (!r) return; if (l.length === 1) D().cleared('health'); D().put('health', l.filter(h => h.id !== id)); r.files.forEach(f => D().dropFile(f.id)); U().toast('Photo deleted'); list(); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ph]'); if (!b) return; const d = b.dataset;
  ({ pose: () => { pose = d.p; from = to = null; render(); }, show: () => { shown = true; render(); }, add, list, ask: () => { b.textContent = 'Delete for good?'; d.ph = 'del'; }, del: () => drop(d.id) }[d.ph] || (() => {}))();
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'phFrom') { from = t.value; render(); } if (t.id === 'phTo') { to = t.value; render(); } if (t.name === 'file' && t.closest('[data-form="photo"]')) U().$('#phName').textContent = t.files[0] ? 'Photo chosen. Tap to change' : 'Take or choose a photo'; });
document.addEventListener('submit', e => { const f = e.target.closest('[data-form="photo"]'); if (f) { e.preventDefault(); save(f); } });
/* drag anywhere on the picture; the hidden slider does the same for a keyboard */
const set = v => { cut = Math.max(0, Math.min(100, v)); const b = document.querySelector('.ph-box'); if (b) b.style.setProperty('--cut', cut + '%'); const r = document.getElementById('phCut'); if (r) r.value = cut; };
let drag = null; const move = e => { if (!drag) return; const r = drag.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
document.addEventListener('pointerdown', e => { const b = e.target.closest('.ph-box:not(.one)'); if (b) { drag = b; move(e); } }); document.addEventListener('pointermove', move); ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { drag = null; }));
document.addEventListener('input', e => { if (e.target.id === 'phCut') set(+e.target.value); });
/* hide them again when FORGE goes to the background or you leave the tab */
const hide = () => { if (!shown) return; shown = false; render(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); }); window.addEventListener('forge:view', () => { if (U().view() !== 'progress') hide(); });
window.forgePhotos = { render };
})();
