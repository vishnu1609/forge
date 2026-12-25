/* "Is my data safe?": compares every record on this phone with the private database, one by one. It only reads. Copying happens when the button is pressed. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, $ = s => document.querySelector(s);
const sets = d => Math.max(1, (String(d && d.reps || '').match(/\d+/g) || []).length || +(d && d.sets) || 0), one = () => 1;
/* [name, kinds, how much one record counts for] */
const ROWS = [['Workout sets', ['workout'], sets], ['Weigh-ins and waist', ['body'], one], ['Food days', ['fuel'], one], ['Health records', ['health'], one], ['Photos and files', ['file'], one], ['Plan, finished workouts and settings', null, one]];
let turn = 0, job = false, found = [];
const n0 = n => n.toLocaleString('en-US'), logs = n => `${n0(n)} ${n === 1 ? 'log' : 'logs'}`;
const line = (n, s, v, w) => `<div class="ck"><span>${n}<small>${s}</small></span><b class="${w ? 'w' : ''}">${v}</b></div>`;
function backupRow() { const b = D().get('backed', null), ok = b && !isNaN(new Date(b)), n = ok ? U().daysAgo(U().iso(new Date(b))) : 0; return line('Backup file', ok ? 'Saved ' + U().ago(U().iso(new Date(b))) : 'Never saved', !ok ? 'None' : n > 30 ? 'Old' : 'Good', !ok || n > 30); }
function draw(h, first) { const s = $('#fxSheet .sf'); if (!first && !s) return; if (first) U().openSheet(`<div class="rt sf" aria-live="polite">${h}</div>`, { title: 'Is my data safe?', kind: 'upper', end: () => { turn++; } }); else s.innerHTML = h; }
const foot = (a, t) => `<div class="rt-bt"><button class="fx-go" data-sf="${a}" ${job ? 'disabled' : ''}>${t}</button><button class="fx-quiet" data-sf="backup">Save backup</button></div>`;
const only = '<p class="fx-note">Notification settings, shopping ticks and your AI key stay only on this phone.</p>';
function group(R) {
  const named = ROWS.flatMap(r => r[1] || []);
  return ROWS.map(([name, kinds, size]) => { const o = { name, here: 0, there: 0, up: 0, down: 0 }; R.forEach(r => { if (!(kinds ? kinds.includes(r.kind) : !named.includes(r.kind))) return; if (r.here) o.here += size(r.here); if (r.there) o.there += size(r.there); if (r.to) o[r.to] += Math.max(r.here ? size(r.here) : 0, r.there ? size(r.there) : 0); }); return o; }).filter(o => o.here || o.there);
}
async function look(first, said) {
  const my = ++turn; draw(`<h1>Checking</h1><p class="rt-ld">Comparing this phone with your private database.</p>`, first); if (!first) $('#fxSheet').focus({ preventScroll: true });
  let r; try { r = await Promise.race([D().check(), new Promise((_, no) => setTimeout(() => no(new Error('late')), 25000))]); } catch (e) { r = { state: 'error', note: /late/.test(e.message) ? 'The database took too long to answer.' : D().why(e) }; }
  if (my !== turn || !$('#fxSheet .sf')) return;
  if (r.state === 'out') return draw(`<h1>Only on this phone</h1><p class="rt-ld">You are not signed in, so nothing new is being copied. If this phone is lost, so is anything not in a backup.</p>${backupRow()}${foot('sign', 'Sign in')}`);
  if (r.state === 'error') return draw(`<h1>Can’t check right now</h1><p class="rt-ld">${U().esc(r.note)}${/safe on this phone/.test(r.note) ? '' : ' Your logs are still on this phone.'}</p>${backupRow()}${foot('again', 'Check again')}`);
  found = r.rows; const G = group(r.rows), up = G.reduce((s, g) => s + g.up, 0), down = G.reduce((s, g) => s + g.down, 0);
  const body = G.map(g => line(g.name, `${n0(g.here)} here, ${n0(g.there)} in the database`, g.up ? `${n0(g.up)} to copy` : g.down ? `${n0(g.down)} to fetch` : 'Match', g.up || g.down)).join('') + backupRow();
  if (!G.length) return draw(`<h1>Nothing logged yet</h1><p class="rt-ld">Your first workout or weigh-in will show here.</p>${foot('again', 'Check again')}`);
  const head = up ? `<h1>${logs(up)} not copied yet</h1><p class="rt-ld">${said ? U().esc(said) : `${up === 1 ? 'It is' : 'They are'} safe on this phone. Copy ${up === 1 ? 'it' : 'them'} now so a lost phone can’t take ${up === 1 ? 'it' : 'them'}.`}</p>` : down ? `<h1>${logs(down)} to fetch</h1><p class="rt-ld">${said ? U().esc(said) : 'Everything here is copied. Your database also has changes from another device.'}</p>` : '<h1>Yes, all of it</h1><p class="rt-ld">Checked just now against your private database.</p>';
  draw(head + body + foot(up || down ? 'copy' : 'again', up ? 'Copy now' : down ? 'Fetch now' : 'Check again') + only);
}
async function copy(b) {
  if (job) return; job = true; b.disabled = true; b.textContent = 'Copying'; const my = turn;
  try { await D().mend(found.filter(r => r.to)); } finally { job = false; } if (my !== turn) return; const s = D().status(); look(false, s.state === 'error' ? s.note : '');
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-safe]')) return look(true);
  const b = e.target.closest('[data-sf]'); if (!b) return; const k = b.dataset.sf;
  if (k === 'again') look(); if (k === 'copy') copy(b); if (k === 'sign') { U().closeSheet(true); setTimeout(() => U().show('sync'), 350); }
  if (k === 'backup') { b.disabled = true; U().toast('Preparing your backup'); try { await D().backup(); } catch { U().toast('The backup could not be saved'); } if ($('#fxSheet .sf')) look(); }
});
})();
