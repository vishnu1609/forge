/* FORGE Health: prescriptions by doctor, medicines to tick off, reports, results over time.
   Records are in forge_health: { id, type: 'rx' | 'report', date, files, ... }; ticks are in forge_taken: { date: { "medId:m": 1 } }. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore;
const esc = s => U().esc(s), all = () => D().get('health', []), keep = l => D().put('health', l);
const rxs = () => all().filter(h => h.type === 'rx').sort((a, b) => b.date.localeCompare(a.date)), reports = () => all().filter(h => h.type === 'report').sort((a, b) => b.date.localeCompare(a.date));
const SLOT = { m: 'Morning', a: 'Afternoon', n: 'Night' }, KINDS = ['Blood test', 'Scan or X-ray', 'Heart', 'Eye or dental', 'Vaccine', 'Bill', 'Other'];
const TESTS = { 'Uric acid': 'mg/dL', 'HbA1c': '%', 'Fasting glucose': 'mg/dL', 'Vitamin D': 'ng/mL', 'Vitamin B12': 'pg/mL', 'Total cholesterol': 'mg/dL', 'LDL': 'mg/dL', 'HDL': 'mg/dL', 'Triglycerides': 'mg/dL', 'Creatinine': 'mg/dL', 'TSH': 'µIU/mL', 'Haemoglobin': 'g/dL', 'ALT (SGPT)': 'U/L', 'AST (SGOT)': 'U/L', 'Ferritin': 'ng/mL', 'Testosterone': 'ng/dL' };
const plusDays = (s, n) => { const d = U().parse(s); d.setDate(d.getDate() + n); return U().iso(d); };
const long = s => U().parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const drName = n => /^dr\b/i.test(n) ? n : 'Dr ' + n;
const medsNow = () => { const t = U().today(); return rxs().flatMap(r => (r.meds || []).filter(m => r.date <= t && (!m.until || m.until >= t)).map(m => ({ ...m, rx: r }))); };
const taken = () => D().get('taken', {})[U().today()] || {};
const doses = () => { const t = taken(); return ['m', 'a', 'n'].map(s => ({ s, list: medsNow().filter(m => (m.when || []).includes(s)).map(m => ({ m, k: m.id + ':' + s, on: !!t[m.id + ':' + s] })) })).filter(g => g.list.length); };
const visits = () => rxs().filter(r => r.follow && r.follow >= U().today()).sort((a, b) => a.follow.localeCompare(b.follow));
const inDays = s => { const n = -U().daysAgo(s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 21 ? 'in ' + n + ' days' : U().shortDate(s); };
const flag = v => v.hi != null && v.v > v.hi ? 'High' : v.lo != null && v.v < v.lo ? 'Low' : v.lo != null || v.hi != null ? 'In range' : '';
const doseLine = m => [m.dose, (m.when || []).map(s => SLOT[s].toLowerCase()).join(', '), m.food ? m.food + ' food' : ''].filter(Boolean).join(' · ');
const file = f => /pdf/.test(f.type) ? '<span class="hx-pdf">PDF</span>' : `<img data-thumb="${f.id}" alt="">`;

/* ───────── the tab ───────── */
let test = null, find = '';
function render() {
  const { $, card, ICON } = U(), G = doses(), tot = G.reduce((s, g) => s + g.list.length, 0), left = G.reduce((s, g) => s + g.list.filter(x => !x.on).length, 0), R = reports(), X = rxs(), V = visits();
  const h = new Date().getHours(), now = h < 12 ? 'm' : h < 17 ? 'a' : 'n', due = G.find(g => g.list.some(x => !x.on));
  U().hero('fxHealthHero', { kind: 'lower', bar: 'Private to you', title: tot ? (left ? left + ' left' : 'All taken') : 'Health', sub: tot ? (left ? `${due.s === now ? 'Now' : SLOT[due.s]}: ${due.list.find(x => !x.on).m.name}` : 'No more medicines today') : 'Reports and prescriptions in one place', facts: [R.length ? R.length + (R.length === 1 ? ' report' : ' reports') : '', V[0] ? `${drName(V[0].doctor)} ${inDays(V[0].follow)}` : ''], btn: '<button class="fx-go" data-hx="new-rx">Add prescription</button><button class="fx-quiet" data-hx="new-report">Add report</button>' });
  $('#hxMeds').dataset.kind = 'lower'; $('#hxNext').hidden = !X.length; $('#hxTrend').hidden = !R.length;
  $('#hxMeds').innerHTML = `<div class="fx-cardhead"><h2>Medicines today</h2><span>${tot ? `${tot - left} of ${tot} taken` : ''}</span></div>${tot ? G.map(g => `<h3 class="hx-slot">${SLOT[g.s]}</h3><ul class="fx-meals">${g.list.map(x => `<li><button role="checkbox" aria-checked="${x.on}" data-dose="${x.k}"><span class="fx-tick">${ICON.check}</span><span class="fx-n">${esc(x.m.name)}<i>${esc([x.m.dose, x.m.food ? x.m.food + ' food' : ''].filter(Boolean).join(' · ') || drName(x.m.rx.doctor))}</i></span></button></li>`).join('')}</ul>`).join('') : `<div class="fx-empty"><b>Nothing to take</b><p>Add a prescription with its medicines and they show here to tick off each day.</p></div>`}`;
  const soon = V.slice(0, 4); $('#hxNext').innerHTML = `<div class="fx-cardhead"><h2>Next visits</h2></div>${soon.length ? `<ul class="fx-recs">${soon.map(r => `<li><span>${esc(drName(r.doctor))}<i>${esc(r.spec || 'Follow-up')}</i></span><b>${U().shortDate(r.follow)}</b></li>`).join('')}</ul>` : '<div class="fx-empty"><b>No visits booked</b><p>Set a follow-up date on a prescription and it shows here.</p></div>'}`;
  const by = new Map(); X.forEach(r => { const k = drName(r.doctor).toLowerCase().replace(/[^a-z]/g, ''); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
  $('#hxDocs').innerHTML = `<div class="fx-cardhead"><h2>Doctors</h2><span>${X.length ? X.length + (X.length === 1 ? ' prescription' : ' prescriptions') : ''}</span></div>${by.size ? [...by.values()].map(l => `<details class="fx-more hx-doc" ${by.size < 3 ? 'open' : ''}><summary>${esc(drName(l[0].doctor))}<i>${esc(l.find(r => r.spec) ? l.find(r => r.spec).spec : '')}${l.find(r => r.spec) ? ', ' : ''}${l.length} ${l.length === 1 ? 'visit' : 'visits'}</i></summary><ul class="fx-lifts">${l.map(r => `<li><button data-hx="see" data-id="${r.id}"><span class="fx-n">${esc(r.reason || 'Prescription')}<i>${(r.meds || []).length ? r.meds.length + (r.meds.length === 1 ? ' medicine' : ' medicines') : 'No medicines listed'}</i></span><span class="fx-t"><b>${U().shortDate(r.date)}</b><i>${r.date.slice(0, 4)}</i></span></button></li>`).join('')}</ul></details>`).join('') : '<div class="fx-empty"><b>No prescriptions yet</b><p>Photograph one and FORGE files it under the doctor.</p></div>'}<button class="fx-quiet wide" data-hx="new-rx">Add prescription</button>`;
  const vals = {}; R.forEach(r => (r.values || []).forEach(v => (vals[v.n] = vals[v.n] || []).push({ date: r.date, y: v.v, u: v.u, lo: v.lo, hi: v.hi, v: v.v }))); const names = Object.keys(vals).sort((a, b) => vals[b].length - vals[a].length); if (!names.includes(test)) test = names[0] || null;
  $('#hxTrend').innerHTML = `<div class="fx-cardhead"><h2>Results</h2>${names.length ? `<select id="hxTest" aria-label="Choose a test">${names.map(n => `<option ${n === test ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}</div>${test ? '<div id="hxNow"></div><div class="fx-chart" id="hxChart"></div>' : '<div class="fx-empty"><b>See your numbers move</b><p>Type a value from a report, like uric acid, and FORGE charts it over time.</p></div>'}`;
  if (test) { const p = vals[test].sort((a, b) => a.date.localeCompare(b.date)), l = p[p.length - 1], f = flag(l); $('#hxNow').innerHTML = `<p class="hx-val"><b>${U().kg(l.y)}<i> ${esc(l.u || '')}</i></b>${f ? `<span data-f="${f}">${f === 'In range' ? ICON.check : ''}${f}</span>` : ''}</p>`; const d = {}; p.forEach(x => { d[x.date] = x; }); U().lineChart($('#hxChart'), Object.values(d), { title: test, unit: esc(l.u || ''), col: test, min: Math.max(.5, Math.abs(l.y) * .1), h: 190, goal: l.hi != null ? ['Upper limit ' + U().kg(l.hi), l.hi] : null, color: '#ff2d78', empty: '' }); }
  $('#hxReports').innerHTML = `<div class="fx-cardhead"><h2>Reports</h2><span>${R.length || ''}</span></div>${R.length > 5 ? `<input id="hxFind" type="search" placeholder="Search reports" value="${esc(find)}" aria-label="Search reports">` : ''}<ul class="hx-shelf" id="hxShelf"></ul>${R.length ? '' : '<div class="fx-empty"><b>No reports yet</b><p>Blood tests, scans, bills: keep a photo or PDF of each one here.</p></div>'}<button class="fx-quiet wide" data-hx="new-report">Add report</button>`; shelf();
  const st = D().status(), c = D().config(), b = D().get('backed', null), n = X.length + R.length;
  $('#hxSafe').innerHTML = `<div class="fx-cardhead"><h2>Where this is kept</h2></div><p class="fx-lead">${st.state === 'synced' ? 'On this phone and in your private database.' : 'Only on this phone.'}</p><p class="fx-note">${st.state === 'synced' ? 'Only you can open it, after signing in.' : c.supabaseUrl ? 'Sign in to copy it to your private database.' : n ? `If you lose the phone or clear the browser, it is gone${b ? '. Last backup: ' + U().ago(U().iso(new Date(b))) : ''}.` : 'Connect a private database, or save a backup file, to keep a second copy.'}</p><button class="fx-quiet" data-go="sync">Backup and sync</button>`;
  thumbs($('#hxShelf'));
}
function shelf() { const { $ } = U(), q = find.toLowerCase(), l = reports().filter(r => !q || [r.title, r.kind, r.from, r.notes, ...(r.values || []).map(v => v.n)].join(' ').toLowerCase().includes(q)); $('#hxShelf').innerHTML = l.map(r => { const bad = (r.values || []).filter(v => /High|Low/.test(flag(v))).length; return `<li><button data-hx="see" data-id="${r.id}"><span class="hx-thumb">${r.files && r.files[0] ? file(r.files[0]) : U().ICON.book}</span><b>${esc(r.title)}</b><i>${long(r.date)}${bad ? `, ${bad} out of range` : ''}</i></button></li>`; }).join('') || (q ? '<li class="fx-note">Nothing matches.</li>' : ''); }

/* object URLs live only as long as the picture is on screen */
let urls = [];
async function url(id) { const b = await D().file(id).catch(() => null); if (!b) return null; const u = URL.createObjectURL(b); urls.push(u); return u; }
async function thumbs(root) { for (const i of U().$$('[data-thumb]', root)) { const u = await url(i.dataset.thumb); if (!i.isConnected) return; if (u) i.src = u; else i.replaceWith(Object.assign(document.createElement('span'), { className: 'hx-pdf', textContent: 'Offline' })); } }

/* ───────── look at one ───────── */
function see(id) {
  const r = all().find(h => h.id === id); if (!r) return; const rx = r.type === 'rx', V = r.values || [];
  const el = U().openSheet(`<h1>${esc(rx ? drName(r.doctor) : r.title)}</h1><p class="sh-sub">${esc([long(r.date), rx ? r.spec : r.kind, rx ? '' : r.from].filter(Boolean).join(' · '))}</p>${rx && r.reason ? `<p class="fx-lead">${esc(r.reason)}</p>` : ''}
    <div class="hx-files">${(r.files || []).map((f, i) => `<button data-hx="open" data-id="${r.id}" data-i="${i}" aria-label="Open ${esc(f.name)}">${file(f)}</button>`).join('')}</div>
    ${rx && (r.meds || []).length ? `<h2>Medicines</h2><ul class="fx-recs">${r.meds.map(m => { const on = !m.until || m.until >= U().today(); return `<li><span>${esc(m.name)}<i>${esc(doseLine(m))}${m.until ? `${doseLine(m) ? ' · ' : ''}${on ? 'until' : 'ended'} ${U().shortDate(m.until)}` : ''}</i></span>${on ? `<button class="fx-text" data-hx="stop" data-id="${r.id}" data-m="${m.id}">Stop</button>` : ''}</li>`; }).join('')}</ul>` : ''}
    ${V.length ? `<h2>Results</h2><ul class="fx-recs">${V.map(v => `<li><span>${esc(v.n)}<i>${v.lo != null || v.hi != null ? 'Lab range ' + [v.lo, v.hi].map(x => x == null ? '' : U().kg(x)).join('–') : 'No range entered'}</i></span><b>${U().kg(v.v)} ${esc(v.u || '')}${flag(v) ? `<i data-f="${flag(v)}">${flag(v)}</i>` : ''}</b></li>`).join('')}</ul>` : ''}
    ${r.follow ? `<h2>Follow-up</h2><p class="fx-lead">${long(r.follow)}</p>` : ''}${r.notes ? `<h2>Notes</h2><p class="hx-notes">${esc(r.notes)}</p>` : ''}
    <div class="sh-foot"><button class="fx-quiet" data-hx="edit" data-id="${r.id}">Edit</button><button class="fx-text danger" data-hx="ask" data-id="${r.id}">Delete</button></div>`, { title: rx ? 'Prescription' : 'Report', kind: 'lower' });
  thumbs(el);
}
async function openFile(id, i) {
  const r = all().find(h => h.id === id), f = r.files[i], blob = await D().file(f.id).catch(() => null); if (!blob) return U().toast('This file is not on this phone. Connect to the internet and try again.');
  const u = URL.createObjectURL(blob); urls.push(u); const pdf = /pdf/.test(f.type), el = document.createElement('div'); el.className = 'hx-view'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', f.name);
  const ext = pdf ? '.pdf' : '.jpg', name = /\.[a-z0-9]{3,4}$/i.test(f.name) ? f.name : f.name + ext;
  el.innerHTML = `<header><button class="px-ic" data-hx="shut" aria-label="Close">${U().ICON.close}</button><b>${esc(f.name)}</b><button class="px-fin" data-hx="share">Share</button></header>${pdf ? `<div class="hx-open"><span class="hx-pdf">PDF</span><a class="fx-go" href="${u}" target="_blank" rel="noopener">Open PDF</a></div>` : `<div class="hx-pic"><img src="${u}" alt="${esc(f.name)}"></div>`}`;
  U().$('#fxSheet').append(el); el.file = new File([blob], name, { type: f.type }); el.url = u; U().$('button', el).focus();
  const pic = U().$('.hx-pic img', el); if (pic) pic.addEventListener('click', () => pic.classList.toggle('zoom'));
}
async function share(el) { try { if (navigator.canShare && navigator.canShare({ files: [el.file] })) return await navigator.share({ files: [el.file] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = el.url; a.download = el.file.name; a.click(); }

/* ───────── add and edit ───────── */
let draft = null;
const fileRow = () => `<div class="hx-files" id="hxFiles">${draft.files.map((f, i) => `<span>${file(f)}<button type="button" data-hx="unfile" data-i="${i}" aria-label="Remove ${esc(f.name)}">${U().ICON.minus}</button></span>`).join('')}<label class="hx-add">${U().ICON.plus}<span>${draft.files.length ? 'Add another' : 'Photo or PDF'}</span><input type="file" id="hxPick" accept="image/*,application/pdf" multiple></label></div>`;
const medRow = (m, i) => `<fieldset class="hx-row" data-med="${i}"><legend>Medicine ${i + 1}</legend><button type="button" class="fx-text" data-hx="unmed" data-i="${i}">Remove</button>${U().field('Name', `<input name="n" value="${esc(m.name)}" autocomplete="off">`)}${U().field('Dose', `<input name="d" value="${esc(m.dose)}" placeholder="40 mg, 1 tablet" autocomplete="off">`)}<div class="hx-chips" role="group" aria-label="When">${Object.keys(SLOT).map(s => `<label><input type="checkbox" name="w" value="${s}" ${(m.when || []).includes(s) ? 'checked' : ''}><span>${SLOT[s]}</span></label>`).join('')}</div><div class="hx-two">${U().field('Food', `<select name="f"><option value="">Any time</option><option value="after" ${m.food === 'after' ? 'selected' : ''}>After food</option><option value="before" ${m.food === 'before' ? 'selected' : ''}>Before food</option></select>`)}${U().field('For how many days', `<input name="t" type="text" inputmode="numeric" value="${m.until ? Math.round((U().parse(m.until) - U().parse(draft.date)) / 864e5) + 1 : ''}" placeholder="Ongoing">`)}</div></fieldset>`;
const valRow = (v, i) => `<fieldset class="hx-row" data-val="${i}"><legend>Result ${i + 1}</legend><button type="button" class="fx-text" data-hx="unval" data-i="${i}">Remove</button>${U().field('Test', `<input name="n" list="hxTests" value="${esc(v.n)}" autocomplete="off">`)}<div class="hx-two">${U().field('Value', `<input name="v" type="text" inputmode="decimal" value="${v.v == null ? '' : v.v}">`)}${U().field('Unit', `<input name="u" value="${esc(v.u)}" autocapitalize="none">`)}${U().field('Lab range from', `<input name="lo" type="text" inputmode="decimal" value="${v.lo == null ? '' : v.lo}">`)}${U().field('to', `<input name="hi" type="text" inputmode="decimal" value="${v.hi == null ? '' : v.hi}">`)}</div></fieldset>`;
function edit(type, id) {
  const old = id && all().find(h => h.id === id), rx = type === 'rx'; draft = old ? JSON.parse(JSON.stringify(old)) : { id: D().uid(), type, date: U().today(), files: [], ...(rx ? { doctor: '', spec: '', reason: '', follow: '', meds: [] } : { title: '', kind: KINDS[0], from: '', values: [] }), notes: '' }; draft.files = draft.files || []; draft.had = draft.files.map(f => f.id); draft.added = [];
  const f = U().field, names = [...new Set(rxs().map(r => r.doctor))];
  const el = U().openSheet(`<form class="fx-form" data-form="${type}" novalidate>${fileRow()}
    ${rx ? f('Doctor', `<input name="doctor" value="${esc(draft.doctor)}" list="hxDocsList" autocomplete="off">`) + `<datalist id="hxDocsList">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` + `<div class="hx-two">${f('Speciality', `<input name="spec" value="${esc(draft.spec)}" autocomplete="off">`)}${f('Visit date', `<input name="date" type="date" value="${draft.date}">`)}</div>` + f('What it was for', `<input name="reason" value="${esc(draft.reason)}" autocomplete="off">`) + `<h2>Medicines</h2><div id="hxMedRows">${draft.meds.map(medRow).join('')}</div><button type="button" class="fx-quiet" data-hx="addmed">Add a medicine</button>` + f('Next visit', `<input name="follow" type="date" value="${draft.follow || ''}">`)
      : f('Name', `<input name="title" value="${esc(draft.title)}" placeholder="Full body check-up" autocomplete="off">`) + `<div class="hx-two">${f('Type', `<select name="kind">${KINDS.map(k => `<option ${k === draft.kind ? 'selected' : ''}>${k}</option>`).join('')}</select>`)}${f('Date', `<input name="date" type="date" value="${draft.date}">`)}</div>` + f('Lab or hospital', `<input name="from" value="${esc(draft.from)}" autocomplete="off">`) + `<h2>Results to track</h2><p class="fx-note">Optional. Copy the numbers and the range printed on the report.</p><div id="hxValRows">${draft.values.map(valRow).join('')}</div><button type="button" class="fx-quiet" data-hx="addval">Add a result</button><datalist id="hxTests">${Object.keys(TESTS).map(t => `<option value="${t}">`).join('')}</datalist>`}
    ${f('Notes', `<textarea name="notes" rows="3">${esc(draft.notes)}</textarea>`)}<p class="fx-err" id="hxErr" role="alert" hidden></p><button class="fx-go wide">Save ${rx ? 'prescription' : 'report'}</button></form>`, { title: (old ? 'Edit ' : 'New ') + (rx ? 'prescription' : 'report'), kind: 'lower', form: true, end: () => { if (draft) { draft.added.forEach(i => D().dropFile(i)); draft = null; } } });
  thumbs(el);
}
const num = s => { const n = parseFloat(String(s).replace(',', '.')); return Number.isFinite(n) ? n : null; };
/* copy what is typed into the draft, so adding a row never loses it */
function pull(form) {
  const { $, $$ } = U(), v = n => { const i = form.elements[n]; return i && i.value != null ? i.value.trim() : ''; };
  draft.notes = v('notes'); draft.date = v('date') || draft.date;
  if (draft.type === 'rx') { ['doctor', 'spec', 'reason', 'follow'].forEach(k => { draft[k] = v(k); }); draft.meds = $$('[data-med]', form).map((r, i) => { const g = n => $(`[name="${n}"]`, r).value.trim(), days = parseInt(g('t'), 10); return { id: (draft.meds[i] || {}).id || D().uid(), name: g('n'), dose: g('d'), when: $$('[name="w"]:checked', r).map(c => c.value), food: g('f'), until: days > 0 ? plusDays(draft.date, days - 1) : '' }; }); }
  else { ['title', 'kind', 'from'].forEach(k => { draft[k] = v(k); }); draft.values = $$('[data-val]', form).map(r => { const g = n => $(`[name="${n}"]`, r).value.trim(); return { n: g('n'), v: num(g('v')), u: g('u'), lo: num(g('lo')), hi: num(g('hi')) }; }); }
}
function save(form) {
  const { $ } = U(); pull(form); const err = (m, n) => { const e = $('#hxErr'); e.textContent = m; e.hidden = false; const i = n && form.elements[n]; if (i) (i.focus ? i : i[0]).focus(); };
  if (draft.type === 'rx') { draft.doctor = draft.doctor.replace(/^dr\.?\s+/i, ''); if (!draft.doctor) return err('Add the doctor’s name', 'doctor'); draft.meds = draft.meds.filter(m => m.name); const m = draft.meds.find(x => !x.when.length); if (m) return err(`When do you take ${m.name}?`); }
  else { draft.values = draft.values.filter(v => v.n || v.v != null); const b = draft.values.find(v => !v.n || v.v == null); if (b) return err('Each result needs a test name and a value'); if (!draft.title) draft.title = draft.kind; if (!draft.files.length && !draft.values.length) return err('Add a photo, a PDF, or at least one result'); }
  const { had, added, ...r } = draft, l = all(), i = l.findIndex(h => h.id === r.id), left = new Set(r.files.map(f => f.id)); if (i < 0) l.push(r); else l[i] = r;
  try { keep(l); } catch { return err('This phone is out of storage'); }
  [...had, ...added].filter(x => !left.has(x)).forEach(x => D().dropFile(x)); draft = null; U().dirty(false); U().closeSheet(true); render(); U().toast('Saved');
}
async function pickFiles(input) {
  const form = input.closest('form'), files = [...input.files], d = draft; if (!files.length) return; pull(form); U().toast('Saving ' + (files.length > 1 ? files.length + ' files' : 'the file'));
  for (const f of files) { try { const x = await D().addFile(f); if (draft !== d) return D().dropFile(x.id); d.files.push(x); d.added.push(x.id); } catch (e) { U().toast(/quota|full/i.test(e.name + e.message) ? 'This phone is out of storage' : e.message); } }
  if (draft === d && d.added.length) { U().toast('Added'); U().dirty(true); redo('#hxFiles', fileRow()); }
}
function redo(sel, html) { const o = U().$(sel); o.outerHTML = html; thumbs(U().$(sel)); }
const rows = () => { const { $ } = U(); if (draft.type === 'rx') $('#hxMedRows').innerHTML = draft.meds.map(medRow).join(''); else $('#hxValRows').innerHTML = draft.values.map(valRow).join(''); U().dirty(true); };

/* ───────── events ───────── */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-hx], [data-dose]'); if (!b) return; const { $, $$ } = U(), d = b.dataset, form = b.closest('form');
  if (d.dose) { const T = D().get('taken', {}), t = U().today(), day = { ...(T[t] || {}) }; day[d.dose] = day[d.dose] ? 0 : 1; T[t] = day; D().put('taken', T); render(); $(`[data-dose="${d.dose}"]`).focus({ preventScroll: true }); return; }
  const i = +d.i, act = {
    'new-rx': () => edit('rx'), 'new-report': () => edit('report'), see: () => see(d.id), edit: () => edit(all().find(h => h.id === d.id).type, d.id), open: () => openFile(d.id, i), shut: () => b.closest('.hx-view').remove(), share: () => share(b.closest('.hx-view')),
    addmed: () => { pull(form); draft.meds.push({ id: D().uid(), name: '', dose: '', when: ['m'], food: 'after', until: '' }); rows(); $$('[data-med] [name="n"]').pop().focus(); }, unmed: () => { pull(form); draft.meds.splice(i, 1); rows(); },
    addval: () => { pull(form); draft.values.push({ n: '', v: null, u: '', lo: null, hi: null }); rows(); $$('[data-val] [name="n"]').pop().focus(); }, unval: () => { pull(form); draft.values.splice(i, 1); rows(); },
    unfile: () => { pull(form); draft.files.splice(i, 1); U().dirty(true); redo('#hxFiles', fileRow()); },
    stop: () => { const l = all(), m = l.find(h => h.id === d.id).meds.find(x => x.id === d.m); m.until = plusDays(U().today(), -1); keep(l); see(d.id); render(); U().toast(m.name + ' stopped'); },
    ask: () => { b.textContent = 'Yes, delete it for good'; d.hx = 'del'; },
    del: () => { const l = all(), r = l.find(h => h.id === d.id); if (l.length === 1) D().cleared('health'); keep(l.filter(h => h.id !== d.id)); (r.files || []).forEach(f => D().dropFile(f.id)); U().closeSheet(true); render(); U().toast('Deleted'); }
  }[d.hx]; if (act) act();
});
document.addEventListener('submit', e => { const f = e.target.closest('[data-form="rx"], [data-form="report"]'); if (f) { e.preventDefault(); save(f); } });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'hxPick') pickFiles(t); if (t.id === 'hxTest') { test = t.value; render(); } if (t.name === 'n' && t.closest('[data-val]') && TESTS[t.value]) { const u = U().$('[name="u"]', t.closest('[data-val]')); if (!u.value) u.value = TESTS[t.value]; } });
document.addEventListener('input', e => { if (e.target.id === 'hxFind') { find = e.target.value; shelf(); thumbs(U().$('#hxShelf')); } });
document.addEventListener('keydown', e => { const v = e.key === 'Escape' && document.querySelector('.hx-view'); if (v) { v.remove(); e.stopImmediatePropagation(); } }, true);
window.addEventListener('forge:sync', () => { if (U() && U().view() === 'health' && document.getElementById('fxSheet').hidden) render(); });
window.addEventListener('forge:view', () => { urls.splice(0).forEach(u => URL.revokeObjectURL(u)); if (U().view() === 'health') thumbs(U().$('#hxShelf')); });
window.forgeHealth = { render };
})();
