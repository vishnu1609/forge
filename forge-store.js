/* FORGE storage. The phone is the source of truth: small records in localStorage, photos and PDFs in IndexedDB.
   If a private Supabase project is connected (schema.sql), everything is copied there and shared between devices.
   Rule when two devices changed the same record: food, medicine ticks and supplements are combined, otherwise the device syncing keeps its own. */
(function () {
'use strict';
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem('forge_' + k)); return v == null ? d : v; } catch { return d; } };
const put = (k, v) => localStorage.setItem('forge_' + k, JSON.stringify(v));
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const say = (state, note) => { status = { state, note: note || '', at: Date.now() }; window.dispatchEvent(new CustomEvent('forge:sync', { detail: status })); };
let status = { state: 'local', note: '' };

/* ───────── files ───────── */
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('forge', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
const op = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('files', mode), r = f(t.objectStore('files')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('Storage is full')); }); };
/* phone photos are 5-12 MB; 2400 px keeps small print readable at a tenth of that */
async function shrink(f) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || f.size < 9e5) return f;
  try {
    const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 2400 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); const out = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); return out && out.size < f.size ? out : f;
  } catch { return f; }
}
const OKTYPE = t => /^image\/(jpeg|png|webp|gif|heic|heif)$/.test(t) || t === 'application/pdf';
async function addFile(f) {
  const type = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.hei[cf]$/i.test(f.name) ? 'image/heic' : '');
  if (!OKTYPE(type)) throw new Error('Only photos and PDFs can be saved');
  if (f.size > 25e6) throw new Error('That file is over 25 MB');
  const raw = f.type ? f : new Blob([f], { type }), b = await shrink(raw), id = uid(); await op('readwrite', s => s.put(b, id));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  return { id, name: String(f.name || 'photo').slice(0, 120), type: b.type || type, size: b.size };
}
async function file(id) {
  const local = await op('readonly', s => s.get(id)); if (local) return local;
  const c = await signedIn(); if (!c) return null;
  const { data, error } = await c.sb.storage.from('forge-health').download(c.user.id + '/' + id); if (error || !data) return null;
  op('readwrite', s => s.put(data, id)).catch(() => {}); return data;
}
async function dropFile(id) { await op('readwrite', s => s.delete(id)); const m = meta(); if (m.files[id]) { m.trash = [...(m.trash || []), id]; delete m.files[id]; put('sync', m); } }

/* ───────── every record as id → { kind, data } ───────── */
const flat = v => Array.isArray(v) ? '[' + v.map(flat).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + flat(v[k])).join() + '}' : JSON.stringify(v === undefined ? null : v);
const hash = v => { let a = 0x811c9dc5, b = 5381; const s = flat(v); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const LISTS = ['body', 'workout', 'sessions'], DAYS = ['fuel', 'taken', 'day'], KEPT = ['foods', 'reminders', 'day'];
/* scanned foods, one row per barcode, and reminder times. Nothing in the app deletes them, so a missing one is always lost data. */
const gram = v => { const n = +v; return n >= 0 && n < 1e4 ? n : 0; };
const okFood = (c, x) => /^\d{8,14}$/.test(c) && x && typeof x === 'object' && x.n ? { n: String(x.n).slice(0, 60), kcal: gram(x.kcal), p: gram(x.p), c: gram(x.c), f: gram(x.f), serve: gram(x.serve) } : null;
const okRemind = r => { const o = {}; if (r && typeof r === 'object') for (const k in r) if (/^[a-z]{2,12}$/.test(k) && r[k] && /^\d\d:\d\d$/.test(r[k].at)) o[k] = { on: !!r[k].on, at: r[k].at }; return Object.keys(o).length ? o : null; };
const clean = e => { const { _sbid, ...r } = e; return r; };
/* a log's id comes from what it says, so the same backup on two phones never doubles up */
const idOf = (kind, e, n) => { const { id, ...c } = clean(e); return kind + ':' + e.date + ':' + hash(c) + (n ? ':' + n : ''); };
function each(kind, f) { const seen = {}; get(kind, []).forEach(e => { if (!e || !e.date) return; const b = idOf(kind, e, 0); seen[b] = (seen[b] || 0) + 1; f(idOf(kind, e, seen[b] - 1), e); }); }
function snapshot() {
  const m = new Map(); LISTS.forEach(k => each(k, (id, e) => m.set(id, { kind: k, data: clean(e) })));
  DAYS.forEach(k => { const d = get(k, {}); for (const day in d) m.set(k + ':' + day, { kind: k, data: d[day] }); });
  const a = get('active', null); if (a && a.start) m.set('active:' + a.start, { kind: 'active', data: a });
  const F = get('foods', {}); for (const c in F) { const x = okFood(c, F[c]); if (x) m.set('foods:' + c, { kind: 'foods', data: x }); }
  const R = okRemind(get('reminders', null)); if (R) m.set('reminders:1', { kind: 'reminders', data: R });
  const p = get('program', null); if (p) m.set('program:1', { kind: 'program', data: p });
  get('health', []).forEach(h => m.set('health:' + h.id, { kind: 'health', data: h })); return m;
}
const supps = (a, b) => { const m = new Map(); [a, b].forEach(l => (Array.isArray(l) ? l : []).forEach(x => { if (!x || !x.id) return; const o = m.get(x.id); if (!o || (x.at || 0) >= (o.at || 0)) m.set(x.id, x); })); return [...m.values()]; };
/* calorie steps from two phones: one per phase and day, the later tap wins */
const eats = (a, b) => { const m = new Map(); [a, b].forEach(l => (Array.isArray(l) ? l : []).forEach(x => { if (!x || !x.at) return; const k = x.ph + '|' + x.at, o = m.get(k); if (!o || (x.t || 0) >= (o.t || 0)) m.set(k, x); })); return [...m.values()].sort((x, y) => String(x.at).localeCompare(String(y.at))); };
const union = (kind, a, b) => kind === 'program' ? { ...a, ...b, ...(a.supps || b.supps ? { supps: supps(a.supps, b.supps) } : {}), ...(a.eat || b.eat ? { eat: eats(a.eat, b.eat) } : {}) } : kind === 'taken' ? { ...a, ...b } : kind === 'day' ? ((a.at || 0) > (b.at || 0) ? a : b) : { ...a, ...b, meals: [...new Set([...(a.meals || []), ...(b.meals || [])])], supps: [...new Set([...(a.supps || []), ...(b.supps || [])])], water: Math.max(a.water || 0, b.water || 0), ...(a.extra || b.extra ? { extra: [...new Map([].concat(a.extra || [], b.extra || []).filter(x => x && x.id).map(x => [x.id, x])).values()] } : {}) };
/* write a batch of changes: [id, kind, data | null] */
function apply(rows) {
  const by = {}; rows.forEach(r => (by[r[1]] = by[r[1]] || []).push(r));
  LISTS.forEach(k => { if (!by[k]) return; const m = new Map(); each(k, (id, e) => m.set(id, e)); by[k].forEach(([id, , d]) => { if (d) m.set(id, d); else m.delete(id); }); put(k, [...m.values()].sort((a, b) => (k === 'sessions' ? 1 : -1) * a.date.localeCompare(b.date) || (b.id || 0) - (a.id || 0))); });
  DAYS.forEach(k => { if (!by[k]) return; const d = get(k, {}); by[k].forEach(([id, , v]) => { const day = id.slice(k.length + 1); if (v) d[day] = v; else delete d[day]; }); put(k, d); });
  if (by.active) { const v = by.active.pop()[2]; if (v) put('active', v); else localStorage.removeItem('forge_active'); }
  if (by.program) { const v = by.program.pop()[2]; if (v) put('program', v); }
  if (by.foods) { const F = get('foods', {}); by.foods.forEach(([id, , v]) => { const c = id.slice(6), x = okFood(c, v); if (x) F[c] = x; }); put('foods', F); }
  if (by.reminders) { const v = okRemind(by.reminders.pop()[2]); if (v) put('reminders', v); }
  if (by.health) { const m = new Map(get('health', []).map(h => [h.id, h])); by.health.forEach(([id, , v]) => { const h = id.slice(7); if (v) m.set(h, v); else m.delete(h); }); put('health', [...m.values()]); }
}

/* ───────── cloud ───────── */
let sb = null, sbKey = '';
/* FORGE's own Supabase project. Both values are public by design: the access rules in schema.sql protect the data, and only a signed-in owner can read a row. */
const HOME = { supabaseUrl: 'https://pmrcgctoriuysqfsmnjd.supabase.co', supabaseKey: 'sb_publishable_QM5Bxehu3H2hXSzIfWePkw_pF4L4ZoI' };
const config = () => { const c = get('cloud_config', {}); return c.noHome || c.supabaseUrl && c.supabaseUrl !== HOME.supabaseUrl ? c : { ...c, ...HOME }; };
function client() {
  const c = config(); if (!c.supabaseUrl || !c.supabaseKey || !window.supabase) return null;
  if (sb && sbKey === c.supabaseUrl + c.supabaseKey) return sb; sbKey = c.supabaseUrl + c.supabaseKey;
  try { sb = window.supabase.createClient(c.supabaseUrl, c.supabaseKey); } catch { sb = null; } return sb;
}
/* the database library loads on its own, so a slow connection never holds the app up */
const lib = new Promise(ok => { const l = document.getElementById('sbLib'); if (window.supabase || !l) return ok(); ['load', 'error'].forEach(n => l.addEventListener(n, ok, { once: true })); setTimeout(ok, 8000); });
async function signedIn() { if (!window.supabase) await lib; const s = client(); if (!s || !s.auth) return null; try { const { data } = await s.auth.getSession(); return data && data.session ? { sb: s, user: data.session.user } : null; } catch { return null; } }
function connect(url, key) {
  url = url.trim().replace(/\/+$/, ''); key = key.trim();
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(url)) return 'The address looks like https://abcd.supabase.co';
  let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { /* new style key */ }
  if (/^sb_secret_/.test(key) || role === 'service_role') return 'That is the secret key. Use the public one: publishable, or anon.';
  if (key.length < 20) return 'That key looks too short'; const { noHome, ...c } = config(); put('cloud_config', { ...c, supabaseUrl: url, supabaseKey: key }); sb = null; return '';
}
const why = e => { const m = String(e && e.message || e); return /forge_records|schema cache|does not exist/i.test(m) ? 'The database is not set up yet. Run the setup script in Supabase.' : /fetch|network|load failed/i.test(m) ? 'No connection. Your logs are safe on this phone.' : m; };
const meta = () => { const m = get('sync', {}); return { user: m.user || '', since: m.since || '', seen: m.seen || {}, files: m.files || {}, trash: m.trash || [], old: !!m.old }; };

let busy = null, again = false;
function sync() { if (busy) { again = true; return busy; } busy = run().catch(e => { say('error', why(e)); }).finally(() => { busy = null; if (again) { again = false; soon(); } }); return busy; }
async function run() {
  const c = await signedIn(); if (!c) { say(client() ? 'signedout' : 'local'); return; } say('syncing');
  let m = meta(); if (m.user !== c.user.id) { m = { user: c.user.id, since: '', seen: {}, files: {}, trash: [], old: false }; put('sync', m); }
  /* a list that vanished without anyone pressing Clear is lost data, not a deletion: fetch it back */
  LISTS.concat('health').forEach(k => { const had = Object.keys(m.seen).filter(i => i.startsWith(k + ':')); if (had.length > 3 && !get(k, []).length && !get('cleared_' + k, 0)) { had.forEach(i => delete m.seen[i]); m.since = ''; } });
  { const here = snapshot(); Object.keys(m.seen).forEach(i => { if (KEPT.includes(i.split(':')[0]) && !here.has(i)) { delete m.seen[i]; m.since = ''; } }); }
  /* pull */
  const from = m.since ? new Date(Date.parse(m.since) - 15000).toISOString() : '1970-01-01T00:00:00Z', rows = [];
  for (let i = 0; ; i += 1000) { const { data, error } = await c.sb.from('forge_records').select('id,kind,data,deleted,updated_at').gte('updated_at', from).order('updated_at').order('id').range(i, i + 999); if (error) throw error; rows.push(...data); if (data.length < 1000) break; }
  const local = snapshot(), change = [], mine = get('active', null), open = document.body.classList.contains('in-workout');
  /* an open workout from another phone is only picked up when none is open here, newest first */
  const spare = mine ? null : rows.filter(r => r.kind === 'active' && !r.deleted && m.seen[r.id] === undefined && r.data && r.data.start && Array.isArray(r.data.ex)).sort((a, b) => b.data.start - a.data.start)[0];
  /* it only disappears from this phone once the saved workout is known */
  const saved = a => rows.filter(r => r.kind === 'sessions' && !r.deleted).map(r => r.data).concat(get('sessions', [])).some(s => s.date === a.date && s.id === a.id);
  rows.forEach(r => {
    const h = r.deleted ? '' : hash(r.data), was = m.seen[r.id], L = local.get(r.id), lh = L ? hash(L.data) : ''; if (!m.since || r.updated_at > m.since) m.since = r.updated_at;
    /* a phone still on the version before these existed marks them deleted: keep them, and send them back */
    if (r.deleted && KEPT.includes(r.kind)) { if (L) m.seen[r.id] = 'x'; else delete m.seen[r.id]; return; }
    if (h === (was || '') && was !== undefined) return; if (h === lh) { if (h) m.seen[r.id] = h; else delete m.seen[r.id]; return; }
    const first = was === undefined, edited = L && !first && lh !== was;
    if (r.kind === 'active' && (L ? open || r.deleted && !saved(L.data) : first && r !== spare)) { if (L) m.seen[r.id] = h || 'x'; return; }
    if (L && !r.deleted && (DAYS.includes(r.kind) || r.kind === 'program') && (first || edited)) { change.push([r.id, r.kind, union(r.kind, r.data, L.data)]); m.seen[r.id] = h; return; }
    if (edited) { m.seen[r.id] = h || 'x'; return; }
    if (L && first && r.deleted) { m.seen[r.id] = 'x'; return; }
    if (r.deleted) delete m.seen[r.id]; else m.seen[r.id] = h; if (L || !r.deleted) change.push([r.id, r.kind, r.deleted ? null : r.data]);
  });
  if (change.length) apply(change); put('sync', m);
  if (change.length) { quiet = true; window.dispatchEvent(new Event('forge:data')); quiet = false; }
  /* push */
  const now = snapshot(), out = []; now.forEach((v, id) => { const h = hash(v.data); if (m.seen[id] !== h) out.push([{ user_id: c.user.id, id, kind: v.kind, data: v.data, deleted: false }, h]); });
  Object.keys(m.seen).forEach(id => { if (!now.has(id)) out.push([{ user_id: c.user.id, id, kind: id.split(':')[0], data: null, deleted: true }, null]); });
  for (let i = 0; i < out.length; i += 200) { const part = out.slice(i, i + 200), { error } = await c.sb.from('forge_records').upsert(part.map(p => p[0]), { onConflict: 'user_id,id' }); if (error) throw error; part.forEach(([r, h]) => { if (h) m.seen[r.id] = h; else delete m.seen[r.id]; }); put('sync', { ...m, trash: meta().trash }); }
  LISTS.concat('health').forEach(k => localStorage.removeItem('forge_cleared_' + k));
  /* files */
  const want = get('health', []).flatMap(h => (h.files || []).map(f => f)); let failed = 0;
  for (const f of want) { if (m.files[f.id]) continue; const b = await op('readonly', s => s.get(f.id)); if (!b) { m.files[f.id] = 1; continue; } const { error } = await c.sb.storage.from('forge-health').upload(c.user.id + '/' + f.id, b, { contentType: f.type, upsert: true }); if (error) failed++; else m.files[f.id] = 1; }
  const trash = meta().trash; if (trash.length) { const { error } = await c.sb.storage.from('forge-health').remove(trash.map(i => c.user.id + '/' + i)); m.trash = error ? trash : meta().trash.filter(i => !trash.includes(i)); } else m.trash = [];
  put('sync', m); if (failed) say('error', failed + (failed === 1 ? ' file has' : ' files have') + ' not uploaded yet. FORGE will try again.'); else say('synced');
}
/* every record here and there, side by side. Reads only. 'up' still has to be copied, 'down' was changed on another device. */
async function check() {
  if (busy) await busy; const c = await signedIn(); if (!c) return { state: 'out' }; const there = new Map(), gone = new Set(), m = meta(), seen = m.user === c.user.id ? m.seen : {};
  for (let i = 0; ; i += 1000) { const { data, error } = await c.sb.from('forge_records').select('id,kind,data,deleted,updated_at').gte('updated_at', '1970-01-01T00:00:00Z').order('updated_at').order('id').range(i, i + 999); if (error) throw error; data.forEach(r => { if (r.deleted) gone.add(r.id); else there.set(r.id, r); }); if (data.length < 1000) break; }
  const here = snapshot(), rows = []; new Set([...here.keys(), ...there.keys()]).forEach(id => {
    const L = here.get(id), R = there.get(id); if (!L && R.kind === 'active') return; /* a workout open on another phone stays there */ const l = L && hash(L.data), r = R && hash(R.data), was = seen[id]; let to = '';
    if (l !== r) to = !L ? was === r ? 'up' : 'down' : was === l && (R || gone.has(id) && !KEPT.includes(L.kind)) ? 'down' : 'up'; rows.push({ id, kind: (L || R).kind, here: L && L.data, there: R && R.data, to });
  });
  const want = new Set([...here.values()].filter(v => v.kind === 'health').flatMap(v => (v.data.files || []).map(f => f.id)));
  if (want.size) {
    const up = new Set(); for (let i = 0; ; i += 1000) { const { data, error } = await c.sb.storage.from('forge-health').list(c.user.id, { limit: 1000, offset: i }); if (error) throw error; data.forEach(f => up.add(f.name)); if (data.length < 1000) break; }
    want.forEach(id => rows.push({ id, kind: 'file', here: 1, there: up.has(id) ? 1 : 0, to: up.has(id) ? '' : 'up' }));
  }
  return { state: 'ok', rows };
}
/* put right what the check found: forget that the missing ones were ever copied, read the whole database again, then sync as usual */
async function mend(rows) {
  if (busy) await busy; const m = meta(); rows.forEach(r => { if (r.to !== 'up') return; if (r.kind === 'file') delete m.files[r.id]; else if (r.here && !r.there) delete m.seen[r.id]; }); m.since = ''; put('sync', m); await sync(); return sync();
}
let timer = 0, quiet = false;
const soon = () => { if (quiet) return; clearTimeout(timer); timer = setTimeout(() => { timer = 0; sync(); }, 2500); };
['forge:data', 'forge:dirty', 'online'].forEach(n => window.addEventListener(n, soon));
/* going to the background can stop the timer, so send what is waiting straight away */
document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); else if (timer) { clearTimeout(timer); sync(); } });

/* ───────── backup file ───────── */
const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function backup() {
  const files = []; for (const f of get('health', []).flatMap(h => h.files || [])) { const b = await file(f.id).catch(() => null); if (b) files.push({ ...f, data: await b64(b) }); }
  const out = { v: 2, exported: new Date().toISOString(), body: get('body', []), workout: get('workout', []), app: { program: get('program', null), fuel: get('fuel', {}), sessions: get('sessions', []), foods: get('foods', {}), reminders: get('reminders', null), active: get('active', null), day: get('day', {}) }, health: get('health', []), taken: get('taken', {}), files };
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.href = u; a.download = `forge-backup-${out.exported.slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); put('backed', out.exported); window.dispatchEvent(new Event('forge:data')); return out;
}
/* ids and dates end up in markup, so a backup may only carry plain ones */
const ID = /^[\w-]{1,64}$/, DATE = /^\d{4}-\d\d-\d\d$/;
const safe = h => ID.test(h.id) && ['rx', 'report', 'photo'].includes(h.type) && (h.type !== 'photo' || ['front', 'side', 'back'].includes(h.pose) && (h.files || []).length === 1) && DATE.test(h.date) && (!h.follow || DATE.test(h.follow)) && (h.files || []).every(f => f && ID.test(f.id)) && (h.meds || []).every(m => m && ID.test(m.id) && (!m.until || DATE.test(m.until))) && (h.values || []).every(v => v && ['v', 'lo', 'hi'].every(k => v[k] == null || typeof v[k] === 'number'));
/* an unfinished workout comes back only if none is open here and it was not saved since */
const okActive = a => a && typeof a === 'object' && ['upper-a', 'lower-a', 'upper-b', 'lower-b', 'db-home'].includes(a.id) && DATE.test(a.date) && a.start > 0 && Array.isArray(a.ex) && a.ex.length > 0 && a.idx >= 0 && a.idx < a.ex.length && a.ex.every(x => x && typeof x.name === 'string' && Array.isArray(x.sets) && x.sets.every(q => q && [q.w, q.r].every(n => n == null || typeof n === 'number')));
const days = v => { const o = {}; if (v && typeof v === 'object') for (const k in v) { const x = window.forgeDay.ok(v[k]); if (x) o[k] = x; } return o; };
/* restoring adds what is missing and never removes what is here */
async function restore(f) {
  let d; try { d = JSON.parse(await f.text()); } catch { d = null; } if (!d || typeof d !== 'object' || !(d.body || d.workout || d.health)) { note('That is not a FORGE backup'); return false; }
  const day = e => e && typeof e === 'object' && /^\d{4}-\d\d-\d\d/.test(e.date), rows = [], app = d.app || {}, list = v => Array.isArray(v) ? v : [];
  [['body', d.body], ['workout', d.workout], ['sessions', app.sessions]].forEach(([k, v]) => { const n = {}; list(v).filter(day).forEach(e => { const b = idOf(k, e, 0); n[b] = (n[b] || 0) + 1; rows.push([idOf(k, e, n[b] - 1), k, clean(e)]); }); });
  DAYS.forEach(k => { const v = k === 'fuel' ? app.fuel : k === 'day' ? days(app.day) : d.taken, here = get(k, {}); if (v && typeof v === 'object') for (const x in v) if (/^\d{4}-\d\d-\d\d$/.test(x)) rows.push([k + ':' + x, k, here[x] ? union(k, v[x], here[x]) : v[x]]); });
  if (app.program && typeof app.program === 'object') rows.push(['program:1', 'program', union('program', app.program, get('program', null) || {})]);
  const F = app.foods, mine = get('foods', {}); if (F && typeof F === 'object') for (const c in F) if (!mine[c] && okFood(c, F[c])) rows.push(['foods:' + c, 'foods', F[c]]);
  if (!get('reminders', null) && okRemind(app.reminders)) rows.push(['reminders:1', 'reminders', app.reminders]);
  if (!get('active', null) && okActive(app.active) && !list(app.sessions).concat(get('sessions', [])).some(x => x && x.date === app.active.date && x.id === app.active.id)) rows.push(['active:' + app.active.start, 'active', app.active]);
  const here = new Set(get('health', []).map(h => h.id)); list(d.health).forEach(h => { if (h && safe(h) && !here.has(h.id)) rows.push(['health:' + h.id, 'health', h]); });
  try { for (const x of list(d.files)) if (x && x.id && OKTYPE(x.type)) { const bin = atob(x.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await op('readwrite', s => s.put(new Blob([u], { type: x.type }), x.id)); } } catch { note('Not enough space for the files in this backup'); }
  apply(rows); window.dispatchEvent(new Event('forge:data')); note('Backup restored'); return true;
}
const note = t => window.forgeUI && window.forgeUI.toast(t);

window.forgeStore = {
  get, put(k, v) { put(k, v); window.dispatchEvent(new Event('forge:dirty')); }, uid, addFile, file, dropFile, backup, restore, sync, check, mend, why, connect, config, signedIn, status: () => status,
  cleared: k => put('cleared_' + k, 1), disconnect() { const { supabaseUrl, supabaseKey, ...c } = config(); put('cloud_config', { ...c, noHome: true }); sb = null; say('local'); },
  async signIn(email, pw, fresh) { if (!window.supabase) await lib; const s = client(); if (!s) return 'Could not reach the database. Check your connection.'; const { data, error } = fresh ? await s.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } }) : await s.auth.signInWithPassword({ email, password: pw }); if (error) return why(error); if (!data.session) return 'mail'; sync(); return ''; },
  async signOut() { const s = client(); if (s) await s.auth.signOut({ scope: 'local' }); say('signedout'); }
};
document.addEventListener('DOMContentLoaded', () => setTimeout(sync, 1200));
})();
