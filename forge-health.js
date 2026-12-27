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
  U().hero('fxHealthHero', { kind: 'lower', bar: 'Health, private to you', title: tot ? (left ? left + ' left' : 'All taken') : 'Health', sub: tot ? (left ? `${due.s === now ? 'Now' : SLOT[due.s]}: ${due.list.find(x => !x.on).m.name}` : 'No more medicines today') : 'Reports and prescriptions in one place', facts: [R.length ? R.length + (R.length === 1 ? ' report' : ' reports') : '', V[0] ? `${drName(V[0].doctor)} ${inDays(V[0].follow)}` : ''], btn: '<button class="fx-go" data-hx="new-rx">Add prescription</button><button class="fx-quiet" data-hx="new-report">Add report</button>' });
  $('#hxMeds').dataset.kind = 'lower'; $('#hxNext').hidden = !X.length;
  $('#hxMeds').innerHTML = `<div class="fx-cardhead"><h2>Medicines today</h2><span>${tot ? `${tot - left} of ${tot} taken` : ''}</span></div>${tot ? G.map(g => `<h3 class="hx-slot">${SLOT[g.s]}</h3><ul class="fx-meals">${g.list.map(x => `<li><button role="checkbox" aria-checked="${x.on}" data-dose="${x.k}"><span class="fx-tick">${ICON.check}</span><span class="fx-n">${esc(x.m.name)}<i>${esc([x.m.dose, x.m.food ? x.m.food + ' food' : ''].filter(Boolean).join(' · ') || drName(x.m.rx.doctor))}</i></span></button></li>`).join('')}</ul>`).join('') : `<div class="fx-empty"><b>Nothing to take</b><p>Add a prescription with its medicines and they show here to tick off each day.</p></div>`}`;
  const soon = V.slice(0, 4); $('#hxNext').innerHTML = `<div class="fx-cardhead"><h2>Next visits</h2></div>${soon.length ? `<ul class="fx-recs">${soon.map(r => `<li><span>${esc(drName(r.doctor))}<i>${esc(r.spec || 'Follow-up')}</i></span><b>${U().shortDate(r.follow)}</b></li>`).join('')}</ul>` : '<div class="fx-empty"><b>No visits booked</b><p>Set a follow-up date on a prescription and it shows here.</p></div>'}`;
  const by = new Map(); X.forEach(r => { const k = drName(r.doctor).toLowerCase().replace(/[^a-z]/g, ''); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
  $('#hxDocs').innerHTML = `<div class="fx-cardhead"><h2>Doctors</h2><span>${X.length ? X.length + (X.length === 1 ? ' prescription' : ' prescriptions') : ''}</span></div>${by.size ? [...by.values()].map(l => `<details class="fx-more hx-doc" ${by.size < 3 ? 'open' : ''}><summary>${esc(drName(l[0].doctor))}<i>${esc(l.find(r => r.spec) ? l.find(r => r.spec).spec : '')}${l.find(r => r.spec) ? ', ' : ''}${l.length} ${l.length === 1 ? 'visit' : 'visits'}</i></summary><ul class="fx-lifts">${l.map(r => `<li><button data-hx="see" data-id="${r.id}"><span class="fx-n">${esc(r.reason || 'Prescription')}<i>${(r.meds || []).length ? r.meds.length + (r.meds.length === 1 ? ' medicine' : ' medicines') : 'No medicines listed'}</i></span><span class="fx-t"><b>${U().shortDate(r.date)}</b><i>${r.date.slice(0, 4)}</i></span></button></li>`).join('')}</ul></details>`).join('') : '<div class="fx-empty"><b>No prescriptions yet</b><p>Photograph one and FORGE files it under the doctor.</p></div>'}<button class="fx-quiet wide" data-hx="new-rx">Add prescription</button>`;
  $('#hxDocs').insertAdjacentHTML('beforeend', '<button class="rt-row" data-visit><span>One page for your doctor<i>Last 3 months, to show or send</i></span></button>');
  renderResults();
  $('#hxReports').innerHTML = `<div class="fx-cardhead"><h2>Reports</h2><span>${R.length || ''}</span></div>${R.length > 5 ? `<input id="hxFind" type="search" placeholder="Search reports" value="${esc(find)}" aria-label="Search reports">` : ''}<ul class="hx-shelf" id="hxShelf"></ul>${R.length ? '' : '<div class="fx-empty"><b>No reports yet</b><p>Blood tests, scans, bills: keep a photo or PDF of each one here.</p></div>'}<button class="fx-quiet wide" data-hx="new-report">Add report</button>`; shelf();
  const st = D().status(), c = D().config(), b = D().get('backed', null), n = X.length + R.length;
  $('#hxSafe').innerHTML = `<div class="fx-cardhead"><h2>Where this is kept</h2></div><p class="fx-lead">${st.state === 'synced' ? 'On this phone and in your private database.' : 'Only on this phone.'}</p><p class="fx-note">${st.state === 'synced' ? 'Only you can open it, after signing in.' : c.supabaseUrl ? 'Sign in to copy it to your private database.' : n ? `If you lose the phone or clear the browser, it is gone${b ? '. Last backup: ' + U().ago(U().iso(new Date(b))) : ''}.` : 'Connect a private database, or save a backup file, to keep a second copy.'}</p><button class="fx-quiet" data-go="sync">Backup and sync</button>`;
  thumbs($('#hxShelf'));
}
/* every tracked test: its values by date, only those in the unit used last, because mixing units would draw a false jump */
function series() {
  const by = new Map(); reports().slice().reverse().forEach(r => (r.values || []).forEach(v => { if (!v || !v.n || typeof v.v !== 'number') return; const k = v.n.trim().toLowerCase(); if (!by.has(k)) by.set(k, []); by.get(k).push({ ...v, date: r.date, y: v.v }); }));
  return [...by.values()].map(l => { const last = l[l.length - 1], unit = x => String(x.u || '').toLowerCase().replace(/\s|µ|μ/g, ''), d = {}; l.filter(x => unit(x) === unit(last)).forEach(x => { d[x.date] = x; }); return { n: last.n, u: last.u, last, pts: Object.values(d) }; }).sort((a, b) => b.last.date.localeCompare(a.last.date) || b.pts.length - a.pts.length);
}
const spark = p => { if (p.length < 2) return ''; const Y = p.map(x => x.y), lo = Math.min(...Y), k = Math.max(...Y) - lo || 1, t = p.map(x => +U().parse(x.date)), w = t[t.length - 1] - t[0] || 1, at = i => [(4 + (t[i] - t[0]) / w * 64).toFixed(1), (24 - (Y[i] - lo) / k * 20).toFixed(1)], e = at(p.length - 1); return `<svg class="hx-sp" viewBox="0 0 74 28" aria-hidden="true"><path d="${p.map((_, i) => (i ? 'L' : 'M') + at(i).join(' ')).join('')}"/><circle cx="${e[0]}" cy="${e[1]}" r="3.500"/></svg>`; };
const moved = s => { const p = s.pts; if (p.length < 2) return ''; const a = p[p.length - 2], d = Math.round((s.last.y - a.y) * 100) / 100; return d ? `${d > 0 ? 'Up' : 'Down'} ${U().kg(Math.abs(d))} since ${U().shortDate(a.date)}` : `Same as ${U().shortDate(a.date)}`; };
function renderResults() {
  const { $, ICON, kg } = U(), L = series(), out = L.filter(s => /High|Low/.test(flag(s.last))).length, el = $('#hxTrend'), add = '<button class="fx-quiet wide" data-hx="labs">Add blood test numbers</button>'; if (!L.some(s => s.n === test)) test = L.length ? L[0].n : null; el.hidden = false;
  if (!test) { el.innerHTML = `<div class="fx-cardhead"><h2>Results</h2></div><div class="fx-empty"><b>See your numbers move</b><p>Type the numbers from a blood test, like sugar, cholesterol or vitamin D. FORGE charts each one over time.</p></div>${add}`; return; }
  /* the limit these values come closest to is the one worth drawing */
  const s = L.find(x => x.n === test), l = s.last, near = v => Math.min(...s.pts.map(p => Math.abs(p.y - v))), lim = [['Upper limit ', l.hi], ['Lower limit ', l.lo]].filter(x => x[1] != null).sort((a, b) => near(a[1]) - near(b[1])).map(x => [x[0] + kg(x[1]), x[1]])[0] || null, f = flag(l), m = moved(s);
  el.innerHTML = `<div class="fx-cardhead"><h2>Results</h2><span>${L.some(x => flag(x.last)) ? out ? out + ' out of range' : 'All in range' : ''}</span></div><h3 class="hx-tn">${esc(s.n)}</h3><div id="hxNow"><p class="hx-val"><b>${kg(l.y)}<i> ${esc(l.u || '')}</i></b>${f ? `<span data-f="${f}">${f === 'In range' ? ICON.check : ''}${f}</span>` : ''}</p>${m ? `<p class="fx-note">${m}</p>` : ''}</div><div class="fx-chart" id="hxChart"></div>
    ${L.length > 1 ? `<ul class="hx-tests">${L.map(x => { const g = flag(x.last); return `<li><button data-hx="test" data-n="${esc(x.n)}" aria-pressed="${x.n === test}"><span class="fx-n">${esc(x.n)}<i>${U().shortDate(x.last.date)}</i></span>${spark(x.pts)}<span class="fx-t"><b>${kg(x.last.y)}</b><i ${g ? `data-f="${g}"` : ''}>${g || esc(x.u || '')}</i></span></button></li>`; }).join('')}</ul>` : ''}${add}`;
  U().lineChart($('#hxChart'), s.pts, { title: s.n, unit: esc(l.u || ''), col: s.n, min: Math.max(.5, Math.abs(l.y) * .1), h: 190, goal: lim, color: '#ff2d78', empty: '' });
}
/* ───────── type a whole blood test at once ───────── */
const FIRST = ['HbA1c', 'Fasting glucose', 'Total cholesterol', 'LDL', 'HDL', 'Triglycerides', 'Vitamin D', 'Vitamin B12', 'Uric acid'];
let lab = [];
const labRow = (x, i) => `<div class="lb-row" data-lb="${i}"><label for="lb${i}">${esc(x.n)}<i>${x.last ? `Last ${U().kg(x.last.y)} on ${U().shortDate(x.last.date)}` : esc(x.u)}</i></label><input id="lb${i}" name="v${i}" type="text" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="${esc(x.u)}"><div class="lb-rg" hidden><span>Lab range</span><input name="lo${i}" type="text" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="from" aria-label="${esc(x.n)} lab range from" value="${x.lo == null ? '' : x.lo}"><input name="hi${i}" type="text" inputmode="decimal" autocomplete="off" maxlength="8" placeholder="to" aria-label="${esc(x.n)} lab range to" value="${x.hi == null ? '' : x.hi}"><span>${esc(x.u)}</span></div></div>`;
function labs() {
  const had = series(), key = n => n.toLowerCase(), first = [...new Set([...had.map(s => s.n), ...FIRST])].filter((n, i, a) => a.findIndex(q => key(q) === key(n)) === i), rest = Object.keys(TESTS).filter(n => !first.some(q => key(q) === key(n)));
  lab = [...first, ...rest].map(n => { const s = had.find(q => key(q.n) === key(n)); return { n, u: s ? s.u || '' : TESTS[n], last: s && s.last, lo: s ? s.last.lo : null, hi: s ? s.last.hi : null }; });
  U().openSheet(`<h1>Blood test</h1><p class="sh-sub">Fill in only what is on your report.</p><form class="fx-form" data-form="labs" novalidate><div class="hx-two">${U().field('Date', `<input name="date" type="date" value="${U().today()}" max="${U().today()}">`)}${U().field('Lab', `<input name="from" autocomplete="off" maxlength="60">`)}</div><div>${lab.slice(0, first.length).map(labRow).join('')}</div>${rest.length ? `<details class="fx-more"><summary>More tests</summary>${lab.slice(first.length).map((x, i) => labRow(x, i + first.length)).join('')}</details>` : ''}<p class="fx-err" id="lbErr" role="alert" hidden></p><button class="fx-go wide">Save</button></form><p class="fx-note">Check that the unit matches your report. If it does not, or the test is not listed, use Add report. These numbers never go to the AI coach.</p>`, { title: 'Blood test', kind: 'lower', form: true });
}
function saveLabs(f) {
  const e = U().$('#lbErr'), err = (m, n) => { e.textContent = m; e.hidden = false; const i = f.elements[n]; if (i) { const d = i.closest('details'); if (d) d.open = true; i.focus(); } }, val = n => f.elements[n].value.trim(), ok = t => /^\d+([.,]\d+)?$/.test(t), out = [];
  for (let i = 0; i < lab.length; i++) { const v = val('v' + i); if (!v) continue; if (!ok(v)) return err(`${lab[i].n} should be a plain number.`, 'v' + i); const R = ['lo', 'hi'].map(k => val(k + i)); if (R.some(t => t && !ok(t))) return err(`Check the lab range for ${lab[i].n}.`, 'lo' + i); const [lo, hi] = R.map(t => t ? num(t) : null); if (lo != null && hi != null && lo >= hi) return err(`The lab range for ${lab[i].n} is the wrong way round.`, 'lo' + i); out.push({ n: lab[i].n, v: num(v), u: lab[i].u, lo, hi }); }
  if (!out.length) return err('Fill in at least one number.', 'v0'); const date = val('date'); if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > U().today()) return err('Choose the date of the test.', 'date');
  try { keep([...all(), { id: D().uid(), type: 'report', date, files: [], title: 'Blood test', kind: 'Blood test', from: val('from'), values: out, notes: '' }]); } catch { return err('This phone is out of storage'); }
  test = out[0].n; U().dirty(false); U().closeSheet(true); render(); U().toast(`${out.length} ${out.length === 1 ? 'result' : 'results'} saved`);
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
    labs, test: () => { test = d.n; renderResults(); const n = $$('[data-hx="test"]').find(x => x.dataset.n === test); if (n) n.focus({ preventScroll: true }); },
    'new-rx': () => edit('rx'), 'new-report': () => edit('report'), see: () => see(d.id), edit: () => edit(all().find(h => h.id === d.id).type, d.id), open: () => openFile(d.id, i), shut: () => b.closest('.hx-view').remove(), share: () => share(b.closest('.hx-view')),
    addmed: () => { pull(form); draft.meds.push({ id: D().uid(), name: '', dose: '', when: ['m'], food: 'after', until: '' }); rows(); $$('[data-med] [name="n"]').pop().focus(); }, unmed: () => { pull(form); draft.meds.splice(i, 1); rows(); },
    addval: () => { pull(form); draft.values.push({ n: '', v: null, u: '', lo: null, hi: null }); rows(); $$('[data-val] [name="n"]').pop().focus(); }, unval: () => { pull(form); draft.values.splice(i, 1); rows(); },
    unfile: () => { pull(form); draft.files.splice(i, 1); U().dirty(true); redo('#hxFiles', fileRow()); },
    stop: () => { const l = all(), m = l.find(h => h.id === d.id).meds.find(x => x.id === d.m); m.until = plusDays(U().today(), -1); keep(l); see(d.id); render(); U().toast(m.name + ' stopped'); },
    ask: () => { b.textContent = 'Yes, delete it for good'; d.hx = 'del'; },
    del: () => { const l = all(), r = l.find(h => h.id === d.id); if (l.length === 1) D().cleared('health'); keep(l.filter(h => h.id !== d.id)); (r.files || []).forEach(f => D().dropFile(f.id)); U().closeSheet(true); render(); U().toast('Deleted'); }
  }[d.hx]; if (act) act();
});
document.addEventListener('submit', e => { const f = e.target.closest('[data-form="rx"], [data-form="report"]'); if (f) { e.preventDefault(); save(f); } const l = e.target.closest('[data-form="labs"]'); if (l) { e.preventDefault(); saveLabs(l); } });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'hxPick') pickFiles(t); if (t.name === 'n' && t.closest('[data-val]') && TESTS[t.value]) { const u = U().$('[name="u"]', t.closest('[data-val]')); if (!u.value) u.value = TESTS[t.value]; } });
document.addEventListener('input', e => { const lb = e.target.closest('[data-lb]'); if (lb && /^v\d/.test(e.target.name)) lb.querySelector('.lb-rg').hidden = !e.target.value.trim(); if (e.target.id === 'hxFind') { find = e.target.value; shelf(); thumbs(U().$('#hxShelf')); } });
document.addEventListener('keydown', e => { const v = e.key === 'Escape' && document.querySelector('.hx-view'); if (v) { v.remove(); e.stopImmediatePropagation(); } }, true);
window.addEventListener('forge:sync', () => { if (U() && U().view() === 'health' && document.getElementById('fxSheet').hidden) render(); });
window.addEventListener('forge:view', () => { urls.splice(0).forEach(u => URL.revokeObjectURL(u)); if (U().view() === 'health') thumbs(U().$('#hxShelf')); });
window.forgeHealth = { render, series, flag, visits, meds: medsNow, dose: doseLine, dr: drName };
})();
