/* FORGE reminders: repeating alerts saved to the phone's own calendar, so they work offline and with the app closed. Nothing is sent anywhere. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, $ = s => document.querySelector(s), DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KINDS = [['train', 'Workout', 'Mon, Tue, Thu, Fri and Sat', '18:00', [1, 2, 4, 5, 6], 'Time to train', 'Open FORGE and press Start.'], ['weigh', 'Weigh-in', 'Mon, Wed and Fri', '07:00', [1, 3, 5], 'Weigh in', 'Before breakfast, then save it in FORGE.'], ['supps', 'Supplements', 'Every day', '09:00', [0, 1, 2, 3, 4, 5, 6], 'Supplements', 'Tick them off in FORGE.'], ['food', 'Log your food', 'Every day', '21:30', [0, 1, 2, 3, 4, 5, 6], 'Log today’s food', 'Two minutes in FORGE.'], ['week', 'Week report', 'Sunday', '19:00', [0], 'Your week is ready', 'Play it in FORGE.']];
const saved = () => D().get('reminders', {}), pad = n => String(n).padStart(2, '0');
function open() {
  const s = saved(); U().openSheet(`<p class="fx-note">Pick what you want and add it to your calendar. The alerts arrive even when FORGE is closed.</p><form class="fx-form rm" data-form="remind">${KINDS.map(([k, t, when, at]) => { const o = s[k] || { on: k === 'train' || k === 'weigh', at }; return `<div class="rm-row"><label><input type="checkbox" name="${k}" ${o.on ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${t}</b>${when}</span></label><input type="time" name="${k}At" value="${/^\d\d:\d\d$/.test(o.at) ? o.at : at}" aria-label="${t} time"></div>`; }).join('')}<p class="fx-err" id="rmErr" role="alert" hidden></p><button class="fx-go wide">Add to calendar</button></form><details class="fx-more"><summary>Change or remove them</summary><p>To change a time, set it here and add again. Your calendar updates the old one if it can. If you see two, delete the older. On a new phone, your times come back when you sign in: press Add to calendar once. To stop one, open it in your calendar and choose Delete All Future Events.</p></details>`, { title: 'Reminders', kind: 'upper', form: true });
}
const fold = l => { const o = []; while (l.length > 70) { o.push(l.slice(0, 70)); l = ' ' + l.slice(70); } return o.concat(l).join('\r\n'); };
function ics(set, now) {
  const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FORGE//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  KINDS.forEach(([k, , , , days, t, s]) => {
    const o = set[k]; if (!o || !o.on) return; const [h, m] = o.at.split(':').map(Number), d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m); while (!days.includes(d.getDay()) || d <= now) d.setDate(d.getDate() + 1);
    const at = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`, e = new Date(d.getTime() + 6e5);
    out.push('BEGIN:VEVENT', `UID:forge-${k}@forge.app`, `SEQUENCE:${Math.floor(now / 1000) - 1700000000}`, `DTSTAMP:${z(now)}`, `DTSTART:${at(d)}`, `DTEND:${at(e)}`, days.length === 7 ? 'RRULE:FREQ=DAILY' : `RRULE:FREQ=WEEKLY;BYDAY=${days.map(x => DAYS[x]).join(',')}`, `SUMMARY:${t}`, `DESCRIPTION:${s}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  });
  return out.concat('END:VCALENDAR', '').map(fold).join('\r\n');
}
document.addEventListener('click', e => { if (e.target.closest('[data-remind]')) open(); });

/* ───────── notifications ─────────
   The phone works out the next four weeks, one message a day at most, and hands the sender only the times. The sender sends an empty nudge and the phone writes the words itself (sw.js),
   so nothing about training passes through Apple or Google. It is set per phone, so it is not synced. */
const ROWS = [['train', 'Workout days', '18:00'], ['week', 'Sunday review', '10:00'], ['weigh', 'Weigh-in', '07:00']], St = () => window.forgeStore, esc = s => U().esc(s);
const mine = () => { const p = D().get('push', null) || {}, k = p.kinds || {}; return { on: p.on === true, kinds: { train: k.train !== false, week: k.week !== false, weigh: k.weigh === true } }; }, keep = o => localStorage.setItem('forge_push', JSON.stringify({ ...mine(), ...o }));
const at = k => { const s = saved()[k], t = s && /^\d\d:\d\d$/.test(s.at) ? s.at : ROWS.find(r => r[0] === k)[2]; return k === 'week' ? '10:00' : t; };
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
function plan(K, now = new Date()) {
  const A = U().act, t = U().today(), out = [], when = (d, k) => { const x = U().parse(d), [h, m] = at(k).split(':').map(Number); x.setHours(h, m, 0, 0); return +x; };
  for (let i = 0; i < 28; i++) {
    const d = A.dayAt(t, i), w = U().parse(d).getDay(), id = K.train && !A.doneOn(d) ? A.idOn(d) : null, n = id && A.lifts(id), scale = K.weigh && [1, 3, 5].includes(w), name = id && A.META[id].name; let x = null;
    if (K.week && w === 0) x = { k: 'week', t: 'Your week is ready', s: 'See what worked, what stalled, and one change.' };
    else if (scale) x = { k: 'weigh', t: id ? `${name} today` : 'Weigh-in day', s: id ? 'Weigh in before breakfast, then open FORGE for today’s call.' : 'Step on the scale before breakfast.' };
    else if (id) x = { k: 'train', t: `${name} today`, s: `${n ? n + ' lifts. ' : ''}Open FORGE for today’s call.` };
    if (x) { x.at = when(d, x.k); x.d = d; if (x.at > +now) out.push(x); }
  }
  return out;
}
/* what this phone can do right now */
function can() {
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (ios && !app) return 'home'; if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'no'; return Notification.permission === 'denied' ? 'blocked' : 'yes';
}
const WHY = { home: 'First add FORGE to your Home Screen: tap Share in Safari, then Add to Home Screen, and open it from there.', no: 'This browser can’t receive notifications. Use calendar reminders instead.', blocked: 'Notifications are blocked for FORGE. Allow them in your phone’s settings, or use calendar reminders.', signin: 'Sign in under Backup and sync first. The sender needs to know it is you.', offline: 'You are offline. Try again when you have a signal.', failed: 'The free sender did not answer. Try again later, or use calendar reminders.' };
let busy = false, note = '';
function draw(fresh) {
  const p = mine(), c = can(), P = plan({ train: true }), next = P[0], sub = k => k === 'train' ? `${clock(at('train'))}, only if you haven’t trained yet` : k === 'week' ? `Sunday, ${clock(at('week'))}` : `Monday, Wednesday, Friday, ${clock(at('weigh'))}`, msg = note || (c === 'yes' ? '' : WHY[c]);
  const h = `<div class="rt nt"><h1>One a day, at most</h1><p class="rt-ld">${p.on ? 'On for this phone.' : 'Free on iPhone when FORGE is on your Home Screen.'}</p><div class="nt-ph" role="img" aria-label="What one looks like"><img src="icons/icon-192.png" alt=""><span><b>${esc(next ? next.t : 'FORGE')}</b>${esc(next ? next.s : 'Open FORGE for today’s call.')}</span></div>${ROWS.map(([k, t]) => `<button class="nt-r" role="switch" aria-checked="${p.kinds[k]}" data-ntk="${k}"><span>${t}<small>${sub(k)}</small></span><i aria-hidden="true"></i></button>`).join('')}${p.kinds.train && p.kinds.weigh ? '<p class="fx-note">On days with both, one message comes at the weigh-in time.</p>' : ''}${msg ? `<p class="nt-er" role="alert">${msg}</p>` : ''}<div class="rt-bt">${p.on ? '<button class="fx-quiet" data-ntoff>Turn off</button>' : `<button class="fx-go" data-nton ${busy || c !== 'yes' ? 'disabled' : ''}>${busy ? 'Turning on' : 'Turn on'}</button>`}<button class="fx-quiet" data-remind>Use calendar</button></div><p class="fx-note">No health numbers appear in a notification. If your phone can’t receive them, FORGE uses calendar reminders instead.</p></div>`;
  if (fresh) return U().openSheet(h, { title: 'Notifications', kind: 'upper' }); const o = $('#fxSheet .nt'); if (o) o.outerHTML = h;
}
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), sub = async () => { const r = await navigator.serviceWorker.getRegistration(); return r && r.pushManager ? r.pushManager.getSubscription() : null; };
/* the words stay here, for sw.js. The sender gets times and dates only */
async function hand(c, s) {
  const L = plan(mine().kinds); if (window.caches) { const n = await caches.open('notes'); await n.put('./notes.json', new Response(JSON.stringify(L.map(({ at, t, s }) => ({ at, t, s }))))); }
  const { error } = await c.sb.from('forge_push').upsert({ user_id: c.user.id, endpoint: s.endpoint, due: L.map(x => ({ at: x.at, ...(x.k === 'train' ? { d: x.d } : {}) })) }, { onConflict: 'endpoint' }); if (error) throw error;
}
async function turnOn() {
  if (busy) return; note = ''; const ask = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission(); if (ask !== 'granted') { note = ask === 'denied' ? WHY.blocked : ''; return draw(); }
  busy = true; draw(); let s = null, made = false;
  try {
    if (!navigator.onLine) throw 'offline'; const c = await St().signedIn(); if (!c) throw 'signin'; const { data, error } = await c.sb.functions.invoke('push', { body: { do: 'key' } }); if (error || !data || !data.key) throw 'failed';
    const r = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no('failed'), 8000))]); s = await r.pushManager.getSubscription(); if (!s) { s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(data.key) }); made = true; }
    await hand(c, s); keep({ on: true }); U().toast('Notifications are on');
  } catch (e) { if (made && s) s.unsubscribe().catch(() => {}); if (typeof e !== 'string') console.warn('FORGE notifications', e); note = WHY[e] || WHY.failed; }
  busy = false; draw(); const b = $('#fxSheet [data-ntoff], #fxSheet [data-nton]'); if (b) b.focus({ preventScroll: true });
}
async function turnOff() {
  /* off on this phone at once, also with no signal: without a subscription nothing can arrive */
  note = ''; keep({ on: false }); draw(); try { const s = await sub(); if (s) { const c = await St().signedIn(); if (c) await c.sb.from('forge_push').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); } if (window.caches) await caches.delete('notes'); } catch (e) { console.warn('FORGE notifications', e); } U().toast('Notifications are off');
}
/* keep the next four weeks fresh: on opening, and after a workout, a moved day or a changed setting */
let timer; async function refresh() { if (!mine().on || !navigator.onLine) return; try { const s = await sub(); if (!s || Notification.permission !== 'granted') { keep({ on: false }); return; } const c = await St().signedIn(); if (c) await hand(c, s); } catch (e) { console.warn('FORGE notifications', e); } }
const later = ms => { if (!mine().on) return; clearTimeout(timer); timer = setTimeout(refresh, ms); };
addEventListener('load', () => later(6000)); addEventListener('forge:dirty', () => later(4000)); document.addEventListener('visibilitychange', () => { if (!document.hidden) later(4000); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-notify]')) { note = ''; return draw(true); } if (e.target.closest('[data-nton]')) return turnOn(); if (e.target.closest('[data-ntoff]')) return turnOff();
  const k = e.target.closest('[data-ntk]'); if (k) { const n = k.dataset.ntk, K = mine().kinds; keep({ kinds: { ...K, [n]: !K[n] } }); draw(); const b = $(`#fxSheet [data-ntk="${n}"]`); if (b) b.focus({ preventScroll: true }); later(1500); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="remind"]'); if (!f) return; e.preventDefault(); const set = {}; KINDS.forEach(([k, , , at]) => { set[k] = { on: f.elements[k].checked, at: f.elements[k + 'At'].value || at }; });
  if (!Object.values(set).some(x => x.on)) { const m = $('#rmErr'); m.textContent = 'Turn on at least one.'; m.hidden = false; return; } D().put('reminders', set);
  const file = new File([ics(set, new Date())], 'forge-reminders.ics', { type: 'text/calendar' }); U().dirty(false);
  const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); U().closeSheet(true); U().toast('Open the file to add them');
});
window.forgeRemind = { open, ics, plan };
})();
