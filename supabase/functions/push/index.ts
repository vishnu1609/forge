// FORGE notifications. A Supabase Edge Function named "push".
// It sends an empty nudge at the times a phone asked for. The phone writes the text itself, so no training or health data leaves the database.
// Turn "Verify JWT" off for this function: it checks the signed-in user, or the timer's key, itself.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const SITE = 'https://vishnu1609.github.io/forge/';
const env = (k: string) => (Deno.env.get(k) || '').trim();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const adminKey = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older project */ } return env('SUPABASE_SERVICE_ROLE_KEY'); };
const admin = () => { const k = adminKey(); return { apikey: k, 'Content-Type': 'application/json', ...(k.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + k }) }; };
const rest = async (path: string, init: RequestInit = {}) => { const r = await fetch(env('SUPABASE_URL') + '/rest/v1/' + path, { ...init, headers: { ...admin(), ...(init.headers || {}) } }); if (!r.ok) throw new Error('table'); const t = await r.text(); return t ? JSON.parse(t) : null; };
const b64 = (b: ArrayBuffer | Uint8Array | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const EC = { name: 'ECDSA', namedCurve: 'P-256' };

/* made once. If two calls race, both end up reading the one that was saved first */
async function pair(): Promise<JsonWebKey> {
  const have = await rest('forge_push_key?select=jwk'); if (have[0]) return have[0].jwk;
  const k = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']) as CryptoKeyPair, jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
  await rest('forge_push_key?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, jwk }) });
  return (await rest('forge_push_key?select=jwk'))[0].jwk;
}
const pub = (j: JsonWebKey) => b64(new Uint8Array([4, ...raw(j.x!), ...raw(j.y!)]));
/* only the real notification services, so a row can never point this function at another address */
const okHost = (u: string) => { try { const x = new URL(u), h = x.hostname; return x.protocol === 'https:' && !x.port && (h === 'fcm.googleapis.com' || h === 'updates.push.services.mozilla.com' || h.endsWith('.push.apple.com') || h.endsWith('.notify.windows.com')); } catch { return false; } };
async function nudge(endpoint: string, jwk: JsonWebKey, key: CryptoKey) {
  const body = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: SITE }));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body));
  return (await fetch(endpoint, { method: 'POST', redirect: 'manual', headers: { TTL: '7200', Urgency: 'normal', 'Content-Length': '0', Authorization: `vapid t=${body}.${b64(sig)}, k=${pub(jwk)}` } })).status;
}
type Row = { endpoint: string; user_id: string; due: { at: number; d?: string }[]; last: number };
async function send() {
  const now = Date.now(), rows: Row[] = await rest('forge_push?select=*'), out = { sent: 0, skipped: 0, failed: 0 }; let jwk: JsonWebKey | null = null, key: CryptoKey | null = null;
  for (const r of rows) {
    try {
      /* due in the last 40 minutes and not sent yet. Anything older is stale and stays quiet */
      const x = (Array.isArray(r.due) ? r.due : []).filter(q => typeof q?.at === 'number' && q.at <= now && q.at > now - 24e5 && q.at > r.last).pop(); if (!x) continue;
      const row = 'forge_push?endpoint=eq.' + encodeURIComponent(r.endpoint); if (!okHost(r.endpoint)) { await rest(row, { method: 'DELETE' }); continue; }
      if (x.d && /^\d{4}-\d\d-\d\d$/.test(x.d)) { const done = await rest(`forge_records?user_id=eq.${r.user_id}&kind=in.(workout,sessions)&deleted=eq.false&data->>date=eq.${x.d}&select=id&limit=1`); if (done.length) { out.skipped++; continue; } }
      /* claim it first, so two runs at once cannot send it twice */
      const mine = await rest(`${row}&last=lt.${x.at}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ last: x.at }) }); if (!mine.length) continue;
      if (!key) { jwk = await pair(); key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }, EC, false, ['sign']); }
      const s = await nudge(r.endpoint, jwk!, key); if (s === 404 || s === 410) await rest(row, { method: 'DELETE' }); if (s >= 200 && s < 300) out.sent++; else { out.failed++; console.warn('push service said', s); }
    } catch { out.failed++; }
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const cron = req.headers.get('x-forge-cron');
    if (cron) { const ok = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/forge_cron_ok', { method: 'POST', headers: admin(), body: JSON.stringify({ key: cron }) }); return ok.ok && (await ok.json()) === true ? reply(await send()) : reply({ error: 'signin' }, 401); }
    const bearer = req.headers.get('Authorization'), who = bearer && await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: { apikey: adminKey(), Authorization: bearer } }); if (!who || !who.ok) return reply({ error: 'signin' }, 401);
    const b = await req.json().catch(() => ({})); return b.do === 'key' ? reply({ key: pub(await pair()) }) : reply({ error: 'unknown' }, 400);
  } catch { return reply({ error: 'failed' }, 500); }
});
