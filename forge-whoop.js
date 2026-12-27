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
    const { data, error } = await c.sb.functions.invoke('whoop', { body }); if (!error) return data && body.do === 'data' ? await byDate(data, c) : data || { error: 'failed' };
    const r = error.context; if (r && r.status === 404) return { error: 'missing' }; if (r && r.status === 401) return { error: 'signin' };
    return { error: navigator.onLine === false ? 'offline' : r && r.status ? 'failed' : 'missing' };
  } catch { return { error: navigator.onLine === false ? 'offline' : 'failed' }; }
}
/* WHOOP lists scores by record number, and since 14 Dec 2026 its numbers wrap to negative: its "latest" recoveries can be old ones.
   So: sort by date, and when the current day has no recovery in that list, fetch the last days by date through the private database. */
async function byDate(r, c) {
  if (!r.connected || !Array.isArray(r.recovery)) return r;
  const t = x => Date.parse(x.start || x.created_at) || 0, sort = l => (l || []).slice().sort((a, b) => t(b) - t(a)), o = { ...r }; for (const k of ['recovery', 'cycle', 'sleep', 'workout']) o[k] = sort(r[k]);
  const now = o.cycle[0]; if (!now || now.id == null || o.recovery.some(x => x.cycle_id === now.id)) return o;
  const ago = d => new Date(Date.now() - d * 864e5).toISOString();
  try { await c.sb.functions.invoke('whoop', { body: { do: 'pull', kind: 'recovery', next: '', since: ago(4) } }); } catch { /* what is already saved still helps */ }
  try {
    const { data: rows } = await c.sb.from('forge_whoop_data').select('kind,at,data').gte('at', ago(14)).order('at').range(0, 999), all = new Map(o.recovery.map(x => [x.cycle_id, x]));
    (rows || []).forEach(x => { if (x.kind === 'recovery' && x.data) all.set(x.data.cycle_id, x.data); }); o.recovery = sort([...all.values()]);
  } catch { /* the list from WHOOP is still shown, marked as an older score */ }
  return o;
}
function take(r) {
  err = '';
  if (r.connected) { at = 'on'; if (Array.isArray(r.recovery)) { const was = JSON.stringify((cached() || {}).rec); data = trim(r); write('whoop', data); last = Date.now(); if (was !== JSON.stringify(data.rec)) window.dispatchEvent(new Event('forge:ready')); } dropOld(); }
  else if (r.connected === false) { at = 'off'; data = null; localStorage.removeItem('forge_whoop'); localStorage.removeItem('forge_whoop_history'); localStorage.removeItem('forge_whoop_days'); trend = null; window.dispatchEvent(new Event('forge:ready')); if (r.again) err = 'WHOOP signed FORGE out. Connect again.'; }
  else if (r.error === 'signin') at = 'signin';
  else if (['missing', 'secrets', 'table'].includes(r.error)) { at = 'setup'; err = SAY[r.error] || ''; }
  else { err = r.error === 'offline' ? 'No connection. Showing the last scores.' : SAY[r.error] || 'That did not work. Try again.'; at = data ? 'on' : at === 'load' ? 'off' : at; }
}
/* the first version kept the client secret and tokens on the phone. Once the safe way works they are not needed. */
function dropOld() { const c = read('cloud_config', {}); if (c.whoopClientSecret || c.whoopToken || c.whoopClientId) { delete c.whoopClientSecret; delete c.whoopToken; delete c.whoopClientId; write('cloud_config', c); } }
const n = (v, d = 0) => typeof v === 'number' && isFinite(v) ? +v.toFixed(d) : null;
const hrs = v => n((v || 0) / 36e5, 2), day = x => U().iso(new Date(x)), kcal = k => typeof k === 'number' ? Math.round(k / 4.184) : null;
const asleep = g => hrs((g.total_slow_wave_sleep_time_milli || 0) + (g.total_rem_sleep_time_milli || 0) + (g.total_light_sleep_time_milli || 0));
const needed = q => q ? hrs(['baseline_milli', 'need_from_sleep_debt_milli', 'need_from_recent_strain_milli', 'need_from_recent_nap_milli'].reduce((t, k) => t + (q[k] || 0), 0)) : null;
const ok = x => x && x.score_state === 'SCORED' && x.score;
function trim(r) {
  const R = r.recovery.filter(ok), C = r.cycle.filter(ok)[0], S = r.sleep.filter(x => ok(x) && !x.nap)[0], g = S && S.score.stage_summary, now = r.cycle[0], c0 = R[0] && R[0].score;
  const W = (r.workout || []).filter(ok).slice(0, 5).map(x => ({ d: day(x.start), t: String(x.sport_name || 'Workout'), s: n(x.score.strain, 1), hr: n(x.score.average_heart_rate), mx: n(x.score.max_heart_rate), k: kcal(x.score.kilojoule), z: ['zero', 'one', 'two', 'three', 'four', 'five'].map(k => Math.round(((x.score.zone_durations || {})['zone_' + k + '_milli'] || 0) / 6e4)), m: Math.round((Date.parse(x.end) - Date.parse(x.start)) / 6e4) }));
  /* the score on show belongs to the day WHOOP is counting now, or it is marked as an older one */
  const old = !!(R[0] && now && R[0].cycle_id != null && now.id != null && R[0].cycle_id !== now.id);
  return { v: 2, at: Date.now(), work: W, old, pending: !!(r.recovery[0] && r.recovery[0].score_state === 'PENDING_SCORE'),
    days: R.slice(0, 7).reverse().map(x => ({ d: day(x.created_at), v: n(x.score.recovery_score) })),
    rec: R[0] ? { v: n(c0.recovery_score), hrv: n(c0.hrv_rmssd_milli), rhr: n(c0.resting_heart_rate), o2: n(c0.spo2_percentage, 1), temp: n(c0.skin_temp_celsius, 1), day: day(R[0].created_at) } : null,
    strain: C ? { v: n(C.score.strain, 1), hr: n(C.score.average_heart_rate), mx: n(C.score.max_heart_rate), k: kcal(C.score.kilojoule), steps: n(C.step_count) } : null,
    sleep: S ? { v: n(S.score.sleep_performance_percentage), eff: n(S.score.sleep_efficiency_percentage), con: n(S.score.sleep_consistency_percentage), br: n(S.score.respiratory_rate, 1), got: g ? asleep(g) : null, need: needed(S.score.sleep_needed), debt: S.score.sleep_needed ? hrs(S.score.sleep_needed.need_from_sleep_debt_milli) : null, dis: g ? n(g.disturbance_count) : null, cyc: g ? n(g.sleep_cycle_count) : null, from: S.start, to: S.end, st: g ? [['Deep', hrs(g.total_slow_wave_sleep_time_milli)], ['REM', hrs(g.total_rem_sleep_time_milli)], ['Light', hrs(g.total_light_sleep_time_milli)], ['Awake', hrs(g.total_awake_time_milli)]] : [] } : null };
}
/* the last 30 days, from the private database */
let trend = null, metric = 'rec';
const METRICS = [['rec', 'Recovery', '%', 20], ['hrv', 'HRV', 'ms', 10], ['rhr', 'Resting HR', 'bpm', 6], ['slept', 'Sleep', 'h', 2], ['strain', 'Strain', 'of 21', 5], ['steps', 'Steps', '', 2000]];
async function loadTrend() {
  const c = await St().signedIn(); if (!c) return;
  try {
    const { data: rows, error } = await c.sb.from('forge_whoop_data').select('kind,at,data').gte('at', new Date(Date.now() - 31 * 864e5).toISOString()).order('at').range(0, 999); if (error || !rows || !rows.length) return;
    const t = {}, put = (k, d, y) => { if (y != null) (t[k] = t[k] || {})[d] = y; };
    rows.forEach(({ kind, data: x }) => { if (!ok(x)) return; const s = x.score;
      if (kind === 'recovery') { const d = day(x.created_at); put('rec', d, n(s.recovery_score)); put('hrv', d, n(s.hrv_rmssd_milli)); put('rhr', d, n(s.resting_heart_rate)); }
      if (kind === 'sleep' && !x.nap && s.stage_summary) { put('slept', day(x.end), n(asleep(s.stage_summary), 1)); put('need', day(x.end), needed(s.sleep_needed)); }
      /* the day still running would always look low */
      if (kind === 'cycle' && x.end) { put('strain', day(x.start), n(s.strain, 1)); put('steps', day(x.start), n(x.step_count)); } });
    trend = {}; for (const k in t) trend[k] = Object.keys(t[k]).sort().map(date => ({ date, y: t[k][date] })); { const was = read('whoop_days', {}), old = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10), keep = k => Object.fromEntries(Object.entries({ ...was[k], ...t[k] }).filter(([d]) => d >= old)); write('whoop_days', { rec: keep('rec'), slept: keep('slept'), need: keep('need') }); } render(); window.dispatchEvent(new Event('forge:history'));
  } catch { /* the page works without trends */ }
}
const usual = k => { const l = trend && trend[k]; return l && l.length > 6 ? Math.round(l.reduce((s, p) => s + p.y, 0) / l.length) : null; };
const zone = v => v >= 67 ? ['hi', 'Recovered', 'Your full plan is on. Good day for heavy lifts.'] : v >= 34 ? ['mid', 'Okay', 'FORGE takes one set off each lift today.'] : ['lo', 'Low', 'FORGE halves your sets today. Resting is fine too.'];
const big = l => `<dl class="fx-big">${l.map(([t, v, u, e]) => `<div><dd>${v == null ? '–' : v}<small>${v == null ? '' : u}</small></dd><dt>${t}${e == null ? '' : `<em>Usually ${e}</em>`}</dt></div>`).join('')}</dl>`;

const hm = h => { if (h == null) return '–'; const m = Math.round(h * 60); return `${Math.floor(m / 60)}<small>h</small> ${String(m % 60).padStart(2, '0')}<small>m</small>`; }, num = v => v == null ? '–' : v.toLocaleString('en-US');
const clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const STRAIN = '#1dacd6', SLEEP = '#a99bff', STAGE = ['#7566f0', '#a99bff', '#d8d1ff', '#5a5a64'], ZONES = ['#3a3a42', '#5e3347', '#8d3355', '#bb3062', '#e82e70', '#ff8db5'];
/* three rings: recovery outside, strain in the middle, sleep inside */
function ring(d, still) {
  const r = d && d.rec, z = r && !d.old ? zone(r.v) : ['none', r ? 'Last score' : 'No score'], arc = (R, v, c) => `<circle class="tr" cx="110" cy="110" r="${R}"/><circle class="ar" cx="110" cy="110" r="${R}" transform="rotate(-90 110 110)" style="--c:${c};--v:${(Math.min(1, Math.max(0, v || 0)) * 2 * Math.PI * R).toFixed(1)}" ${v ? '' : 'opacity="0"'}/>`;
  return `<span class="wh-ring ${z[0]} ${still ? 'still' : ''}" aria-hidden="true"><svg viewBox="0 0 220 220">${arc(101, r && r.v / 100, 'var(--k1)').replace('var(--k1)', { hi: '#4ade80', mid: '#fbbf24', lo: '#ff6b6b' }[z[0]] || '#92929d')}${arc(83, d && d.strain && d.strain.v / 21, STRAIN)}${arc(65, d && d.sleep && d.sleep.v / 100, SLEEP)}</svg><span class="wh-mid"><strong>${r ? r.v + '<small>%</small>' : '–'}</strong><i>${z[1]}</i></span></span>`;
}
const stat = (t, v) => `<span><b>${v}</b>${t}</span>`;
function face(d, still) {
  const r = d.rec || {}, s = d.sleep || {}, c = d.strain || {}, z = d.rec ? zone(r.v)[0] : 'none', key = (t, v, col) => `<span ${col[0] === '#' ? `style="--c:${col}"` : `class="${col}"`}><i></i><b>${v}</b>${t}</span>`;
  return `${ring(d, still)}<span class="wh-key">${key('Recovery', r.v == null ? '–' : r.v + '<small>%</small>', d.old ? 'none' : z)}${key('Strain', c.v == null ? '–' : c.v + '<small> of 21</small>', STRAIN)}${key('Sleep', s.v == null ? '–' : s.v + '<small>%</small>', SLEEP)}</span>
    <span class="wh-stats">${stat('Slept', hm(s.got))}${stat('Needed', hm(s.need))}${stat('HRV', r.hrv == null ? '–' : r.hrv + '<small> ms</small>')}${stat('Resting HR', r.rhr == null ? '–' : r.rhr + '<small> bpm</small>')}${stat('Calories', num(c.k))}${stat('Steps', num(c.steps))}</span>`;
}
const fresh = d => { const m = Math.round((Date.now() - d.at) / 6e4); return m < 1 ? 'Updated now' : m < 60 ? `Updated ${m} min ago` : d.at > new Date().setHours(0, 0, 0, 0) ? 'Updated ' + clock(d.at) : 'Updated ' + U().ago(day(d.at)); };
/* the card on Today. Tapping it opens the whole page. */
let drawn = '';
function today() {
  const g = $('#fxWhoop'); if (!g || !U()) return; const d = data || cached(), had = !!$('.wh-ring', g);
  const side = d ? busy ? 'Updating' : at === 'signin' ? 'Sign in to update' : fresh(d) : '';
  g.classList.toggle('slim', !d); const body = d ? face(d, had) : `<span class="wh-ask"><svg class="wh-ghost" viewBox="16 0 88 84" aria-hidden="true">${U().DRAW.rings}</svg><span><b>${at === 'signin' ? 'Sign in to see your WHOOP' : 'Connect your WHOOP'}</b>Recovery, strain and sleep, right here every morning.<u>${at === 'signin' ? 'Sign in' : 'Connect'}</u></span></span>`;
  const html = `<div class="fx-cardhead"><h2>WHOOP</h2><span>${side}</span></div><button class="wh-card" data-go="whoop" aria-label="Open WHOOP${d && d.rec ? `. Recovery ${d.rec.v} percent` : ''}">${body}</button>`;
  if (html === drawn && had) return; const f = g.contains(document.activeElement); g.innerHTML = html; drawn = html; if (f) $('.wh-card', g).focus({ preventScroll: true });
}
const cached = () => { const d = read('whoop', null); return d && d.at && d.v === 2 ? d : null; };
function top() {
  const h = $('#fxWhoopHero'); if (!h) return; const d = at === 'on' && data, r = d && d.rec, z = r && !d.old && zone(r.v);
  $('.fm-pulse', h).dataset.bpm = r && r.rhr || ''; U().hero('fxWhoopHero', { kind: 'rest', bar: d ? fresh(d) : '', title: 'WHOOP', sub: z ? z[1] : r ? 'Waiting for today’s score' : 'Recovery, strain and sleep', facts: [r && r.rhr ? `Heart at rest: ${r.rhr} bpm` : ''] });
}

function steps() {
  const li = (t, b) => `<li>${t}${b || ''}</li>`, b = (k, t) => `<button class="fx-quiet" data-whoop="${k}">${t}</button>`;
  return `<p class="fx-note">One-time setup. Your WHOOP secret goes into your own Supabase project, never into FORGE.</p><ol class="fx-num">${
    li('At developer.whoop.com, create an app. Tick recovery, cycles, sleep, workout, body measurement and offline')}${li('Paste this as its redirect address', b('redirect', 'Copy address'))}${li('In Supabase, open SQL Editor, paste the setup script, press Run', '<button class="fx-quiet" data-sync="sql">Copy setup script</button>')}${
    li('Open Edge Functions, create one named <b>whoop</b>, paste this code, deploy, and turn Verify JWT off', b('code', 'Copy function code'))}${li('Under Edge Functions, Secrets, add <b>WHOOP_CLIENT_ID</b> and <b>WHOOP_CLIENT_SECRET</b> from your WHOOP app')}</ol><button class="fx-go wide" data-whoop="check">I’ve done this</button>`;
}
function render() {
  today(); top(); const g = $('#fxWhoopGrid'); if (!g || !U()) return; const { card, esc, ago } = U(), e = err ? `<p class="fx-err" role="alert">${esc(err)}</p>` : ''; g.setAttribute('aria-busy', busy);
  if (at === 'on' && data) {
    const r = data.rec, z = r && zone(r.v), s = data.sleep, old = r && (data.old || U().daysAgo(r.day) > 0), c = data.strain, T = METRICS.find(m => m[0] === metric), nap = s && s.st.reduce((t, x) => t + x[1], 0);
    g.innerHTML = `<section class="fx-card fx-span"><div class="wh-card" style="cursor:auto">${face(data)}</div></section>`
      + card('fx-7', 'Recovery', r ? `<div class="wh-top ${z[0]}"><strong>${r.v}<small>%</small></strong><p><b>${z[1]}</b>${old ? '' : z[2]}</p></div>${data.pending || old ? `<p class="fx-note">${data.pending ? 'Today’s score is still being worked out. This is the last one.' : 'No score for today yet.'}</p>` : ''}${big([['HRV', r.hrv, ' ms', usual('hrv')], ['Resting heart rate', r.rhr, ' bpm', usual('rhr')], ['Blood oxygen', r.o2, '%']])}${big([['Skin temperature', r.temp, ' °C'], ['Breaths a minute', s && s.br, ''], ['Usual recovery', usual('rec'), '%']])}` : '<p class="fx-note">No recovery score yet. Wear your WHOOP to sleep tonight.</p>', r ? ago(r.day) : '')
      + card('fx-5', 'Strain', c ? `<div class="wh-top"><strong>${c.v}</strong><p><b>of 21</b>Builds up until you sleep.</p></div>${big([['Calories', num(c.k), ''], ['Steps', num(c.steps), '', usual('steps') && num(usual('steps'))], ['Average HR', c.hr, ' bpm']])}${big([['Highest HR', c.mx, ' bpm'], ['Usual strain', usual('strain'), '']])}` : '<p class="fx-note">No strain score yet.</p>', 'Today so far')
      + card('fx-7', 'Sleep', s ? `<div class="wh-top"><strong>${s.v == null ? '–' : s.v}<small>%</small></strong><p><b>${hm(s.got).replace(/<\/?small>/g, '')} of ${hm(s.need).replace(/<\/?small>/g, '')} needed</b>${s.from ? clock(s.from) + ' to ' + clock(s.to) : ''}</p></div>${nap ? `<div class="wh-bar" aria-hidden="true">${s.st.map((x, i) => `<i style="--c:${STAGE[i]};flex:${x[1] || .001}"></i>`).join('')}</div>` : ''}<ul class="fx-recs">${s.st.map((x, i) => `<li><span><u class="wh-dot" style="--c:${STAGE[i]}"></u>${x[0]}</span><b>${hm(x[1]).replace(/<\/?small>/g, '')}</b></li>`).join('')}</ul>${big([['Efficiency', s.eff, '%'], ['Consistency', s.con, '%'], ['Sleep debt', s.debt == null ? null : hm(s.debt), '']])}${big([['Times disturbed', s.dis, ''], ['Sleep cycles', s.cyc, '']])}` : '<p class="fx-note">No sleep recorded yet.</p>', 'Last sleep')
      + card('fx-5', 'Recovery, last 7', data.days.length ? `<ol class="wh-days">${data.days.map(d => `<li class="${zone(d.v)[0]}"><b>${d.v}</b><i style="height:${Math.max(4, d.v)}%"></i><span>${U().parse(d.d).toLocaleDateString('en', { weekday: 'short' })}</span></li>`).join('')}</ol>` : '<p class="fx-note">Scores show here after a few nights.</p>')
      + card('fx-span', 'Last 30 days', `<div class="fx-seg wrap" role="group" aria-label="What to show">${METRICS.map(m => `<button data-whmetric="${m[0]}" aria-pressed="${m[0] === metric}">${m[1]}</button>`).join('')}</div><div class="fx-chart" id="whTrend"></div>`)
      + card('fx-span', 'Workouts', data.work && data.work.length ? `<ul class="wh-work">${data.work.map(w => `<li><div><span>${esc(w.t[0].toUpperCase() + w.t.slice(1))}<i>${ago(w.d)}, ${w.m} min${w.k == null ? '' : ', ' + num(w.k) + ' kcal'}${w.hr == null ? '' : `<br>Heart rate ${w.hr} average${w.mx == null ? '' : ', ' + w.mx + ' highest'}`}</i></span><b>${w.s} strain</b></div>${w.z && w.z.some(Boolean) ? `<div class="wh-bar" role="img" aria-label="Minutes by heart rate zone, 0 to 5: ${w.z.join(', ')}">${w.z.map((m, i) => m ? `<i style="--c:${ZONES[i]};flex:${m}"></i>` : '').join('')}</div>` : ''}</li>`).join('')}</ul><p class="fx-note">Bars show time in each heart rate zone. Brighter is harder.</p>` : '<p class="fx-note">No WHOOP workouts yet.</p>', 'Last 5')
      + `<div class="fx-span">${e}<p class="fx-note" id="whHist">${esc(saved())}</p><p class="fx-note">WHOOP shares new numbers after your band syncs with the WHOOP app. If something looks behind, open the WHOOP app first, then update here.</p><div class="fx-row"><button class="fx-go" data-whoop="check" ${busy ? 'disabled' : ''}>${busy ? 'Updating' : 'Update now'}</button><button class="fx-quiet" data-whoop="out">Disconnect</button></div></div>`;
    U().lineChart($('#whTrend'), (trend && trend[metric]) || [], { title: T[1] + ', last 30 days', unit: T[2], col: T[1], min: T[3], color: metric === 'slept' ? SLEEP : metric === 'rec' ? '#4ade80' : STRAIN, empty: 'Your history shows here once it is copied.' }); return;
  }
  const c = St().config(), db = c.supabaseUrl && c.supabaseKey;
  g.innerHTML = at === 'load' || at === 'on' ? card('fx-span', 'WHOOP', '<div class="bones" role="status"><i class="o"></i><div><i></i><i></i><i></i></div><span>Checking your connection</span></div>')
    : at === 'signin' ? card('fx-span', 'WHOOP', U().bare('rings', db ? 'Sign in to your database first.' : 'Connect your private database first.', 'WHOOP only talks to a server, and your free Supabase project is that server.', `<button class="fx-go" data-go="sync">${db ? 'Sign in' : 'Set it up'}</button>`))
    : at === 'setup' ? card('fx-span', 'Set up WHOOP', e + steps())
    : card('fx-span', 'WHOOP', U().bare('rings', 'See recovery, strain and sleep next to your training.', 'You sign in on WHOOP’s own page. FORGE never sees your password.', `${e}<button class="fx-go" data-whoop="connect" ${busy ? 'disabled' : ''}>Connect WHOOP</button>`));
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
  foot(); loadTrend();
}
const saved = () => { const h = read('whoop_history', {}); return pulling || (h.at ? `${h.n ? h.n.toLocaleString('en-US') + ' records' : 'Your full history'} saved in your private database. New scores are added every hour, and when you open FORGE.` : 'Your full history has not been copied yet.'); };
function foot() { const e = $('#whHist'); if (e) e.textContent = saved(); }
const due = () => Date.now() - (read('whoop_history', {}).at || 0) > 108e5;
async function open() {
  if (!data) { const d = cached(); if (d) { data = d; at = 'on'; } } render(); if (!trend) loadTrend();
  if (back) { const b = back; back = null; if (!b.code) { at = 'off'; err = 'WHOOP was not connected.'; render(); return; } const r = await run({ do: 'finish', code: b.code, state: b.state }); if (!r || !r.connected) return; U().toast('WHOOP connected'); }
  if (Date.now() - last > 6e4) await run({ do: 'data' }); if (at === 'on' && due()) pull();
}
/* fresh numbers whenever FORGE is opened or comes back to the front, not only on this page */
async function refresh() { if (back || busy || document.hidden || document.body.classList.contains('in-workout') || Date.now() - last < 12e4) return; if (!data) { const d = cached(); if (d) { data = d; at = 'on'; } } last = Date.now(); await run({ do: 'data' }); if (at === 'on') { if (due()) pull(); else daily(); } }
async function copy(text, done) { try { await navigator.clipboard.writeText(text); U().toast(done); } catch { U().toast('Could not copy. Address: ' + text.slice(0, 80)); } }
document.addEventListener('click', async ev => {
  const m = ev.target.closest('[data-whmetric]'); if (m) { metric = m.dataset.whmetric; const y = scrollY; render(); scrollTo({ top: y, behavior: 'instant' }); const f = $(`[data-whmetric="${metric}"]`); if (f) f.focus({ preventScroll: true }); return; }
  const b = ev.target.closest('[data-whoop]'); if (!b) return; const k = b.dataset.whoop;
  if (k === 'redirect') copy(home(), 'Copied. Paste it in your WHOOP app.');
  if (k === 'code') { try { const r = await fetch('supabase/functions/whoop/index.ts'); if (!r.ok) throw 0; copy(await r.text(), 'Copied. Paste it in the function editor.'); } catch { U().toast('No connection. Try again.'); } }
  if (k === 'check') { const r = await run({ do: 'data' }); if (r && r.connected) pull(); }
  if (k === 'connect') { if (busy) return; busy = true; render(); const r = await call({ do: 'start', redirect: home() }); busy = false; if (r.url && r.url.startsWith('https://api.prod.whoop.com/')) { write('whoop_wait', 1); location.href = r.url; return; } take(r); render(); }
  if (k === 'out') { if (b.dataset.sure) { const r = await run({ do: 'disconnect' }); if (r && r.connected === false) U().toast('WHOOP disconnected'); } else { b.dataset.sure = 1; b.textContent = 'Tap again to disconnect'; } }
});
document.addEventListener('DOMContentLoaded', () => setTimeout(refresh, 1500));
document.addEventListener('visibilitychange', refresh); setInterval(refresh, 3e5);
window.addEventListener('forge:sync', e => { if (e.detail && e.detail.state === 'synced' && at !== 'on') { if (at === 'signin') last = 0; refresh(); } });
/* the weekly report needs the daily numbers: get them once when a tab that shows it opens */
let asked = 0; const daily = () => { if (!trend && Date.now() - asked > 6e4) { asked = Date.now(); loadTrend(); } };
/* hours slept by the morning they ended, from saved WHOOP records */
const nights = L => { const o = {}; L.forEach(x => { if (x && ok(x) && !x.nap && x.score && x.score.stage_summary) o[day(x.end)] = n(asleep(x.score.stage_summary), 1); }); return o; };
window.forgeWhoop = { nights, open, render, today, history: daily };
})();
