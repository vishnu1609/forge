/* One page for a doctor's visit: results, medicines, weight, training and his own questions. The PDF is made on the phone and leaves it only when shared.
   What is left out and the questions are kept in program.visit, so they sync like the plan. Nothing here goes to the coach. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, H = () => window.forgeHealth, $ = s => document.querySelector(s), DAY = 864e5, BACK = 91, esc = s => U().esc(s);
const PART = [['results', 'Test results'], ['meds', 'Medicines'], ['body', 'Weight and waist'], ['train', 'Training'], ['ask', 'My questions']];
const day = d => U().parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.slice(0, 4) === U().today().slice(0, 4) ? {} : { year: 'numeric' }) }), sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + U().kg(Math.abs(Math.round(v * 10) / 10));
const prefs = () => { const v = (D().get('program', null) || {}).visit || {}; return { off: Array.isArray(v.off) ? v.off.filter(x => PART.some(p => p[0] === x)) : [], ask: (Array.isArray(v.ask) ? v.ask : []).map(x => String(x).slice(0, 200)).filter(Boolean).slice(0, 10), name: String(v.name || '').slice(0, 60) }; };
/* doses that were due and doses ticked, from the first day anything was ticked, up to yesterday */
function doses(m, from) {
  const T = D().get('taken', {}), used = Object.keys(T).filter(d => T[d] && Object.keys(T[d]).length).sort()[0], to = U().act.dayAt(U().today(), -1); if (!used) return null;
  let d = [from, m.rx.date, used].sort().pop(), due = 0, got = 0; for (; d <= to && (!m.until || d <= m.until); d = U().act.dayAt(d, 1)) (m.when || []).forEach(s => { due++; if (T[d] && T[d][m.id + ':' + s]) got++; }); return due ? { due, got } : null;
}
function build() {
  const u = U(), t = u.today(), from = u.act.dayAt(t, -BACK), p = prefs(), out = [], add = (k, n, s, v, w) => { if (!p.off.includes(k)) out.push({ k, n, s, v, w }); };
  H().series().filter(s => s.last.date >= from && s.last.date <= t).forEach(s => { const f = H().flag(s.last), a = s.pts.length > 1 && s.pts[s.pts.length - 2]; add('results', s.n, `${u.kg(s.last.y)} ${s.u || ''} on ${day(s.last.date)}`.replace(/ +/g, ' ') + (a ? `, was ${u.kg(a.y)}` : ''), f, f === 'High' || f === 'Low'); });
  H().meds().forEach(m => { const o = doses(m, from); add('meds', m.name, [H().dose(m), o ? `${o.got} of ${o.due} doses ticked` : 'no doses ticked in FORGE'].filter(Boolean).join(', '), o ? Math.round(o.got / o.due * 100) + '%' : ''); });
  [['Weight', 'weight', 'kg'], ['Waist', 'waist', 'in']].forEach(([n, k, un]) => { const L = u.bodyLog(k).filter(x => x.date >= from && x.date <= t), a = L[0], b = L[L.length - 1]; if (b) add('body', n, a === b ? `${u.kg(b.y)} ${un} on ${day(b.date)}` : `${u.kg(a.y)} ${un} on ${day(a.date)}, ${u.kg(b.y)} ${un} on ${day(b.date)}`, a === b ? '' : `${sign(b.y - a.y)} ${un}`); });
  const n = new Set(D().get('workout', []).filter(l => l && l.date >= from && l.date <= t).map(l => l.date)).size; if (n) add('train', 'Training', 'Days trained', String(n));
  if (p.ask.length) add('ask', 'My questions', p.ask, String(p.ask.length)); return { from, to: t, rows: out, p };
}
function open(again) {
  const r = build(), v = H().visits()[0], html = `<div class="rt vs"><h1>Last 3 months</h1><p class="rt-ld">${v ? `For ${esc(H().dr(v.doctor))}, ${day(v.follow)}. ` : ''}One page to show or send. It leaves this phone only if you share it.</p>${r.rows.length ? r.rows.map(x => `<div class="ck"><span>${esc(x.n)}<small>${Array.isArray(x.s) ? x.s.map(esc).join('<br>') : esc(x.s)}</small></span><b class="${x.w ? 'w' : ''}">${esc(x.v || '')}</b></div>`).join('') : '<p class="fx-note">Nothing to show yet. Blood test numbers, medicines, weigh-ins and workouts from the last three months appear here.</p>'}<div class="rt-bt"><button class="fx-go" data-vs="pdf" ${r.rows.length ? '' : 'disabled'}>Share as PDF</button><button class="fx-quiet" data-vs="edit">Edit</button></div><p class="fx-note">Made from what you logged. High and Low use the range on your lab report.</p></div>`;
  U().openSheet(html, { title: 'For your visit', kind: 'lower' });
}
function edit() {
  const p = prefs(); U().openSheet(`<h1>Edit the page</h1><form class="fx-form" data-form="visit">${U().field('Your name', `<input name="name" value="${esc(p.name)}" maxlength="60" autocomplete="name">`, 'Optional. Printed at the top of the PDF.')}${U().field('My questions', `<textarea name="ask" rows="4" maxlength="1200" placeholder="Can I stop the vitamin D now?">${esc(p.ask.join('\n'))}</textarea>`, 'One on each line.')}<fieldset class="vs-f"><legend>Show on the page</legend>${PART.map(([k, t]) => `<label><input type="checkbox" name="on" value="${k}" ${p.off.includes(k) ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset><button class="fx-go wide">Save</button></form>`, { title: 'For your visit', kind: 'lower', form: true });
}

/* ───────── the PDF: A4 pages drawn on a canvas, so Telugu and every other script prints as the phone shows it ───────── */
const W = 1240, HT = 1754, M = 96;
function pages(r) {
  const out = []; let c, x, y; const font = (w, s) => { x.font = `${w} ${s}px "Space Grotesk", system-ui, sans-serif`; };
  const sheet = () => { c = document.createElement('canvas'); c.width = W; c.height = HT; x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, HT); x.fillStyle = '#111'; x.textBaseline = 'alphabetic'; y = M + 40; out.push(c); };
  const wrap = (t, w) => { const L = []; let l = ''; String(t).split(/\s+/).forEach(q => { while (x.measureText(q).width > w) { let k = q.length; while (k > 1 && x.measureText(q.slice(0, k)).width > w) k--; if (l) L.push(l); l = ''; L.push(q.slice(0, k)); q = q.slice(k); } const n = l ? l + ' ' + q : q; if (x.measureText(n).width > w) { L.push(l); l = q; } else l = n; }); if (l) L.push(l); return L; };
  sheet(); font(700, 52); x.fillText(r.p.name || 'Health summary', M, y); y += 48; font(400, 28); x.fillStyle = '#444'; x.fillText(`${day(r.from)} to ${day(r.to)} ${r.to.slice(0, 4)}. Logged by the patient in the FORGE app.`, M, y); y += 30;
  PART.forEach(([k, t]) => {
    const R = r.rows.filter(q => q.k === k); if (!R.length) return; if (y > HT - 280) sheet(); y += 62; x.fillStyle = '#111'; font(700, 34); x.fillText(t, M, y); y += 16;
    (k === 'ask' ? R[0].s.map((s, i) => ({ n: `${i + 1}. ${s}`, s: '', v: '' })) : R).forEach(q => {
      font(700, 30); const vw = q.v ? x.measureText(q.v).width + 40 : 0, N = wrap(q.n, W - 2 * M - vw); font(400, 28); const S = q.s ? wrap(q.s, W - 2 * M - vw) : [], h = 24 + (N.length + S.length) * 40; if (y + h > HT - M) sheet();
      x.fillStyle = '#ccc'; x.fillRect(M, y, W - 2 * M, 2); let z = y + 46; x.fillStyle = '#111'; font(k === 'ask' ? 400 : 700, 30); if (q.v) { font(700, 30); x.textAlign = 'right'; x.fillText(q.v, W - M, z); x.textAlign = 'left'; } N.forEach(l => { x.fillText(l, M, z); z += 40; }); x.fillStyle = '#444'; font(400, 28); S.forEach(l => { x.fillText(l, M, z); z += 40; }); y += h;
    });
  });
  return out;
}
async function pdf(r) {
  await Promise.all([400, 700].map(w => document.fonts.load(`${w} 30px "Space Grotesk"`).catch(() => {}))); const C = pages(r), enc = new TextEncoder(), parts = [], at = []; let n = 0;
  const put = b => { b = typeof b === 'string' ? enc.encode(b) : b; parts.push(b); n += b.length; }, obj = (i, f) => { at[i] = n; put(`${i} 0 obj\n`); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>')); obj(2, () => put(`<< /Type /Pages /Kids [${C.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${C.length} >>`));
  for (let i = 0; i < C.length; i++) {
    const k = 3 + i * 3, b = await new Promise(ok => C[i].toBlob(ok, 'image/jpeg', .9)); if (!b) throw new Error('no picture'); const img = new Uint8Array(await b.arrayBuffer()), draw = 'q 595 0 0 842 0 0 cm /I Do Q';
    obj(k, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /I ${k + 1} 0 R >> >> /Contents ${k + 2} 0 R >>`)); obj(k + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${HT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); put(img); put('\nendstream'); }); obj(k + 2, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
  }
  const x = n; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${at.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new File(parts, `health-summary-${r.to}.pdf`, { type: 'application/pdf' });
}
async function share(b) {
  b.disabled = true; let f; try { f = await pdf(build()); } catch (e) { console.warn('FORGE visit', e); U().toast('The PDF could not be made'); } b.disabled = false; if (!f) return;
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
document.addEventListener('click', e => { if (e.target.closest('[data-visit]')) return open(); const b = e.target.closest('[data-vs]'); if (!b) return; if (b.dataset.vs === 'edit') edit(); else share(b); });
document.addEventListener('submit', e => { const f = e.target.closest('[data-form="visit"]'); if (!f) return; e.preventDefault(); const on = [...f.querySelectorAll('[name="on"]:checked')].map(i => i.value); D().put('program', { ...(D().get('program', null) || {}), visit: { off: PART.map(p => p[0]).filter(k => !on.includes(k)), ask: f.elements.ask.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 10), name: f.elements.name.value.trim() } }); U().dirty(false); open(); U().toast('Saved'); });
document.addEventListener('input', e => { if (e.target.closest('[data-form="visit"]')) U().dirty(true); });
window.forgeVisit = { build, pdf };
})();
