/* FORGE camera: counts reps for three lifts while the phone stands against something.
   The picture is read on this phone and thrown away at once. Nothing is recorded, saved or sent. The rep count is only filled in; you still tap Done. */
(function () {
'use strict';
const U = () => window.forgeUI, R = () => window.forgeRep, VO = () => window.forgeVoice, $ = s => document.querySelector(s), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const BOX = 'pose-v1', FILES = [['engine.mjs', 168], ['vision_wasm_module_internal.js', 345], ['vision_wasm_module_internal.wasm', 13794], ['pose_landmarker_lite.task', 5778]], KB = FILES.reduce((s, f) => s + f[1], 0);
const can = n => !!R() && !!R().liftFor(n) && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && 'Worker' in window && 'createImageBitmap' in window;
const has = async () => { try { const c = await caches.open(BOX); return (await Promise.all(FILES.map(f => c.match('./pose/' + f[0])))).every(Boolean); } catch { return false; } };

let run = 0, stream = null, worker = null, raf = 0, lock = null, face = 'user', job = null;
function off() { run++; cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (worker) worker.terminate(); worker = null; if (lock) { lock.release().catch(() => {}); lock = null; } if (VO()) VO().stop(); }

/* the files are kept apart from the app's own, so an app update does not download them again */
async function fetchAll(tell, me) {
  let c = null; try { c = await caches.open(BOX); } catch { /* private window: works, but not offline */ } let got = 0;
  for (const [n, kb] of FILES) {
    const u = './pose/' + n; if (c && await c.match(u)) { got += kb; tell(got / KB); continue; } const r = await fetch(u); if (!r.ok) throw new Error('down'); const type = r.headers.get('content-type') || '', parts = []; let size = 0;
    if (r.body) { const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (me !== run) { rd.cancel(); return; } if (done) break; parts.push(value); size += value.length; tell((got + Math.min(kb, size / 1000)) / KB); } } else { const b = await r.arrayBuffer(); parts.push(b); size = b.byteLength; }
    if (size < kb * 990) throw new Error('short'); got += kb; if (c) try { await c.put(u, new Response(new Blob(parts), { headers: { 'content-type': type } })); } catch { c = null; }
  }
}

function open(name, use, say) {
  off(); const kind = R().liftFor(name); if (!kind) return; const e = window.forgeEx[name.toLowerCase()] || { name, groups: [] }; job = { name, kind, use, say: say || (n => `Fill in ${n} reps`), each: R().oneArm(name), e, color: e.kind === 'lower' ? '#ff2d78' : '#1dacd6' };
  U().openSheet('<div class="cm" id="cm"></div>', { title: 'Count my reps', kind: e.kind, end: off }); intro();
}
async function intro(err) {
  const b = $('#cm'); if (!b) return; off(); const me = run, L = R().LIFTS[job.kind], here = await has(); if (me !== run || !$('#cm')) return;
  b.innerHTML = `<div class="cm-intro"><h1>${U().esc(job.name.replace(/\s*\(.*/, ''))}</h1><ol><li>${L.place}</li><li>Keep your whole body in the picture, head included.</li><li>${L.ready}, then lift. ${job.each ? 'Do both arms, one after the other. ' : ''}Tap Finish set when you are done.</li></ol>
    <p class="fx-note">The video never leaves this phone and is never saved. This is a first version: it can miscount, and it cannot see a rounding back or how hard a set is. It is a training aid, not medical advice.</p>${err ? `<p class="fx-err" role="alert">${err}</p>` : ''}
    <p class="cm-load" role="status" hidden><i></i><span></span></p><button class="fx-go wide" data-cam="start">Start camera</button>${here ? '' : `<p class="fx-note">The first time needs internet: about ${Math.round(KB / 1000)} MB, once. After that it works offline.</p>`}</div>`;
}
async function start() {
  off(); const me = run, b = $('[data-cam="start"]'), bar = $('.cm-load'); if (b) { b.disabled = true; b.textContent = 'Getting ready'; }
  /* the camera is asked for first, straight from the tap: phones refuse it later */
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: face, width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } }); if (me !== run || !$('#cm')) return s.getTracks().forEach(t => t.stop()); stream = s; }
  catch (e) { return me === run && intro(e && e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for FORGE in your phone’s settings, then try again.' : 'No camera could be opened. Another app may be using it.'); }
  try {
    if (!await has()) { if (bar) bar.hidden = false; await fetchAll(f => { const i = $('.cm-load i'); if (i) { i.style.transform = `scaleX(${f})`; $('.cm-load span').textContent = `Downloading, ${Math.round(f * 100)}%`; } }, me); } if (me !== run) return;
    if (bar) { bar.hidden = false; $('.cm-load i').style.transform = 'none'; $('.cm-load span').textContent = 'Starting'; } worker = new Worker('./forge-pose.js', { type: 'module' });
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 40000); worker.onmessage = m => { clearTimeout(t); m.data.ready ? ok() : no(new Error(m.data.failed)); }; worker.onerror = () => { clearTimeout(t); no(new Error('worker')); }; worker.postMessage({ load: 1 }); });
  } catch (e) { if (me === run) intro(navigator.onLine === false || /down|short|fetch/i.test(String(e && e.message)) ? 'The download did not finish. Check your internet and try again.' : 'This phone could not start the counter. Log your reps by hand.'); return; }
  if (me === run && $('#cm')) live(me);
}

const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function live(me) {
  const L = R().LIFTS[job.kind], A3 = window.forgeAthlete, mirror = face === 'user', S = R().create(job.kind, job.each ? 'each' : undefined), up = job.kind === 'raise', said = [];
  $('#cm').innerHTML = `<div class="cm-view ${mirror ? 'mirror' : ''}"><video playsinline muted autoplay></video><canvas aria-hidden="true"></canvas><b class="cm-n" aria-hidden="true">0</b><button class="cm-flip" data-cam="flip" aria-label="Use the other camera">Flip</button><p class="cm-say" role="status" aria-live="polite">${L.ready}</p></div>
    <div class="cm-row"><canvas class="cm-him" role="img" aria-label="The athlete moves with you and shows the path to follow"></canvas><div class="cm-side">${up ? '<p><span>Up</span><b data-t="up">–</b></p>' : '<p><span>Down</span><b data-t="down">–</b></p>'}<p><span>${up ? 'Top hold' : 'Bottom hold'}</span><b data-t="hold">–</b></p>${up ? '<p><span>Down</span><b data-t="down">–</b></p>' : '<p><span>Up</span><b data-t="up">–</b></p>'}${VO() && VO().ok() ? `<button data-cam="voice" aria-pressed="${VO().on()}">Voice</button>` : ''}</div></div>
    <button class="fx-go wide" data-cam="done">Finish set</button>`;
  const v = $('.cm-view video'), c = $('.cm-view canvas'), x = c.getContext('2d'), him = $('.cm-him'), y = him.getContext('2d'), tiny = document.createElement('canvas'), z = tiny.getContext('2d', { willReadFrequently: true }); tiny.width = 16; tiny.height = 12; v.srcObject = stream; v.play().catch(() => {});
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { if (me === run) lock = w; else w.release(); }).catch(() => {});
  stream.getVideoTracks()[0].addEventListener('ended', () => { if (me === run) intro('The camera stopped. Start it again.'); });
  let busy = false, sent = 0, light = null, lit = 0, k = 0, path = [], note = '', until = 0, spoke = 0, state = '', turned = 0, see = null, arm, moved = performance.now(), wide = null; job.S = S;
  const words = (t, ms) => { if (t !== note) { note = t; const e = $('.cm-say'); if (e) e.textContent = t; } until = performance.now() + (ms || 0); };
  const num = s => s < .05 ? '0 s' : s.toFixed(1) + ' s';
  function rep(r) {
    moved = performance.now(); const q = R().cue(job.kind, r, said), n = $('.cm-n'); if (q) said.push(q.id); else said.push(''); n.textContent = S.reps.length; $('.cm-flip').hidden = true; if (!calm()) n.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
    $('[data-t="down"]').textContent = num(up ? r.back : r.out); $('[data-t="hold"]').textContent = num(r.hold); $('[data-t="up"]').textContent = num(up ? r.out : r.back); words(q ? q.say : r.unsure ? 'Not sure about that one' : 'Good', q ? 2600 : 900); if (VO()) VO().say(`${S.reps.length}${q ? '. ' + q.say : ''}`); try { navigator.vibrate && navigator.vibrate(20); } catch { /* unsupported */ }
  }
  worker.onmessage = ({ data: d }) => {
    if (me !== run) return; busy = false; if (d.failed && !d.people) return; const o = S.push(d.people.map(p => p.xy), d.t, v.videoWidth / v.videoHeight, light), now = performance.now(); if (o.rep) rep(o.rep);
    if (S.live) { wide = wide == null ? S.live.wide : wide * .9 + S.live.wide * .1; turned = R().angle(job.kind, wide) ? turned || now : 0; } else path = [];
    if (S.live && S.at) {
      see = !see || S.state === 'lost' ? S.at.map(q => q.slice()) : see.map((q, i) => { const n = S.at[i]; return [q[0] + (n[0] - q[0]) * .5, q[1] + (n[1] - q[1]) * .5, 0, n[3]]; });
      /* the bar: on the back in a squat, in the hands otherwise */
      if (arm !== S.arm) { arm = S.arm; path = []; } if (S.state !== 'find') { const m = (a, b) => see[a][3] > .5 && see[b][3] > .5 ? [(see[a][0] + see[b][0]) / 2, (see[a][1] + see[b][1]) / 2] : see[a][3] > see[b][3] ? see[a] : see[b], w = job.each ? see[15 + S.arm] : job.kind === 'squat' ? m(11, 12) : m(15, 16); path.push(up && !job.each ? [see[15][0], see[15][1], see[16][0], see[16][1]] : [w[0], w[1]]); if (path.length > 60) path.shift(); }
    }
    if (S.why) { words(S.say, 300); if (now - spoke > 6000) { spoke = now; if (VO()) VO().say(S.say); } } else if (now > until) { if (state !== 'ready' && S.state === 'ready' && !S.reps.length) { words('Ready. Go', 1500); if (VO()) VO().say('Ready'); } else if (turned && now - turned > 1200 && !S.reps.length) words(R().angle(job.kind, wide), 400); else words(S.pace > 300 ? 'Phone is slow. Reps may be missed' : S.state === 'find' || S.state === 'lost' ? L.ready : ''); } state = S.state;
    if (S.reps.length && S.state !== 'out' && S.state !== 'back' && now - moved > 15000) finish();
  };
  function frame(now) {
    if (me !== run) return; raf = requestAnimationFrame(frame); if (document.hidden) return; const W = v.videoWidth, H = v.videoHeight; if (!W) return;
    if (now - lit > 500) { lit = now; z.drawImage(v, 0, 0, 16, 12); const d = z.getImageData(0, 0, 16, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; light = s / 192 / 255; }
    if (!busy && now - sent > 48) { busy = true; sent = now; const f = 512 / Math.max(W, H); createImageBitmap(v, { resizeWidth: Math.round(W * f), resizeHeight: Math.round(H * f) }).catch(() => createImageBitmap(v)).then(b => { if (me === run) worker.postMessage({ frame: b, t: now }, [b]); else b.close(); }).catch(() => { busy = false; }); }
    /* your lines, over you */
    const r = Math.min(2, devicePixelRatio || 1), cw = Math.round(c.clientWidth * r), ch = Math.round(c.clientHeight * r); if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } x.clearRect(0, 0, cw, ch); const g = Math.max(cw / W, ch / H), ox = (cw - W * g) / 2, oy = (ch - H * g) / 2, at = p => [ox + p[0] * W * g, oy + p[1] * H * g];
    if (S.live && see) {
      x.lineCap = x.lineJoin = 'round'; const line = (P, w, col, a) => { x.globalAlpha = a; x.strokeStyle = col; x.lineWidth = w * r; x.beginPath(); P.forEach((p, i) => { const n = P[i + 1]; if (!i) x.moveTo(p[0], p[1]); else if (n) x.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); else x.lineTo(p[0], p[1]); }); x.stroke(); };
      BONES.forEach(([a, b]) => { const p = see[a], q = see[b]; if (p[3] < .5 || q[3] < .5) return; line([at(p), at(q)], 9, '#050506', .55); line([at(p), at(q)], 4, job.color, 1); }); x.globalAlpha = 1; x.fillStyle = '#fff'; [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(i => { const p = see[i]; if (p[3] < .5) return; const [a, b] = at(p); x.beginPath(); x.arc(a, b, 4.5 * r, 0, 7); x.fill(); });
      if (path.length > 2) for (const o of up && !job.each ? [0, 2] : [0]) line(path.map(p => at([p[o], p[o + 1]])), 3, '#ffb21a', .95);
    }
    /* him, moving as far as you do, from the side you show. Counting comes first: where the phone cannot keep up, he moves less often */
    const late = S.pace > 300; if (A3 && now - (him.t || 0) > (late ? 1500 : S.pace > 140 ? 120 : 32)) { him.t = now; const hw = Math.round(him.clientWidth * r), hh = Math.round(him.clientHeight * r); if (him.width !== hw || him.height !== hh) { him.width = hw; him.height = hh; } const to = S.live ? Math.min(1, S.live.k) : 0; k += (to - k) * (late ? 1 : .35); const K = job.color === '#ff2d78' ? [1, .18, .47] : [.11, .67, .84]; y.clearRect(0, 0, hw, hh); const q = up ? 1 - k : k; A3.draw(y, hw, hh, job.e, { k: q, K, K2: K, work: .85, n: 0, tint: K, path: true, room: false, breath: 0, dt: .032, spin: 0, mirror: 0, load: U().loadFor(job.name, job.kg) }); }
  }
  raf = requestAnimationFrame(frame);
}
function finish() {
  const S = job && job.S; if (!S) return; off(); job.S = null; const s = R().sum(S), up = job.kind === 'raise', b = $('#cm'); if (!b) return; job.n = s.reps; const f = v => v.toFixed(1) + ' s', shaky = s.unsure || s.blind, slow = s.slow;
  b.innerHTML = `<div class="cm-end"><p class="cm-q">${s.two && s.two[0] && s.two[1] ? `Left ${s.two[0]}, right ${s.two[1]}. Each arm:` : s.reps ? 'I counted' : 'I did not see a full rep'}</p><div class="cm-pick" role="group" aria-label="Reps"><button data-cam="less" aria-label="One fewer">${U().ICON.minus}</button><b role="status">${s.reps}</b><button data-cam="more" aria-label="One more">${U().ICON.plus}</button></div>
    ${slow ? '<p class="cm-warn">This phone could not keep up, so reps may be missing. Close other apps or let it cool, and check the number.</p>' : shaky ? '<p class="cm-warn">I lost sight of you for part of this set, so the count may be wrong. Check it.</p>' : '<p class="fx-note">Not right? Change it before you use it.</p>'}
    ${s.left ? `<p class="fx-note">Left out ${s.left === 1 ? 'one move' : s.left + ' moves'} that looked like picking the weight up or putting it down.</p>` : ''}
    ${s.reps ? `<dl><div><dt>${up ? 'Up' : 'Down'}</dt><dd>${f(s.out)}</dd></div><div><dt>${up ? 'Top hold' : 'Bottom hold'}</dt><dd>${f(s.hold)}</dd></div><div><dt>${up ? 'Down' : 'Up'}</dt><dd>${f(s.back)}</dd></div><div><dt>${{ squat: 'Thigh angle at the bottom', rdl: 'How far you tipped', raise: 'Arm height' }[job.kind]}</dt><dd>${s.least === s.most ? s.most : s.least + ' to ' + s.most}°</dd></div></dl><p class="fx-note">Typical rep in this set, estimated from the picture. ${{ squat: '90° is thighs level with the floor.', rdl: '90° is chest level with the floor.', raise: '90° is shoulder height.' }[job.kind]}</p>` : ''}
    <button class="fx-go wide" data-cam="use" ${s.reps ? '' : 'disabled'}>${job.say(s.reps)}</button><button class="fx-quiet wide" data-cam="again">Count again</button></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cam]'); if (!b || !job) return; const a = b.dataset.cam;
  if (a === 'start') start(); if (a === 'again') { face = face || 'user'; intro(); } if (a === 'flip') { face = face === 'user' ? 'environment' : 'user'; intro(); start(); } if (a === 'done') finish(); if (a === 'voice') b.setAttribute('aria-pressed', VO().toggle());
  if (a === 'less' || a === 'more') { job.n = Math.max(0, Math.min(99, job.n + (a === 'more' ? 1 : -1))); $('.cm-pick b').textContent = job.n; const u = $('[data-cam="use"]'); u.disabled = !job.n; u.textContent = job.say(job.n); }
  if (a === 'use' && job.n) { const { n, use } = job; job = null; U().closeSheet(true); use(n); }
});
/* a call or another app takes the camera away: stop, keep what was counted */
document.addEventListener('visibilitychange', () => { if (document.hidden && stream && job) { if (job.S && job.S.reps.length) finish(); else intro('The camera stops when FORGE is not on screen. Start it again.'); } });
window.forgeCam = { open, can, live: () => !!stream, has };
})();
