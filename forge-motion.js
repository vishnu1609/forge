/* FORGE motion layer. One frame loop drives everything; parts that are off screen do not draw.
   With "reduce motion" on, each graphic draws one still frame. */
(function () {
'use strict';
const $ = (s, c) => (c || document).querySelector(s), $$ = (s, c) => [...(c || document).querySelectorAll(s)];
const calmQ = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => calmQ.matches;
const EASE = 'cubic-bezier(.16,1,.3,1)', clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const css = (el, n) => getComputedStyle(el).getPropertyValue(n).trim();
const rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); };

const blend = (a, b, t) => { a = rgb(a); b = rgb(b); return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t) * 255)).join()})`; };

/* ───────── frame loop ───────── */
const parts = new Set(); let raf = 0, last = 0;
const seen = new IntersectionObserver(es => { es.forEach(e => { parts.forEach(p => { if (p.el === e.target) p.on = e.isIntersecting; }); }); wake(); }, { rootMargin: '40px' });
function add(p) { p.on = true; parts.add(p); seen.observe(p.el); wake(); return p; }
function drop(p) { parts.delete(p); seen.unobserve(p.el); if (p.end) p.end(); }
function wake() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
/* Automatic quality. It watches how long frames really take. Too slow for half a second: one step down. Smooth for six seconds: one step
   up, but a step that already failed is not tried again for a minute. Reflections fade instead of switching off, so nothing jumps. */
const STEPS = [{ px: 1, taps: 12, mir: 1 }, { px: .85, taps: 10, mir: 1 }, { px: .72, taps: 8, mir: 0 }, { px: .6, taps: 5, mir: 0 }, { px: .32, taps: 3, mir: 0 }];   /* the last one is only for a device that draws without a graphics chip */
const Q3 = { n: 0, mir: 1, slow: 0, good: 0, bad: [0, 0, 0, 0, 0], ms: 16, gap: 0 };
function judge(ms, now) {
  if (Q3.keep != null) return Q3.n = Q3.keep;                                 /* a test can hold one level */
  /* one long gap is a pause, such as opening another app. Several in a row are a device that cannot keep up. */
  if (ms > 1500 || ms > 250 && ++Q3.gap < 3) return Q3.n; if (ms <= 250) Q3.gap = 0; Q3.ms += (ms - Q3.ms) * .1;
  if (ms > 21) { Q3.slow += ms; Q3.good = 0; } else { Q3.slow = Math.max(0, Q3.slow - ms * .5); Q3.good += ms; }
  if (Q3.slow > 500 && Q3.n < 3) { Q3.bad[Q3.n] = now; Q3.n++; Q3.slow = Q3.good = 0; }
  else if (Q3.good > 6000 && Q3.n > 0 && Q3.n < 4 && (!Q3.bad[Q3.n - 1] || now - Q3.bad[Q3.n - 1] > 60000)) { Q3.n--; Q3.slow = Q3.good = 0; }
  return Q3.n;
}
let drew = false, rest = 0;
/* a full-screen sheet, such as the rep counter, hides everything under it: nothing there is drawn until it closes */
const under = el => document.body.classList.contains('has-sheet') && !!el.closest('main, #fxPlayer');
function frame(now) {
  raf = 0; const took = now - last - rest; if (drew && !calm()) judge(took, now); if (A3() && A3().soft() && Q3.n < 4 && Q3.keep == null) { Q3.n = 4; Q3.mir = 0; }
  /* drawing that takes long leaves the phone as much time again for taps and scrolling */
  rest = drew && took > 45 && Q3.n >= 3 && !calm() ? Math.min(took * 1.5, 400) : 0; drew = false; const dt = Math.min(.05, (now - last) / 1000); last = now; let busy = false;
  parts.forEach(p => {
    if (!p.el.isConnected) return drop(p);
    if (!p.on || under(p.el)) return;
    if (calm()) { if (!p.still) { p.still = p.draw(now / 1000, 0) !== false; if (!p.still) busy = true; } return; }
    p.still = false; p.draw(now / 1000, dt); busy = true;
  });
  if (busy && !document.hidden) { if (rest) { raf = -1; setTimeout(() => { raf = requestAnimationFrame(frame); }, rest); } else raf = requestAnimationFrame(frame); }
}
document.addEventListener('visibilitychange', wake); let lid = false; new MutationObserver(() => { const now = document.body.classList.contains('has-sheet'); if (lid && !now) wake(); lid = now; }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); calmQ.addEventListener('change', wake);
const clamp01 = v => Math.max(0, Math.min(1, v));
function fit(c, cap, k) { const d = Math.min((devicePixelRatio || 1) * (k || 1), cap || 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return d; }

/* ───────── the panther ───────── */
const FACE = new Image(); FACE.src = 'icons/panther-face.png';
const FACE_READY = FACE.decode ? FACE.decode().catch(() => {}) : new Promise(r => { FACE.onload = r; });
const point = { x: 0, y: 0, tx: 0, ty: 0, hot: 0 };
addEventListener('pointermove', e => { point.tx = e.clientX / innerWidth * 2 - 1; point.ty = e.clientY / innerHeight * 2 - 1; point.cx = e.clientX; point.cy = e.clientY; point.hot = 1; }, { passive: true });
addEventListener('pointerdown', e => { point.cx = e.clientX; point.cy = e.clientY; point.hot = 1.6; }, { passive: true });
addEventListener('deviceorientation', e => { if (e.gamma == null) return; point.tx = clamp(e.gamma / 28, -1, 1); point.ty = clamp((e.beta - 45) / 34, -1, 1); }, { passive: true });

const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
const V1 = 'attribute vec2 p;uniform vec4 box;varying vec2 uv;void main(){uv=vec2(p.x,1.-p.y);uv=(uv-.5)*1.3+.5;vec2 q=box.xy+vec2(uv.x,uv.y)*box.zw;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}';
const F1 = `precision highp float;varying vec2 uv;uniform sampler2D tex;uniform float t,show,gone,blink,hot,flash,mood;uniform vec2 tilt,ptr;uniform vec3 col,eye;${NOISE}
float el(vec2 u,vec2 c,vec2 r){vec2 d=(u-c)/r;return dot(d,d);}
void main(){vec2 u=uv;float depth=1.-clamp(el(u,vec2(.40,.52),vec2(.62,.62)),0.,1.);
u-=tilt*vec2(.062,.044)*(depth-.35);u.y+=sin(t*1.25)*.0045*(u.y-.2);u.x+=sin(t*.6+u.y*3.)*.0022;
float d=distance(u*vec2(.83,1.),ptr*vec2(.83,1.));u+=normalize(u-ptr+1e-4)*sin(d*46.-t*9.)*.007*hot*exp(-d*7.);
vec2 e1=vec2(.136,.385),e2=vec2(.56,.405);float a1=el(u,e1,vec2(.16,.085)),a2=el(u,e2,vec2(.14,.09));
if(a1<1.)u.y=e1.y+(u.y-e1.y)/mix(1.,max(blink,.06),smoothstep(1.,.45,a1));if(a2<1.)u.y=e2.y+(u.y-e2.y)/mix(1.,max(blink,.06),smoothstep(1.,.45,a2));
if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;float a=texture2D(tex,u).a;if(a<.02)discard;
float isEye=max(smoothstep(1.,.72,el(u,e1,vec2(.15,.078))),smoothstep(1.,.72,el(u,e2,vec2(.125,.082))));
float nz=n(u*vec2(26.,31.))*.65+n(u*70.)*.35;float r=distance(u,vec2(.35,.4))*.75;
float k=show*1.75-r-nz*.55;float vis=smoothstep(0.,.05,k);float edge=smoothstep(.16,.0,k)*vis;
float g=gone*1.5-nz*.5-(1.-u.y)*.5;vis*=1.-smoothstep(0.,.05,g);edge+=smoothstep(-.12,0.,g)*(1.-smoothstep(0.,.05,g))*step(.001,gone);
float wave=pow(.5+.5*sin(u.x*5.+u.y*7.-t*1.7+n(u*5.)*3.),6.);
float lit=exp(-d*3.1)*(.55+.6*hot)+.38+wave*.62;vec3 c=mix(col*.34,col,clamp(lit,0.,1.));c=mix(c,vec3(1.),clamp(lit-1.,0.,1.)*.7);
float hi=max(mood,0.),lo=max(-mood,0.);c*=1.+hi*.14-lo*.30;vec3 ec=eye*(.97+.13*sin(t*2.1))*(1.-lo*.42)+eye*hi*(.30+.22*sin(t*3.3));c=mix(c,ec,isEye);c=mix(c,mix(col,vec3(1.),.75),clamp(edge,0.,1.));c=mix(c,vec3(1.),flash*(.35+.65*isEye));
a*=vis;gl_FragColor=vec4(c*a,a);}`;
const V2 = `attribute vec4 q;uniform vec4 box;uniform vec2 res,tilt;uniform float t,show,gone,flash,px;varying float al;varying float s;${NOISE}
void main(){float sd=q.z,s2=q.w;s=s2;float a=clamp(show*1.9-sd*.9,0.,1.);a=1.-pow(1.-a,3.);
float ang=sd*40.+(1.-a)*5.;vec2 from=q.xy+vec2(cos(ang),sin(ang))*(.5+s2*1.1)*(1.-a);
float life=fract(t*(.05+s2*.09)+sd);vec2 ember=vec2(sin(t*.8+sd*30.)*.05+life*.10,-life*(.24+s2*.3));
float loop=step(.62,s2);vec2 u=from+ember*loop*a;float g=clamp(gone*1.7-sd*.6,0.,1.);u+=vec2(sin(sd*50.)*.35,-.75-s2*.5)*g*g;
u+=normalize(q.xy-vec2(.4,.45))*flash*(.25+s2*.5);
vec2 p=box.xy+u*box.zw;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
al=mix((1.-smoothstep(.75,1.,a))*smoothstep(0.,.15,show)*.95,(1.-life)*smoothstep(0.,.12,life)*.85,loop*a);al=max(al*(1.-g),(g>0.?sin(g*3.14)*.9:0.));al=max(al,flash*.9);
gl_PointSize=px*(1.6+s2*3.4);}`;
const F2 = 'precision mediump float;varying float al;varying float s;uniform vec3 col;void main(){vec2 p=gl_PointCoord-.5;float c=cos(s*20.),k=sin(s*20.);p=mat2(c,-k,k,c)*p;float d=abs(p.x)*1.1+abs(p.y)*2.6;if(d>.5)discard;gl_FragColor=vec4(mix(col,vec3(1.),s*.5),1.)*al;}';

function panther(host, anchor, scrollFades) {
  const c = document.createElement('canvas'); c.className = 'fm-cat'; c.setAttribute('aria-hidden', 'true');
  const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  anchor.after(c);
  const prog = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn('FORGE shader', gl.getShaderInfoLog(o)); gl.attachShader(p, o); }); gl.linkProgram(p); const u = {}; return { p, u: n => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }; };
  let mood = 0, feel = 0, askMood = 0, A, B, quad, pts, count = 0, ready = false, show = 0, flash = 0, lunge = 0, nextBlink = 3, blinkT = -1, vis = 1;
  FACE_READY.then(() => {
    if (!FACE.naturalWidth) return;
    A = prog(V1, F1); B = prog(V2, F2); quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, FACE);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(x => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
    const s = document.createElement('canvas'), W = s.width = 168, H = s.height = 202, x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(FACE, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, out = [];
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 120 && Math.random() < .55) out.push((i % W + .5) / W, ((i / W | 0) + .5) / H, Math.random(), Math.random());
    count = out.length / 4; pts = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pts); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); ready = true; host.classList.add('has-cat'); wake();
  });
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; host.classList.remove('has-cat'); c.remove(); });
  const part = add({
    el: c,
    draw(t, dt) {
      if (!ready) return false;
      if (calm()) { show = 1; } else show = Math.min(1, show + dt / 1.9);
      const dpr = fit(c, 1.75), R = host.getBoundingClientRect(), r = anchor.getBoundingClientRect(); if (!c.width || !r.width) return false;
      point.x += (point.tx - point.x) * .06; point.y += (point.ty - point.y) * .06; point.hot *= .965; flash *= .92; if (t > askMood) { askMood = t + 1; feel = window.forgeUI && scrollFades ? window.forgeUI.mood() : 0; } mood += (feel - mood) * (calm() ? 1 : .03); lunge += ((lunge > .01 ? 1 : 0) * 0 - lunge) * .045;
      if (t > nextBlink) { blinkT = t; nextBlink = t + 2.6 + Math.random() * 4; }
      const b = blinkT > 0 ? clamp(Math.abs((t - blinkT) / (mood < -.5 ? .3 : .11) - 1), 0, 1) : 1;
      const sway = calm() ? 0 : 1, tx = clamp(point.x + Math.sin(t * .45) * .35 * sway, -1.2, 1.2), ty = clamp(point.y * .7 + Math.sin(t * .33 + 1) * .25 * sway, -1.1, 1.1);
      const gone = scrollFades ? clamp((-R.top - 20) / (R.height * 1.05), 0, 1) : 0, z = 1 + lunge * .5 + Math.sin(t * 1.25) * .006 * sway;
      const bw = r.width / R.width * z, bh = r.height / R.height * z, box = [(r.left - R.left + r.width / 2) / R.width - bw * .45, (r.top - R.top + r.height / 2) / R.height - bh * .45 - bh * .05, bw, bh];
      const st = getComputedStyle(anchor), col = rgb(st.getPropertyValue('--catc').trim() || '#1dacd6'), eye = rgb(st.getPropertyValue('--cate').trim() || '#ff2d78');
      const px = ((point.cx || 0) - R.left) / R.width, py = ((point.cy || 0) - R.top) / R.height;
      gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const set = o => { gl.useProgram(o.p); gl.uniform4fv(o.u('box'), box); gl.uniform1f(o.u('t'), t % 1000); gl.uniform1f(o.u('show'), show); gl.uniform1f(o.u('gone'), gone); gl.uniform1f(o.u('flash'), flash); gl.uniform2f(o.u('tilt'), tx, ty); gl.uniform3fv(o.u('col'), col); };
      set(A); gl.uniform1f(A.u('blink'), Math.min(b, 1 + Math.min(0, mood) * .42)); gl.uniform1f(A.u('mood'), mood); gl.uniform1f(A.u('hot'), clamp(point.hot, 0, 1.4) * vis); gl.uniform3fv(A.u('eye'), eye); gl.uniform2f(A.u('ptr'), (px - box[0]) / box[2], (py - box[1]) / box[3]);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); let l = gl.getAttribLocation(A.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!calm()) { set(B); gl.uniform1f(B.u('px'), dpr * Math.max(1, r.width / 420)); gl.bindBuffer(gl.ARRAY_BUFFER, pts); l = gl.getAttribLocation(B.p, 'q'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, Math.round(count * (mood < 0 ? 1 + mood * .55 : 1))); }
    },
    end() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  });
  return { part, wake() { show = 0; wake(); }, roar() { flash = 1; lunge = 1; } };
}

/* ───────── the athlete: the 3D body from forge-athlete.js, in time with the lift's tempo ───────── */
const beats = s => { const m = String(s || '').match(/\d+/g); const v = m && m.length >= 3 ? m.map(Number) : [2, 0, 1, 1]; const b = [Math.max(v[0], 1.2), v[1], Math.max(v[2], .85), Math.max(v[3] || 0, .35)]; if (b[1] < .35) { b[0] -= .35 - b[1]; b[1] = .35; } return b; };
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, press = k => 1 - Math.pow(1 - k, 2.2) * (1 - k * .25);
const BEAT = ['Ease', 'Stretch', 'Drive', 'Squeeze'], TINT = ['#2f86ff', '#9a55ff', '#ff7614', '#ffb51f'];
/* the moment each phase is held at, and where the clock carries on from */
const HOLD = [.5, 1, .5, 0], holdAt = (b, n) => n === 0 ? b[0] / 2 : n === 1 ? b[0] + b[1] * .5 : n === 2 ? b[0] + b[1] + b[2] / 2 : b[0] + b[1] + b[2] + b[3] * .3;
function phaseAt(b, t) {
  let x = t % (b[0] + b[1] + b[2] + b[3]); if (x < b[0]) return { k: ease(x / b[0]), n: 0, left: b[0] - x };
  x -= b[0]; if (x < b[1]) return { k: 1, n: 1, left: b[1] - x };
  x -= b[1]; if (x < b[2]) return { k: 1 - ease(x / b[2]), n: 2, left: b[2] - x };
  x -= b[2]; return { k: 0, n: 3, left: b[3] - x };
}
const A3 = () => window.forgeAthlete;
/* the light in the room: cool on upper days, pink on lower days, warm for boxing */
const MOOD = { box: [1, .56, .22], rest: [.62, .70, .82], home: [.55, .62, .74] };
const mixTo = (a, b, dt) => a + (b - a) * Math.min(1, dt * 6);
/* four seconds in, six seconds out */
const inhale = () => Date.now() % 10000 < 4000, breath = () => { const s = Date.now() % 10000 / 1000; return s < 4 ? -Math.cos(s / 4 * Math.PI) : Math.cos((s - 4) / 6 * Math.PI); };
/* the man carries over from one screen of the workout to the next, so he never jumps */
const carry = {};
function athlete(host) {
  const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); host.prepend(c);
  const el = (cls, on) => { if (!on) return null; const p = document.createElement('p'); p.className = cls; p.setAttribute('aria-hidden', 'true'); host.append(p); return p; };
  const quiet = host.dataset.quiet != null, tag = el('fm-beat', !quiet), cap = el('fm-cap', host.dataset.cap != null), names = host.dataset.demo.split('|'), x = c.getContext('2d');
  const root = host.closest('[data-steps]');
  let cur = -1, ex, B, walk, began = 0, sum = 4, shown = 0, label = '', yaw = 0, vel = 0, grab = null, swap = null, K = [1, 1, 1], K2 = K, fat = null, turn = null, now = null, tint = null, kk = null, held = null, sides = 0, S = null, eq = 0, ghostA = 0, ghostK = 0;
  const tale = host.dataset.story, STY = () => window.forgeStory;
  const load = (i, t) => {
    cur = i; const n = swap || names[i]; ex = (window.forgeEx || {})[n.toLowerCase()] || { name: n, equip: '', groups: [], tempo: '' }; walk = A3().alternates(n); sides = A3().sides(n); held = null; kk = null;
    B = walk ? [.62, 0, .62, 0] : n === 'idle' ? [2.6, 0, 2.6, 0] : beats(ex.tempo); sum = B[0] + B[1] + B[2] + B[3]; began = t; shown = 0;
    if (cap) cap.textContent = n.replace(/\s*\(.*/, ''); K = rgb(css(host, host.forgeMap ? '--upper' : '--k') || '#1dacd6'); K2 = host.forgeMap || host.forgeLit && /^(idle|boxing)$/.test(names[0]) ? rgb(css(host, '--lower') || '#ff2d78') : K;
  };
  const part = add({ el: host, draw(t, dt) {
    if (!A3() || A3().failed()) return true;
    const told = tale != null && STY() && !calm() && !host.forgeLink && names.length === 1 && !/farmer|^idle$/i.test(names[0]);
    /* an ordinary monitor has one dot per pixel: draw him at twice the size and let the browser shrink it, so his edges are smooth */
    const step = STEPS[calm() ? 0 : Q3.n]; drew = true; Q3.mir = calm() ? 1 : clamp01(Q3.mir + (step.mir > Q3.mir ? dt : -dt) * 1.5); fit(c, 2 * step.px, step.px * (Q3.n < 4 && devicePixelRatio < 2 ? 2 / devicePixelRatio : 1)); const W = c.width, H = c.height; if (!W) return false;
    /* between sets he stands and breathes, then the next lift slides in */
    const R = host.forgeRest, want = R && R.left > 8 && !told ? 'idle' : null; if (want !== swap && cur >= 0) { const back = swap; swap = want; load(cur, t); if (back && R && !calm()) c.animate([{ transform: 'translateX(70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: EASE }); } else swap = want;
    const Q = host.forgeLink; if (Q) { if (Q.t !== t) { Q.clk += (Q.t == null ? 0 : Math.min(.1, t - Q.t)) * Q.speed; if (Q.turn != null) { Q.yaw = calm() ? Q.turn : mixTo(Q.yaw, Q.turn, dt); if (Math.abs(Q.turn - Q.yaw) < .004) { Q.yaw = Q.turn; Q.turn = null; } } Q.t = t; } if (grab) Q.yaw = yaw; else { yaw = Q.yaw; vel = 0; } }
    if (cur < 0) load(0, t); if (names.length > 1 && t - began > Math.max(sum * 2, 5) && !calm() && !grab) load((cur + 1) % names.length, t);
    const boxer = names[cur] === 'boxing' && !swap; let ph = calm() && !(Q && Q.speed !== 1 && Q.go) ? { k: swap || boxer || names[cur] === 'idle' ? 0 : Q ? Q.still : .55, n: -1, left: 0 } : phaseAt(B, host.forgePace ? host.forgePace() : Q ? Q.clk : t - began);
    const hold = Q ? Q.hold : host.forgeHold, clk = host.forgePace ? host.forgePace() : Q ? Q.clk : t - began, still = names[cur] === 'idle' || boxer || walk || !!swap;
    let r = null, pose = null, gx = null, from = null;
    if (told) {
      if (!S) { const c = carry[tale], ok = c && c.S && c.until > performance.now(); S = STY().create(names[0], ok ? c.S : null); if (ok) { shown = 1; yaw = c.yaw; if (c.S.name !== names[0]) from = { c: c.canvas, a: 1 }; } S.react = host.forgeReact || S.react; if (from) S.old = from; S.cam = S.cam || {}; }
      r = STY().step(S, dt, { rest: R, hold, pace: host.forgePace || null, B, reps: host.forgeReps, load: host.forgeLoad }); ph = r.ph;
    }
    /* lifts done one side at a time change sides where both sides look the same */
    let side = r ? sides ? S.rep & 1 : 0 : !sides || calm() && hold == null ? 0 : Math.floor((sides === 1 ? clk + B[2] + B[3] : clk) / sum) & 1;
    if (hold != null && !still && (!r || r.mode === 'reps')) {
      if (!held || held.n !== hold) { held = { n: hold, side: held ? held.side : side }; if (r) S.clk = Math.max(0, holdAt(B, hold) - (S.s.top ? 0 : B[0] + B[1])); else if (!Q) began = t - holdAt(B, hold) - (held.side !== (sides === 1 && hold > 1 ? 1 : 0) ? sum : 0); }
      side = r ? side : held.side; kk = kk == null || calm() ? HOLD[hold] : kk + (HOLD[hold] - kk) * Math.min(1, dt * 9); if (Math.abs(kk - HOLD[hold]) < .002) kk = HOLD[hold]; ph = { k: kk, n: hold, left: 0 };
    } else { held = null; if (!still && ph.n >= 0) { kk = kk == null ? ph.k : kk + (ph.k - kk) * Math.min(1, dt * 22); if (Math.abs(kk - ph.k) < .03) kk = ph.k; ph = { ...ph, k: kk }; } else kk = null; }
    if (r) {
      if (r.mode === 'reps') { const h = r.h, x = ph.n === 2 ? 1 - ph.left / Math.max(B[2], .1) : 0; pose = A3().kit.skeleton(S.s.mv, ph.k, side, h * .007 * Math.sin(Math.max(0, Math.min(1, x)) * Math.PI)); } else pose = r.sk;
      pose = STY().settle(S, pose); gx = r.mode === 'reps' || r.held === 1 && !(r.gx && r.gx.hold) ? null : r.gx; eq += ((r.mode === 'reps' ? 1 : 0) - eq) * Math.min(1, dt * 6);
      carry[tale] = { S, yaw, canvas: c, until: performance.now() + 1500 };
    }
    { const c = rgb(TINT[ph.n < 0 ? 2 : ph.n]); tint = !tint || calm() ? c : tint.map((v, i) => v + (c[i] - v) * Math.min(1, dt * 16)); }
    if (host.forgeBad && !calm() && hold == null) { const f = A3().flaw(names[cur]); if (f && f.quick) { const p = phaseAt([.3, 0, .28, .12], Q ? Q.clk : t); ph = { ...ph, k: p.k }; } if (f) ph = { ...ph, k: f.part[0] + (f.part[1] - f.part[0]) * ph.k }; } if (!grab) { yaw += vel; vel *= .94; }
    const work = calm() ? 1 : ([.62, .8, 1, .95][ph.n] || .8) * (r ? .25 + .75 * eq : 1); x.clearRect(0, 0, W, H); x.globalAlpha = calm() ? 1 : Math.min(1, shown);
    const m = host.forgeMap, goal = host.forgeFat; if (goal != null) { const to = Array.isArray(goal) ? goal : [goal, goal, goal, goal]; fat = !fat || calm() ? to.slice() : fat.map((v, i) => v + (to[i] - v) * Math.min(1, dt * 7)); }
    const TW = host.forgeTurn; if (TW) { if (grab) TW.yaw = yaw; else yaw = TW.yaw; vel = 0; }
    if (turn != null && !grab) { const go = turn - yaw; yaw += go * Math.min(1, dt * 5); vel = 0; if (Math.abs(go) < .01) turn = null; }
    now = { k: ph.k, bad: !!host.forgeBad, cmp: !!Q, breath: calm() ? 0 : r ? r.air != null ? r.air * (1 + r.tire * .5) : breath() * 1.3 : swap ? breath() : null, dt, ...(r ? { sk: pose, gx, cam: S.cam, held: r.mode === 'reps' ? 1 : r.held, bottle: r.bottle, drink: r.bottle && r.bottle.up[1] !== 1, shake: r.tire, push: r.last, lift: eq, bend: r.h * (r.mode === 'reps' ? 1 + (ph.n === 2 ? .7 * Math.sin(Math.min(1, ph.left / B[2]) * Math.PI) : 0) : r.held ? .8 : 0), wide: r.mode === 'reps' || r.mode === 'setup' && S.t > S.s.T * .45 || r.mode === 'finish' && S.t < S.s.T * .4 ? null : r.mode === 'setup' || r.mode === 'finish' ? S.s.wide : S.s.stroll } : null), spin: yaw + (calm() || m || Q ? 0 : Math.sin(t * .4) * .30), K, K2, work, n: ph.n, side, tint: still || host.forgeLit || m ? null : tint, path: !still && !m && (!quiet || !!Q) && (!r || r.mode === 'reps' && S.su >= 1), load: swap ? null : host.forgeLoad, lit: host.forgeLit, map: !!m, room: !m && (!quiet || !!Q), sweat: host.forgeSweat || 0, taps: step.taps, mirror: Q3.mir, mood: MOOD[(host.closest('[data-kind]') || {}).dataset?.kind], sel: m && m.sel, fat, pad: +host.dataset.pad || 1.1, dy: +host.dataset.dy || 0 };
    if (m && host.forgeTone) now.tone = host.forgeTone; if (host.forgePad) now.pad = host.forgePad;
    /* last session's man: the same tempo, his own reps, then he stands and watches */
    const GH = host.forgeGhost; if (r && GH && step.mir && GH.reps) { const doing = r.mode === 'reps' && S.rep < GH.reps, to = r.mode !== 'reps' || hold != null ? 0 : doing ? .42 : .16; ghostA += (to - ghostA) * Math.min(1, dt * 4); if (ghostA > .01) { ghostK = doing ? ph.k : ghostK + ((S.s.top ? 0 : 1) - ghostK) * Math.min(1, dt * 4); now.ghost = { a: ghostA, load: GH.load, sk: A3().kit.skeleton(S.s.mv, ghostK, side) }; } }
    if (boxer) now.sk = A3().box(calm() ? null : t - began);
    const ok = A3().draw(x, W, H, ex, now);
    if (S && S.old) { S.old.a -= dt / .45; if (S.old.a > 0) { x.globalAlpha = ease(S.old.a); x.drawImage(S.old.c, 0, 0, W, H); } else S.old = null; }
    x.globalAlpha = 1; if (!ok) return false; shown += dt * 3.5; host.classList.add('is-on');
    const lab = ph.n < 0 || walk || swap || quiet && !root ? '' : ph.n + '|' + Math.ceil(ph.left - .02) + (hold != null ? 'h' : '');
    if (lab !== label) { label = lab; if (tag) tag.innerHTML = lab ? `<b style="--p:${TINT[ph.n]}">${BEAT[ph.n]}</b>${hold == null && B[ph.n] >= 1 ? Math.ceil(ph.left - .02) : ''}` : ''; if (root) $$('[data-step]', root).forEach(l => l.classList.toggle('now', !!lab && +l.dataset.step === ph.n)); }
  } });
  /* drag sideways to look around the lift */
  host.addEventListener('pointerdown', e => { grab = { x: e.clientX, y: yaw, x0: e.clientX, y0: e.clientY, t: e.timeStamp }; vel = 0; turn = null; });
  host.addEventListener('pointermove', e => { if (!grab) return; const to = grab.y - (e.clientX - grab.x) / host.clientWidth * 4.2; vel = to - yaw; yaw = to; if (calm()) { part.still = false; if (host.forgeTurn) host.forgeTurn.yaw = yaw; wake(); } });
  host.addEventListener('pointerup', e => { const g = grab; grab = null; if (!g || !host.forgeMap || !now || e.timeStamp - g.t > 500 || Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 9) return; const r = c.getBoundingClientRect(), hit = A3().draw(x, c.width, c.height, ex, { ...now, pick: [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }); if (hit) host.forgeMap.tap(hit); });
  ['pointercancel', 'pointerleave'].forEach(n => host.addEventListener(n, () => { grab = null; }));
  /* redraw a still frame, or turn him to show his front or back */
  host.forgeNow = () => now; host.forgeStory = () => S;
  host.forgeRedo = side => { if (side != null) { if (calm()) yaw = side; else turn = side; } part.still = false; wake(); };
}

/* ───────── liquid ───────── */
function liquid(c, get) {
  const x = c.getContext('2d'); let lv = null, slosh = 0;
  add({ el: c, draw(t, dt) { const o = get(), d = fit(c, 1.5), W = c.width, H = c.height; if (!W) return false; if (lv == null) lv = o.from == null ? o.level : o.from; const diff = o.level - lv; if (Math.abs(diff) > .02) slosh = Math.min(1, slosh + Math.abs(diff) * .5); lv += calm() ? diff : diff * Math.min(1, dt * 4.5); slosh *= .982;
    x.clearRect(0, 0, W, H); if (lv < .003) return; [[.45, 1.3, 0], [1, 1, 2]].forEach(([al, sp, ph]) => { x.globalAlpha = al; x.fillStyle = o.color; x.beginPath(); x.moveTo(0, H); const amp = calm() ? 0 : (o.amp + slosh * o.amp * 3) * d; for (let i = 0; i <= 28; i++) { const u = i / 28; x.lineTo(u * W, H - lv * H + Math.sin(u * 7 + t * 2.1 * sp + ph) * amp + Math.sin(u * 13 - t * 1.6 + ph) * amp * .45); } x.lineTo(W, H); x.fill(); }); x.globalAlpha = 1; } });
}

/* a heartbeat trace that sweeps across the Health hero */
function pulse(c) {
  const x = c.getContext('2d');
  const beat = u => { u = (u % 1 + 1) % 1; const g = (m, w, h) => h * Math.exp(-Math.pow((u - m) / w, 2)); return g(.22, .035, .10) - g(.345, .012, .14) + g(.375, .013, 1) - g(.41, .014, .26) + g(.62, .05, .20); };
  add({ el: c, draw(t) {
    const d = fit(c, 2), W = c.width, H = c.height; if (!W) return false; x.clearRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
    const n = 260, head = calm() ? 1 : (t / 4.2) % 1, y = u => H * .46 - beat(u * (+c.dataset.bpm ? c.dataset.bpm * .07 : Math.max(2, W / d / 210))) * H * .27;
    for (let i = 1; i <= n; i++) {
      const u = i / n, age = calm() ? .35 : (head - u + 1) % 1, al = Math.pow(1 - age, 1.6); if (al < .03) continue;
      x.globalAlpha = al; x.strokeStyle = age < .03 ? '#fff' : '#ff2d78'; x.lineWidth = (2 + 4 * Math.pow(1 - age, 8)) * d; x.beginPath(); x.moveTo((i - 1) / n * W, y((i - 1) / n)); x.lineTo(u * W, y(u)); x.stroke();
    }
    x.globalAlpha = 1; if (!calm()) { x.fillStyle = '#fff'; x.beginPath(); x.arc(head * W, y(head), 5 * d, 0, 7); x.fill(); }
  } });
}

/* ───────── sparks and claws, drawn over everything ───────── */
let over, ox, sparks = [], overOn = false;
function overlay() {
  if (!over) { over = document.createElement('canvas'); over.className = 'fm-over'; over.setAttribute('aria-hidden', 'true'); document.body.append(over); ox = over.getContext('2d'); }
  if (overOn) return; overOn = true; over.style.display = 'block'; let was = performance.now();
  const step = now => { const dt = Math.min(.04, (now - was) / 1000); was = now; const d = fit(over, 1.5), W = over.width, H = over.height; ox.clearRect(0, 0, W, H);
    sparks = sparks.filter(s => (s.l -= dt) > 0); sparks.forEach(s => { s.v[1] += 1500 * dt; s.v[0] *= .985; const px = s.p[0], py = s.p[1]; s.p[0] += s.v[0] * dt; s.p[1] += s.v[1] * dt; ox.strokeStyle = s.c; ox.lineWidth = s.w * d * Math.min(1, s.l * 3); ox.lineCap = 'round'; ox.beginPath(); ox.moveTo((px - s.v[0] * .016) * d, (py - s.v[1] * .016) * d); ox.lineTo(s.p[0] * d, s.p[1] * d); ox.stroke(); });
    if (sparks.length) requestAnimationFrame(step); else { overOn = false; over.style.display = 'none'; } };
  requestAnimationFrame(step);
}
/* five thin blades rip down over the new screen, then close. The screen is already there and takes taps: nothing ever waits for this */
function claws(color) {
  if (calm()) return;
  const box = document.createElement('div'), n = 5, thin = .10, SOFT = 'cubic-bezier(.65,0,.35,1)'; box.className = 'fm-claws'; box.setAttribute('aria-hidden', 'true'); box.style.setProperty('--c', color); box.innerHTML = '<i><b></b></i>'.repeat(n); document.body.append(box);
  const run = (e, from, to, ms, delay, easing) => e.animate([{ transform: from }, { transform: to }], { duration: ms, delay, easing, fill: 'both' });
  $$('i', box).forEach((e, i) => run(e, 'translateY(-104%)', 'none', 260, i * 32, 'cubic-bezier(.3,0,.1,1)'));
  const end = $$('b', box).map((e, i) => { run(e, `scaleX(${thin})`, `scaleX(${thin})`, 1, 0, 'linear'); return run(e, `scaleX(${thin})`, 'scaleX(0)', 420, 230 + i * 45, SOFT); }); end[n - 1].finished.then(() => box.remove(), () => box.remove());
}
function burst(x, y, color, n, power) { if (calm()) return; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = (300 + Math.random() * 620) * (power || 1); sparks.push({ p: [x, y], v: [Math.cos(a) * v, Math.sin(a) * v], l: .35 + Math.random() * .6, w: 1.5 + Math.random() * 3, c: Math.random() < .35 ? '#fff' : color }); } overlay(); }

/* ───────── type, numbers and cards ───────── */
function letters(el, gap) {
  if (!el || calm() || el.dataset.split === el.textContent) return; const text = el.textContent; el.dataset.split = text; el.setAttribute('aria-label', text); el.textContent = '';
  text.split(/(\s+)/).forEach(w => { if (!w.trim()) return el.append(w); const s = document.createElement('span'); s.className = 'fm-w'; s.setAttribute('aria-hidden', 'true'); [...w].forEach(ch => { const i = document.createElement('i'); i.textContent = ch; s.append(i); }); el.append(s); });
  $$('.fm-w i', el).forEach((i, n) => i.animate([{ transform: 'translateY(105%) skewY(14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 720, delay: 60 + n * (gap || 38), easing: EASE, fill: 'backwards' }));
}
function count(el) {
  const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)); if (!node) return; const m = node.nodeValue.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/s); if (!m) return; const end = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, full = node.nodeValue; if (!end) return; const t0 = performance.now();
  const step = now => { if (!el.isConnected) return; const k = clamp((now - t0) / 850, 0, 1), v = end * (1 - Math.pow(1 - k, 4)); node.nodeValue = k === 1 ? full : m[1] + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3]; if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
const grow = (sel, card, frames, gap, ms) => $$(sel, card).forEach((e, i) => e.animate(frames, { duration: ms || 700, delay: 120 + i * gap, easing: EASE, fill: 'backwards' }));
function enter(card) {
  card.animate([{ transform: 'perspective(900px) translateY(28px) rotateX(-5deg)', opacity: .0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: EASE });
  $$('.fx-meter b, .fx-sum dd, .fx-dl dd, .fx-vol b', card).forEach(count);
  grow('.fx-day b', card, [{ transform: 'rotateY(90deg) scale(.7)' }, { transform: 'none' }], 60); grow('.fx-lifts li, .fx-meals li, .fx-recs li', card, [{ transform: 'translateX(38px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 50);
  grow('.fx-meter > div div', card, [{ transform: 'scaleX(0)' }, {}], 80, 1000); grow('.fx-vol u, .fx-vol i', card, [{ width: 0 }, {}], 22, 900); grow('.fx-phases i', card, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 60);
  grow('.fx-cal > div', card, [{ transform: 'translateY(-22px) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 45, 520); grow('.fx-body [data-group]:not([data-group="none"])', card, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], 26, 520);
  $$('.fx-chart svg', card).forEach(s => { const l = $('.line', s), a = $('.area', s); if (l) l.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1500, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' }); if (a) a.animate([{ opacity: 0 }, { opacity: .1 }], { duration: 900, delay: 900, fill: 'backwards' }); $$('.raw', s).forEach((r, i, all) => r.animate([{ opacity: 0 }, { opacity: .4 }], { duration: 300, delay: 1400 * i / all.length, fill: 'backwards' })); $$('.end, .val', s).forEach(r => r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, delay: 1300, fill: 'backwards' })); });
}
/* a card still sliding in holds still under the finger, so a tap always ends on the button it started on */
document.addEventListener('pointerdown', e => {
  const c = e.target.closest && e.target.closest('.fx-card'), L = c ? c.getAnimations().filter(a => a.playState === 'running') : []; if (!L.length) return; L.forEach(a => a.pause());
  const go = () => { removeEventListener('pointerup', go, true); removeEventListener('pointercancel', go, true); setTimeout(() => L.forEach(a => a.play()), 0); }; addEventListener('pointerup', go, true); addEventListener('pointercancel', go, true);
}, true);
const cards = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cards.unobserve(e.target); enter(e.target); } }), { threshold: .06 });
function scan() {
  $$('[data-demo]').forEach(h => { if (!$('canvas', h)) athlete(h); });
  $$('canvas.fm-tank').forEach(c => { if (c.fm) return; c.fm = 1; liquid(c, () => ({ level: .06 + .80 * +(c.dataset.level || 0), from: 0, color: '#0f4a5e', amp: 9 })); });
  $$('canvas.fm-pulse').forEach(c => { if (!c.fm) { c.fm = 1; pulse(c); } });
  $$('canvas.fm-water').forEach(c => { if (c.fm) return; c.fm = 1; liquid(c, () => ({ level: +c.dataset.level, from: c.dataset.from == null ? undefined : +c.dataset.from, color: '#1dacd6', amp: 1.6 })); });
}
function onView(v) {
  scan(); if (calm()) return;
  const h = $(`main > .fx-hero[data-view="${v}"] h1 span`) || $(`main > header[data-view="${v}"] h1`); if (h) { delete h.dataset.split; h.textContent = h.textContent; letters(h); }
  const ht = $(`main > .fx-hero[data-view="${v}"] .fx-herotext`); if (ht) { grow('.fx-sub, .fx-facts, .fx-row > *', ht, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 70); /* a short way only: a button that jumps out from under a finger loses the tap */ if (v === 'today' && hero) hero.wake(); }
  $$(`main > [data-view="${v}"] .fx-card, main > [data-view="${v}"] .fx-menu li, main > [data-view="${v}"] .sb, main > [data-view="${v}"] .macro-ring-card, main > [data-view="${v}"] .meal-card, main > [data-view="${v}"] .phase-card`).forEach(c => { cards.unobserve(c); cards.observe(c); });
}

/* a new best: claws rip the screen, the panther rises, the weight slams in and the screen takes the hit */
function best(o, p) {
  const col = kOf(p), n = document.createElement('div'), kg = v => String(Math.round(v * 100) / 100), up = o.up ? `${kg(o.up)} kg heavier than ever` : o.e > .05 ? `${(Math.round(o.e * 10) / 10)} kg up on your estimated max` : ''; n.className = 'fm-best'; n.dataset.kind = p.dataset.kind; n.setAttribute('aria-hidden', 'true');
  n.innerHTML = `<i class="bk"></i><i class="cat"></i><i class="ring"></i><i class="ring"></i><div><span class="t">New best</span><strong style="--n:${kg(o.w).length}">${kg(o.w)}<small>kg</small></strong><span class="r">${o.r} rep${o.r === 1 ? '' : 's'}${o.each ? ', each hand' : ''}</span>${up ? `<em>${up}</em>` : ''}${o.lvl ? `<b class="lv">${o.lvl}</b>` : ''}</div>`; document.body.append(n);
  const T = 2700, on = (s, f, x) => { const e = $(s, n); if (e) e.animate(f, { duration: T, fill: 'both', ...x }); }, HIT = 430;
  claws(col); on('.bk', [{ opacity: 0 }, { opacity: .97, offset: .10 }, { opacity: .97, offset: .82 }, { opacity: 0 }]);
  on('.cat', [{ opacity: 0, transform: 'scale(.86) translateY(5%)' }, { opacity: .5, transform: 'scale(1)', offset: .2 }, { opacity: .34, transform: 'scale(1.06)', offset: .8 }, { opacity: 0, transform: 'scale(1.5)' }]);
  on('strong', [{ transform: 'scale(5.5)', opacity: 0 }, { transform: 'scale(5.5)', opacity: 0, offset: .07, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: 'scale(.93)', opacity: 1, offset: HIT / T, easing: 'ease-out' }, { transform: 'scale(1.03)', offset: .20 }, { transform: 'none', offset: .24 }, { transform: 'scale(1.02)', opacity: 1, offset: .84 }, { transform: 'scale(1.35)', opacity: 0 }]);
  ['.t', '.r', 'em', '.lv'].forEach((s, i) => on(s, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'translateY(26px)', opacity: 0, offset: .19 + i * .035, easing: EASE }, { transform: 'none', opacity: 1, offset: .29 + i * .035, easing: 'linear' }, { transform: 'none', opacity: 1, offset: .84 }, { opacity: 0, transform: 'none' }]));
  $$('.ring', n).forEach((r, i) => r.animate([{ transform: 'scale(.15)', opacity: .95 }, { transform: 'scale(3.4)', opacity: 0 }], { duration: 950, delay: HIT + i * 130, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }));
  setTimeout(() => { p.animate([[0, 0], [-9, 7], [8, -6], [-6, 4], [4, -2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px,${y}px)` })), { duration: 340, easing: 'linear' }); burst(innerWidth * .5, innerHeight * .5, col, 110, 1.7); burst(innerWidth * .2, innerHeight * .56, col, 34, 1.2); burst(innerWidth * .8, innerHeight * .56, col, 34, 1.2); try { navigator.vibrate && navigator.vibrate([90, 40, 160]); } catch { /* unsupported */ } }, HIT);
  setTimeout(() => n.remove(), T);
}

/* ───────── workout moments ───────── */
let hero = null, done = null;
const kOf = el => css(el, '--k') || '#1dacd6';
window.forgeMotion = { quality: Q3, judge, BEAT, TINT, holdAt,
  inhale, beats, phaseAt,
  scan, claws, burst, knows: n => !!A3() && A3().knows(n), pulse,
  start(go) { go(); claws(kOf($('#fxPlayer'))); },
  player() {
    scan();
  },
  set(pr) {
    const p = $('#fxPlayer'), b = $('.px-sets li.done:last-of-type') || p, foot = $('#pxFoot'); if (!p || !foot) return; const f = foot.getBoundingClientRect(); burst(innerWidth / 2, f.top, kOf(p), pr ? 90 : 34, pr ? 1.5 : 1); if (calm()) return;
    const load = $('.px-load', p); if (load) load.animate([{ transform: 'translateY(-26px)' }, { transform: 'translateY(9px) scale(1.03,.95)', offset: .42 }, { transform: 'translateY(-5px)', offset: .68 }, { transform: 'none' }], { duration: 460, easing: 'ease-out' });
    $$('.px-sets .done:not(:has(~ .done)) button', p).forEach(e => e.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 420, easing: EASE }));
    if (pr) best(pr, p);
  },
  /* a milestone: the panther comes forward and roars once */
  milestone(h) {
    const cat = h && panther(h, $('.fx-cat', h), false); if (!h) return; claws(kOf(h)); if (calm()) return; if (cat) setTimeout(() => cat.roar(), 1100);
    grow('h1, p, button', $('.rt-mb', h), [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 90); setTimeout(() => burst(innerWidth * .5, innerHeight * .4, kOf(h), 70, 1.5), 1100);
  },
  done() {
    const h = $('.px-done'); if (!h) return; done = panther(h, $('.fx-cat', h), false); claws(kOf(h)); if (calm()) return;
    const t = $('.px-donebody h1'); $$('br', t).forEach(b => b.replaceWith(' ')); letters(t, 34); $$('.px-donebody dd', h).forEach(e => { if (!/:/.test(e.textContent)) count(e); }); grow('dl > div, h2, li, p, .fx-go', $('.px-donebody', h), [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 80);
    [0, 260, 560].forEach((d, i) => setTimeout(() => burst(innerWidth * [.25, .8, .5][i], innerHeight * .55, kOf(h), 46, 1.2), 350 + d));
  }
};
document.addEventListener('DOMContentLoaded', () => {
  const H = $('#hero'); if (H) hero = panther(H, $('#heroCat'), true);
  if (H) add({ el: H, draw() { const t = $('#fxHeroText'), k = clamp(scrollY / (H.offsetHeight || 1), 0, 1); if (t) { t.style.transform = calm() || !k ? '' : `translateY(${k * -34}px)`; t.style.opacity = 1 - clamp(k * 2 - 1, 0, 1); } } });
  addEventListener('forge:view', e => onView(e.detail)); addEventListener('forge:drawn', scan);
  /* the loader covers the first second: play the entrance once it lifts */
  const first = () => { if ($('#forgeLoader') && performance.now() < 4500) return setTimeout(first, 60); onView(document.body.dataset.view || 'today'); }; first();
  document.addEventListener('pointerdown', e => { const b = e.target.closest('.fx-go, .fx-tick, [data-meal], [data-water="1"]'); if (b && !b.closest('#fxPlayer, #fxSheet')) burst(e.clientX, e.clientY, kOf(b), 14, .6); }, { passive: true });
});
})();
