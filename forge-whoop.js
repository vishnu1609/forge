/* WHOOP page. Every call goes through the "whoop" function in the person's own Supabase project (supabase/functions/whoop),
   which holds the client secret and the tokens. This page only ever sees the scores. */
(function () {
'use strict';
const U = () => window.forgeUI, St = () => window.forgeStore, $ = s => document.querySelector(s);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem('forge_' + k)) || d; } catch { return d; } };
const write = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
const home = () => location.origin + location.pathname.replace(/index\.html$/, '');
let at = 'load', data = null, err = '', busy = false, last = 0, pulling = '';

/* coming back from WHOOP: take the one-time code out of the address before anything else reads it */
const q = new URLSearchParams(location.search); let back = null;
if (read('whoop_wait', 0) && (q.get('code') || q.get('error'))) { back = { code: q.get('code'), state: q.get('state') }; history.replaceState(null, '', location.pathname + '#whoop'); }
localStorage.removeItem('forge_whoop_wait');

const SAY = {
  table: 'The database table for WHOOP is missing. Run the setup script again (step 3).', secrets: 'The function is live, but the WHOOP client ID and secret are not saved in Supabase yet (step 5).',
  refused: 'WHOOP did not accept the sign-in. Check the client secret, and that the redirect address matches exactly.', expired: 'That sign-in took too long. Try again.',
  busy: 'WHOOP is not answering right now. Try again in a few minutes.', redirect: 'FORGE has to be open on its https address to connect.'
};
async function call(body) {
  const c = await St().signedIn(); if (!c) return { error: 'signin' };
  try {
    const { data, error } = await c.sb.functions.invoke('whoop', { body }); if (!error) return data || { error: 'failed' };
    const r = error.context; if (r && r.status === 404) return { error: 'missing' }; if (r && r.status === 401) return { error: 'signin' };
    return { error: navigator.onLine === false ? 'offline' : r && r.status ? 'failed' : 'missing' };
  } catch { return { error: navigator.onLine === false ? 'offline' : 'failed' }; }
}
function take(r) {
  err = '';
  if (r.connected) { at = 'on'; if (Array.isArray(r.recovery)) { data = trim(r); write('whoop', data); last = Date.now(); } dropOld(); }
  else if (r.connected === false) { at = 'off'; data = null; localStorage.removeItem('forge_whoop'); localStorage.removeItem('forge_whoop_history'); if (r.again) err = 'WHOOP signed FORGE out. Connect again.'; }
  else if (r.error === 'signin') at = 'signin';
  else if (['missing', 'secrets', 'table'].includes(r.error)) { at = 'setup'; err = SAY[r.error] || ''; }
  else { err = r.error === 'offline' ? 'No connection. Showing the last scores.' : SAY[r.error] || 'That did not work. Try again.'; at = data ? 'on' : at === 'load' ? 'off' : at; }
}
/* the first version kept the client secret and tokens on the phone. Once the safe way works they are not needed. */
function dropOld() { const c = read('cloud_config', {}); if (c.whoopClientSecret || c.whoopToken || c.whoopClientId) { delete c.whoopClientSecret; delete c.whoopToken; delete c.whoopClientId; write('cloud_config', c); } }
const n = (v, d = 0) => typeof v === 'number' && isFinite(v) ? +v.toFixed(d) : null;
function trim(r) {
  const ok = x => x && x.score_state === 'SCORED' && x.score, R = r.recovery.filter(ok), C = r.cycle.filter(ok)[0], S = r.sleep.filter(x => ok(x) && !x.nap)[0], g = S && S.score.stage_summary, h = v => n((v || 0) / 36e5, 1);
  const W = (r.workout || []).filter(ok).slice(0, 5).map(x => ({ d: U().iso(new Date(x.start)), t: String(x.sport_name || 'Workout'), s: n(x.score.strain, 1), hr: n(x.score.average_heart_rate), m: Math.round((Date.parse(x.end) - Date.parse(x.start)) / 6e4) }));
  return { at: Date.now(), work: W, pending: !!(r.recovery[0] && r.recovery[0].score_state === 'PENDING_SCORE'),
    days: R.slice(0, 7).reverse().map(x => ({ d: U().iso(new Date(x.created_at)), v: n(x.score.recovery_score) })),
    rec: R[0] ? { v: n(R[0].score.recovery_score), hrv: n(R[0].score.hrv_rmssd_milli), rhr: n(R[0].score.resting_heart_rate), o2: n(R[0].score.spo2_percentage, 1), day: U().iso(new Date(R[0].created_at)) } : null,
    strain: C ? { v: n(C.score.strain, 1), hr: n(C.score.average_heart_rate) } : null,
    sleep: S ? { v: n(S.score.sleep_performance_percentage), eff: n(S.score.sleep_efficiency_percentage), st: g ? [['Deep', h(g.total_slow_wave_sleep_time_milli)], ['REM', h(g.total_rem_sleep_time_milli)], ['Light', h(g.total_light_sleep_time_milli)], ['Awake', h(g.total_awake_time_milli)]] : [] } : null };
}
const zone = v => v >= 67 ? ['hi', 'Recovered', 'Good day for your heavy lifts.'] : v >= 34 ? ['mid', 'Okay', 'Train as planned. Skip extra sets.'] : ['lo', 'Low', 'Keep it light, or rest and sleep early.'];
const big = l => `<dl class="fx-big">${l.map(([t, v, u]) => `<div><dd>${v == null ? '–' : v}<small>${v == null ? '' : u}</small></dd><dt>${t}</dt></div>`).join('')}</dl>`;

function steps() {
  const li = (t, b) => `<li>${t}${b || ''}</li>`, b = (k, t) => `<button class="fx-quiet" data-whoop="${k}">${t}</button>`;
  return `<p class="fx-note">One-time setup. Your WHOOP secret goes into your own Supabase project, never into FORGE.</p><ol class="fx-num">${
    li('At developer.whoop.com, create an app. Tick recovery, cycles, sleep, workout, body measurement and offline')}${li('Paste this as its redirect address', b('redirect', 'Copy address'))}${li('In Supabase, open SQL Editor, paste the setup script, press Run', '<button class="fx-quiet" data-sync="sql">Copy setup script</button>')}${
    li('Open Edge Functions, create one named <b>whoop</b>, paste this code, deploy, and turn Verify JWT off', b('code', 'Copy function code'))}${li('Under Edge Functions, Secrets, add <b>WHOOP_CLIENT_ID</b> and <b>WHOOP_CLIENT_SECRET</b> from your WHOOP app')}</ol><button class="fx-go wide" data-whoop="check">I’ve done this</button>`;
}
function render() {
  const g = $('#fxWhoopGrid'); if (!g || !U()) return; const { card, esc, ago } = U(), e = err ? `<p class="fx-err" role="alert">${esc(err)}</p>` : ''; g.setAttribute('aria-busy', busy);
  if (at === 'on' && data) {
    const r = data.rec, z = r && zone(r.v), s = data.sleep, old = r && U().daysAgo(r.day) > 0;
    g.innerHTML = card('fx-7', 'Recovery', r ? `<div class="wh-top ${z[0]}"><strong>${r.v}<small>%</small></strong><p><b>${z[1]}</b>${z[2]}</p></div>${data.pending || old ? `<p class="fx-note">${data.pending ? 'Today’s score is still being worked out. This is the last one.' : 'No score for today yet.'}</p>` : ''}${big([['HRV', r.hrv, ' ms'], ['Resting heart rate', r.rhr, ' bpm'], ['Blood oxygen', r.o2, '%']])}` : '<p class="fx-note">No recovery score yet. Wear your WHOOP to sleep tonight.</p>', r ? ago(r.day) : '')
      + card('fx-5', 'Strain', data.strain ? `<div class="wh-top"><strong>${data.strain.v}</strong><p><b>of 21</b>Average heart rate ${data.strain.hr == null ? '–' : data.strain.hr} bpm</p></div>` : '<p class="fx-note">No strain score yet.</p>', 'This cycle')
      + card('fx-7', 'Sleep', s ? `<div class="wh-top"><strong>${s.v == null ? '–' : s.v}<small>%</small></strong><p><b>of the sleep you needed</b>${s.eff == null ? '' : s.eff + '% of time in bed asleep'}</p></div><ul class="fx-recs">${s.st.map(x => `<li><span>${x[0]}</span><b>${x[1]} h</b></li>`).join('')}</ul>` : '<p class="fx-note">No sleep recorded yet.</p>', 'Last sleep')
      + card('fx-5', 'Recovery, last 7', data.days.length ? `<ol class="wh-days">${data.days.map(d => `<li class="${zone(d.v)[0]}"><b>${d.v}</b><i style="height:${Math.max(4, d.v)}%"></i><span>${U().parse(d.d).toLocaleDateString('en', { weekday: 'short' })}</span></li>`).join('')}</ol>` : '<p class="fx-note">Scores show here after a few nights.</p>')
      + card('fx-span', 'Workouts', data.work && data.work.length ? `<ul class="fx-recs">${data.work.map(w => `<li><span>${esc(w.t[0].toUpperCase() + w.t.slice(1))}<i>${ago(w.d)}, ${w.m} min${w.hr == null ? '' : ', average ' + w.hr + ' bpm'}</i></span><b>${w.s} strain</b></li>`).join('')}</ul>` : '<p class="fx-note">No WHOOP workouts yet.</p>', 'Last 5')
      + `<div class="fx-span">${e}<p class="fx-note" id="whHist">${esc(saved())}</p><div class="fx-row"><button class="fx-go" data-whoop="check" ${busy ? 'disabled' : ''}>${busy ? 'Updating' : 'Update now'}</button><button class="fx-quiet" data-whoop="out">Disconnect</button></div></div>`; return;
  }
  const c = St().config(), db = c.supabaseUrl && c.supabaseKey;
  g.innerHTML = at === 'load' || at === 'on' ? card('fx-span', 'WHOOP', '<p class="fx-note">Checking your connection</p>')
    : at === 'signin' ? card('fx-span', 'WHOOP', `<p class="fx-lead">${db ? 'Sign in to your database first.' : 'Connect your private database first.'}</p><p class="fx-note">WHOOP only talks to a server, and your free Supabase project is that server.</p><button class="fx-go wide" data-go="sync">${db ? 'Sign in' : 'Set it up'}</button>`)
    : at === 'setup' ? card('fx-span', 'Set up WHOOP', e + steps())
    : card('fx-span', 'WHOOP', `<p class="fx-lead">See recovery, strain and sleep next to your training.</p><p class="fx-note">You sign in on WHOOP’s own page. FORGE never sees your password.</p>${e}<button class="fx-go wide" data-whoop="connect" ${busy ? 'disabled' : ''}>Connect WHOOP</button>`);
}
async function run(body) { if (busy) return null; busy = true; render(); const r = await call(body); busy = false; take(r); render(); return r; }
/* copy the whole WHOOP history into the private database once, then only what is new (with a week's overlap for late scores) */
async function pull() {
  if (pulling) return; const h = read('whoop_history', {}), began = Date.now(), since = h.at ? new Date(h.at - 6048e5).toISOString() : ''; let n = 0, waits = 0; pulling = 'Copying your history';
  const c = await St().signedIn(); if (!c) { pulling = ''; return; }
  try {
    for (const kind of ['recovery', 'cycle', 'sleep', 'workout']) for (let next = ''; ;) {
      const r = await call({ do: 'pull', kind, next, since }); if (!r.connected) throw r; n += r.saved; pulling = `Copying your history: ${n} so far`; foot();
      if (r.wait) { if (++waits > 12) throw r; await new Promise(f => setTimeout(f, 20000)); } next = r.next; if (!next && !r.wait) break;
    }
    write('whoop_history', { at: began, user: c.user.id }); pulling = '';
  } catch { pulling = ''; }
  try { const { count } = await c.sb.from('forge_whoop_data').select('id', { count: 'exact', head: true }); if (count != null) write('whoop_history', { ...read('whoop_history', {}), n: count }); } catch { /* the number is only for show */ }
  foot();
}
const saved = () => { const h = read('whoop_history', {}); return pulling || (h.at ? `${h.n ? h.n.toLocaleString('en-US') + ' records' : 'Your full history'} saved in your private database. New scores are added when you open FORGE.` : 'Your full history has not been copied yet.'); };
function foot() { const e = $('#whHist'); if (e) e.textContent = saved(); }
const due = () => Date.now() - (read('whoop_history', {}).at || 0) > 432e5;
async function open() {
  if (!data) { const d = read('whoop', null); if (d && d.at && 'rec' in d) { data = d; at = 'on'; } } render();
  if (back) { const b = back; back = null; if (!b.code) { at = 'off'; err = 'WHOOP was not connected.'; render(); return; } const r = await run({ do: 'finish', code: b.code, state: b.state }); if (!r || !r.connected) return; U().toast('WHOOP connected'); }
  if (Date.now() - last > 3e5) await run({ do: 'data' }); if (at === 'on' && due()) pull();
}
async function copy(text, done) { try { await navigator.clipboard.writeText(text); U().toast(done); } catch { U().toast('Could not copy. Address: ' + text.slice(0, 80)); } }
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-whoop]'); if (!b) return; const k = b.dataset.whoop;
  if (k === 'redirect') copy(home(), 'Copied. Paste it in your WHOOP app.');
  if (k === 'code') { try { const r = await fetch('supabase/functions/whoop/index.ts'); if (!r.ok) throw 0; copy(await r.text(), 'Copied. Paste it in the function editor.'); } catch { U().toast('No connection. Try again.'); } }
  if (k === 'check') { const r = await run({ do: 'data' }); if (r && r.connected) pull(); }
  if (k === 'connect') { if (busy) return; busy = true; render(); const r = await call({ do: 'start', redirect: home() }); busy = false; if (r.url && r.url.startsWith('https://api.prod.whoop.com/')) { write('whoop_wait', 1); location.href = r.url; return; } take(r); render(); }
  if (k === 'out') { if (b.dataset.sure) { const r = await run({ do: 'disconnect' }); if (r && r.connected === false) U().toast('WHOOP disconnected'); } else { b.dataset.sure = 1; b.textContent = 'Tap again to disconnect'; } }
});
/* keep the history fresh even when the WHOOP page is not opened */
document.addEventListener('DOMContentLoaded', () => setTimeout(() => { if (read('whoop', null) && read('whoop_history', {}).at && due()) pull(); }, 6000));
window.forgeWhoop = { open, render };
})();
