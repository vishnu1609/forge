// FORGE ↔ WHOOP. A Supabase Edge Function named "whoop".
// WHOOP does not accept calls from web pages, and its client secret must never reach a browser, so both live here.
// Secrets to add in Supabase (Edge Functions > Secrets): WHOOP_CLIENT_ID, WHOOP_CLIENT_SECRET.
// Turn "Verify JWT" off for this function: it checks the signed-in user itself, below.
const AUTH = 'https://api.prod.whoop.com/oauth/oauth2/auth';
const TOKEN = 'https://api.prod.whoop.com/oauth/oauth2/token';
const API = 'https://api.prod.whoop.com/developer/v2';
const SCOPE = 'read:recovery read:cycles read:sleep read:workout read:body_measurement offline';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

/* also finds the two WHOOP keys when they were saved without the WHOOP_ in front, and ignores stray spaces */
const env = (k: string) => (Deno.env.get(k) || Deno.env.get(k.replace(/^WHOOP_/, '')) || '').trim();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const adminKey = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older project */ } return env('SUPABASE_SERVICE_ROLE_KEY'); };
const admin = () => { const k = adminKey(); return { apikey: k, 'Content-Type': 'application/json', ...(k.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + k }) }; };

type Row = { user_id: string; state?: string | null; state_at?: string | null; redirect?: string | null; access?: string | null; refresh?: string | null; expires_at?: string | null };
const KINDS: Record<string, string> = { recovery: '/recovery', cycle: '/cycle', sleep: '/activity/sleep', workout: '/activity/workout' };
const table = () => env('SUPABASE_URL') + '/rest/v1/forge_whoop';
async function load(user: string): Promise<Row | null> {
  const r = await fetch(`${table()}?user_id=eq.${user}&select=*`, { headers: admin() });
  if (!r.ok) throw new Error('table'); return (await r.json())[0] || null;
}
async function save(row: Row) {
  const r = await fetch(table() + '?on_conflict=user_id', { method: 'POST', headers: { ...admin(), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
  if (!r.ok) throw new Error('table');
}
async function whoAmI(req: Request): Promise<string | null> {
  const bearer = req.headers.get('Authorization'); if (!bearer) return null;
  const r = await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: adminKey(), Authorization: bearer } });
  if (!r.ok) return null; const id = (await r.json()).id; return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}
const askToken = (fields: Record<string, string>) => fetch(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...fields, client_id: env('WHOOP_CLIENT_ID'), client_secret: env('WHOOP_CLIENT_SECRET') }) });
const keep = async (user: string, t: { access_token: string; refresh_token?: string; expires_in?: number }, old?: string | null) => {
  const row = { user_id: user, state: null, state_at: null, access: t.access_token, refresh: t.refresh_token || old || null, expires_at: new Date(Date.now() + (t.expires_in || 3600) * 1000).toISOString() };
  await save(row); return row.access;
};
/* a refresh token works once. If another device used it first, take the tokens that device saved. */
async function access(row: Row, force = false): Promise<string | null> {
  if (!force && row.access && Date.parse(row.expires_at || '') > Date.now() + 60000) return row.access;
  if (!row.refresh) return null;
  const r = await askToken({ grant_type: 'refresh_token', refresh_token: row.refresh, scope: 'offline' });
  if (r.ok) return keep(row.user_id, await r.json(), row.refresh);
  if (r.status >= 500 || r.status === 429) throw new Error('busy');
  for (let i = 0; i < 3; i++) { await new Promise(f => setTimeout(f, 700)); const now = await load(row.user_id); if (now?.access && now.refresh !== row.refresh) return now.access; }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const user = await whoAmI(req); if (!user) return reply({ error: 'signin' }, 401);
    if (!env('WHOOP_CLIENT_ID') || !env('WHOOP_CLIENT_SECRET')) return reply({ error: 'secrets' });
    const b = await req.json().catch(() => ({}));

    if (b.do === 'start') {
      const redirect = String(b.redirect || ''); if (!/^https:\/\/|^http:\/\/localhost[:/]/.test(redirect)) return reply({ error: 'redirect' });
      const state = crypto.randomUUID(); await save({ user_id: user, state, state_at: new Date().toISOString(), redirect });
      return reply({ url: AUTH + '?' + new URLSearchParams({ client_id: env('WHOOP_CLIENT_ID'), redirect_uri: redirect, response_type: 'code', scope: SCOPE, state }) });
    }
    const row = await load(user);
    if (b.do === 'finish') {
      if (!row?.state || row.state !== b.state || Date.now() - Date.parse(row.state_at || '') > 15 * 60000) return reply({ error: 'expired' });
      await save({ user_id: user, state: null, state_at: null });
      const r = await askToken({ grant_type: 'authorization_code', code: String(b.code || ''), redirect_uri: row.redirect || '' });
      if (!r.ok) return reply({ error: 'refused' });
      await keep(user, await r.json()); return reply({ connected: true });
    }
    if (b.do === 'disconnect') {
      if (row?.access) await fetch(API + '/user/access', { method: 'DELETE', headers: { Authorization: 'Bearer ' + row.access } }).catch(() => {});
      const r = await fetch(`${table()}?user_id=eq.${user}`, { method: 'DELETE', headers: admin() }); if (!r.ok) throw new Error('table');
      return reply({ connected: false });
    }
    if (b.do === 'data') {
      if (!row?.access) return reply({ connected: false });
      let token = await access(row); if (!token) return reply({ connected: false, again: true });
      const get = (p: string) => fetch(`${API}${p}?limit=10`, { headers: { Authorization: 'Bearer ' + token } });
      let res = await Promise.all(Object.values(KINDS).map(get));
      if (res.some(r => r.status === 401)) { const now = await load(user); token = now ? await access(now, now.access === token) : null; if (!token) return reply({ connected: false, again: true }); res = await Promise.all(Object.values(KINDS).map(get)); }
      if (res.every(r => !r.ok)) throw new Error('busy');
      const [recovery, cycle, sleep, workout] = await Promise.all(res.map(async r => r.ok ? (await r.json()).records || [] : []));
      return reply({ connected: true, recovery, cycle, sleep, workout });
    }
    /* history: up to 4 pages (100 records) of one kind per call. The app keeps asking until next is empty. */
    if (b.do === 'pull') {
      const path = Object.hasOwn(KINDS, b.kind) ? KINDS[b.kind] : ''; if (!path) return reply({ error: 'unknown' }, 400);
      if (!row?.access) return reply({ connected: false }); let token = await access(row); if (!token) return reply({ connected: false, again: true });
      let next = typeof b.next === 'string' ? b.next : '', saved = 0, tried = false; const start = Date.parse(b.since || '');
      for (let i = 0; i < 4; i++) {
        const q = new URLSearchParams({ limit: '25' }); if (next) q.set('nextToken', next); if (start) q.set('start', new Date(start).toISOString());
        const r = await fetch(`${API}${path}?${q}`, { headers: { Authorization: 'Bearer ' + token } });
        if (r.status === 429) return reply({ connected: true, saved, next, wait: true });
        if (r.status === 401 && !tried) { tried = true; const now = await load(user); token = now ? await access(now, now.access === token) : null; if (!token) return reply({ connected: false, again: true }); i--; continue; }
        if (!r.ok) throw new Error('busy');
        const j = await r.json(), rows = (j.records || []).map((x: Record<string, unknown>) => ({ user_id: user, kind: b.kind, id: String(b.kind === 'recovery' ? x.cycle_id : x.id), at: x.start || x.created_at || null, data: x }));
        if (rows.length) { const w = await fetch(env('SUPABASE_URL') + '/rest/v1/forge_whoop_data?on_conflict=user_id,kind,id', { method: 'POST', headers: { ...admin(), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(rows) }); if (!w.ok) throw new Error('table'); }
        saved += rows.length; next = j.next_token || ''; if (!next) break;
      }
      return reply({ connected: true, saved, next });
    }
    return reply({ error: 'unknown' }, 400);
  } catch (e) {
    const m = e instanceof Error ? e.message : ''; return reply({ error: m === 'table' || m === 'busy' ? m : 'failed' });
  }
});
