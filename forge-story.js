/* FORGE story: what he does around the reps. He walks up, takes the weight, does your reps, tires, puts it back, rests, and comes again.
   Every pose change goes through one blend that keeps bones their own length and planted feet planted, so any moment can be interrupted. */
(() => {
const A = window.forgeAthlete; if (!A || !A.kit) return;
const { skeleton, solve, moveFor, frameOf, add, sub, mul, dot, cross, unit, len, mix, mix3, clamp, reach, cols, inPlane, onBack, stand, IDLE, TH, SK } = A.kit;
const PAR = [-1, 0, 1, 1, 3, 4, 5, 0, 7, 8, 1, 10, 11, 12, 0, 14, 15], ez = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/* turn a set of axes part of the way to another set. Near half a turn either way round is as short, so the way is chosen once
   (side, or the way it went last frame, kept in memo[id]) and then held */
function turnTo(Ra, Rb, u, side, memo, id) {
  if (u <= 0) return Ra; if (u >= 1) return Rb;
  const m = [0, 1, 2].map(i => [0, 1, 2].map(j => Rb[0][i] * Ra[0][j] + Rb[1][i] * Ra[1][j] + Rb[2][i] * Ra[2][j])), c = clamp((m[0][0] + m[1][1] + m[2][2] - 1) / 2, -1, 1); let w = Math.acos(c); if (w < 1e-4) return Rb;
  let ax = [m[2][1] - m[1][2], m[0][2] - m[2][0], m[1][0] - m[0][1]];
  if (w > 3.05) { const q = [0, 1, 2].reduce((p, i) => m[i][i] > m[p][p] ? i : p, 0), col = unit([0, 1, 2].map(i => m[i][q] + m[q][i] + (i === q ? 2 : 0) - (i === q ? 2 * (1 + c) : 0))); ax = dot(col, ax) < 0 ? mul(col, -1) : col; }
  ax = unit(ax); const old = memo && memo[id], way = old || side || [0, 1, 0]; if (w > (old ? 1.5 : 2.1) && dot(ax, way) < 0) { ax = mul(ax, -1); w = 2 * Math.PI - w; } if (memo) memo[id] = ax;
  const s = Math.sin(w * u), k = Math.cos(w * u); return Ra.map(v => add(add(mul(v, k), mul(cross(ax, v), s)), mul(ax, dot(ax, v) * (1 - k))));
}
/* named points, read back from the bones */
function points(J, R) {
  const X = { pel: J[0], pf: R[0][0], waist: J[1], cf: R[1][0], cu: R[1][1], hf: R[2][0], hu: R[2][1], head: add(J[2], mul(R[2][1], .095)), sh: [], el: [], wr: [], gr: [], ax: [], kn: [], an: [], shin: [], toe: [] };
  [1, -1].forEach((s, i) => { const o = 3 + i * 7, H = R[o + 3]; X.sh[i] = J[o + 1]; X.el[i] = J[o + 2]; X.wr[i] = J[o + 3]; X.gr[i] = add(add(J[o + 3], mul(H[1], -.0525)), mul(H[2], .013 * s)); X.ax[i] = H[0]; X.kn[i] = J[o + 5]; X.an[i] = J[o + 6]; X.shin[i] = R[o + 5][1]; X.toe[i] = R[o + 6][0]; }); return X;
}
/* move and turn the whole man on the floor */
function place(sk, x, z, a) {
  const c = Math.cos(a || 0), s = Math.sin(a || 0), t = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], p = v => { const q = t(v); return [q[0] + x, q[1], q[2] + z]; };
  const J = sk.J.map(p), R = sk.R.map(r => r.map(t)); return { J, R, X: points(J, R) };
}
/* one foot leaves the floor at a time. A foot that only has a finger's width to go stays put and turns */
const FEET = [[.06, .52], [.46, .94]];
function blend(a, b, u, first, memo) {
  if (u <= 0) return a; if (u >= 1) return b; const e = ez(u), J = [], R = [];
  for (let i = 0; i < 17; i++) { const leg = i === 7 || i === 8 || i === 9 || i > 13; if (!leg) R[i] = turnTo(a.R[i], b.R[i], e, i > 3 && i < 7 || i > 10 ? a.R[1][2] : null, memo, i); }
  J[0] = mix3(a.J[0], b.J[0], e);
  const foot = [0, 1].map(i => { const n = 9 + i * 7, p = a.J[n], q = b.J[n], w = FEET[first ? 1 - i : i], d = Math.hypot(q[0] - p[0], q[2] - p[2]), v = ez((u - w[0]) / (w[1] - w[0])), at = mix3(p, q, v); at[1] += Math.sqrt(Math.max(0, Math.sin(v * Math.PI))) * (d < .015 ? 0 : Math.min(.055, .012 + d * .28)); R[n] = turnTo(a.R[n], b.R[n], v, a.R[0][2], memo, n); at.v = v; at.air = Math.max(p[1], q[1]) > .30 && Math.min(p[1], q[1]) >= .03; return at; });
  /* hips follow the feet: never higher than the legs can reach */
  [0, 1].forEach(i => { const o = [0, 0, (i ? -1 : 1) * .052], h = add(J[0], o), f = foot[i], g = Math.hypot(h[0] - f[0], h[2] - f[2]), m = (TH + SK) * .992, top = f[1] + Math.sqrt(Math.max(m * m - g * g, .01)); if (J[0][1] > top && a.J[0][1] > .4 && b.J[0][1] > .4) J[0] = [J[0][0], top, J[0][2]]; });
  for (let i = 1; i < 17; i++) {
    if (i > 7 && i < 10 || i > 14) continue; const p = PAR[i], c = k => { const d = sub(k.J[i], k.J[p]); return k.R[p].map(x => dot(d, x)); }, o = mix3(c(a), c(b), e); J[i] = R[p].reduce((q, x, n) => add(q, mul(x, o[n])), J[p]);
    if (i === 7 || i === 14) { const n = i === 7 ? 0 : 1; if (foot[n].air) { const v = foot[n].v; R[i] = turnTo(a.R[i], b.R[i], v, a.R[0][2], memo, i); R[i + 1] = turnTo(a.R[i + 1], b.R[i + 1], v, a.R[0][2], memo, i + 1); J[i + 1] = add(J[i], mul(R[i][1], -TH)); J[i + 2] = add(J[i + 1], mul(R[i + 1][1], -SK)); const lo = .055 * Math.min(1, 40 * Math.min(v, 1 - v)), floor = Math.min(a.J[i + 2][1], b.J[i + 2][1], .035) + lo; if (J[i + 2][1] >= floor) continue; foot[n] = [J[i + 2][0], floor, J[i + 2][2]]; }   /* a leg in the air swings from the hip */
      const F = turnTo(a.R[i], b.R[i], e, a.R[0][2], memo, i), r = reach(J[i], foot[n], TH, SK, F[0]), yt = unit(sub(J[i], r[0])), ys = unit(sub(r[0], r[1])), Ft = cols(yt, r[2]); R[i] = Ft; J[i + 1] = r[0]; R[i + 1] = cols(ys, inPlane(cross(Ft[2], ys), ys)); J[i + 2] = r[1]; }
  }
  return { J, R, X: points(J, R) };
}

/* ───────── poses that are not part of any lift ───────── */
const P = (a, more) => { const o = { ...stand, ...a }; return solve({ a: o, b: o, g: .13, q: 'neu', stag: 1, ...more }, 0); };
const idle = t => { const s = Math.sin(t * .9) * .006; return solve({ ...IDLE, a: { ...IDLE.a, h: [s * .4, .519 - Math.abs(s) * .3] } }, 0); };
const shakeOut = t => { const w = Math.sin(t * 23), v = Math.sin(t * 19 + 1); return P({ t: 3 + Math.sin(t * 2) * 2, u: .010 + w * .005, A: [6 + w * 7, 22 + v * 15], A2: [8 - v * 7, 20 - w * 15] }, { g: .17 }); };
const drink = P({ t: -3, n: -13, Hr: [.03, -.312], H2: [.088, .862] }, { g: .15, g2: .004, q2: [-.2, .1, 1], yaw: 0 });
const low2 = P({ h: [-.15, .27], t: 44, Hr: [.12, -.24], H2: [.12, .10] }, { g: .12, g2: .15, q2: [0, 0, 1] });
const cheer = { best: [P({ t: -5, n: -10, h: [0, .515], Hr: [.05, -.27], H2: [.13, 1.07] }, { g: .16, g2: .13, q: 'in', q2: [1, 0, 0] }), P({ t: 2, n: 0, h: [0, .505], Hr: [.05, -.25], H2: [.12, .93] }, { g: .16, g2: .13, q: 'in', q2: [1, 0, 0] })], lift: [P({ t: 4, Hr: [.21, -.09], n: 4 }, { g: .022, q: 'in' }), P({ t: 3, Hr: [.20, -.09], n: 2 }, { g: .085, q: 'in' })], done: [P({ t: -3, n: -6, A: [96, 212] }, { g: .30, q: 'sup' }), P({ t: -2, n: -4, A: [92, 204] }, { g: .30, q: 'sup' })] };
/* bend or reach to take something at height y, straight in front */
const take = (y, g, q) => { const s = clamp((.56 - y) / .49, 0, 1), x = mix(.24, .10, s); return { x, sk: P({ h: [-.17 * s, .52 - .215 * s], t: 3 + 58 * s, H: [x, y] }, { g, q, stag: 0, s: .075, sq: s > .6 ? 1 : 0, p: s > .5 ? undefined : [-.4, -.8, .5] }) }; };

/* ───────── how each lift is set up: a short list of poses, and from which one the weight is in his hands ───────── */
const scripts = new Map(), HALF = { bar: .1286, ez: .093 };
function script(name) {
  let s = scripts.get(name); if (s) return s; const mv = moveFor(name), ex = (window.forgeEx || {})[name.toLowerCase()] || {}, UI = window.forgeUI, top = UI && UI.topFirst ? UI.topFirst(name) : true, k0 = top ? 0 : 1, start = skeleton(mv, k0, 0), f = frameOf(mv, ex), it = mv.item === 'auto' ? ex.bar ? 'bar' : 'db' : mv.item, q = Array.isArray(mv.q) ? 'pro' : mv.q || 'neu', lying = mv.a.t < -50 || !!mv.bench, sits = mv.rest || mv.seat || mv.seat === 0, K = [], key = (sk, d, held, home) => K.push({ sk, d, held: !!held, home });
  const at = (x, z, a) => place(idle(0), x, z || 0, a || 0), foot = start.X.an[0][0];
  /* where he waits: in front of a seat or a bench, just behind a rack, or simply on his spot */
  let spot = [0, 0, 0]; if (f.rack && !mv.bench) spot = [f.rack.dx - .10, 0, 0]; else if (mv.sled) spot = [.06, .34, 0]; else if (mv.bench && mv.a.t > 50) spot = [-.52, 0, 0]; else if (lying || mv.decline) spot = [mv.a.G ? start.X.pel[0] + .30 : foot + .06, 0, 0]; else if (mv.pad && !mv.deck) spot = [-.40, 0, 0]; else if (mv.deck === -1) spot = [-.30, .34, 0]; else if (sits && !mv.foot) spot = [foot + .05, 0, 0]; else if (mv.foot) spot = [.02, .36, 0]; else if (mv.box && it === 'dbOne') spot = [-.12, 0, 0]; else if (it === 'barHip') spot = [.30, 0, 0]; else if (mv.box) spot = [.17, 0, 0]; else if (mv.rail || mv.high) spot = [0, 0, 0]; else if (mv.pad2) spot = [-.26, 0, 0];
  const I = at(...spot), sit = lying && !(mv.a.t > 50), up = (mv.a.G || mv.sled) && lying, fx = up ? start.X.pel[0] + (mv.mat ? .30 : .24) : foot, fy = up ? .035 : start.X.an[0][1], sitting = h => P({ h: [start.X.pel[0], Math.max(mv.mat ? .075 : .12, start.X.pel[1])], t: mv.mat ? 22 : 6, F: [fx, fy], ...h }, { g: .13, s: mv.s || .07, stag: 0 });
  if (f.rack && it === 'barBack' || f.rack && !mv.bench) {                    /* standing lifts with a barbell: take it off the rack, two steps back */
    const g = place(start, f.rack.dx, 0, 0), h = { ...g, X: g.X }; key(I, 0); key(g, .85, true, h.X); key(place(P({ ...(it === 'barBack' ? { t: 4, Hr: mv.a.Hr } : { t: 2, Hr: [.06, -.30] }) }, { g: mv.g, q: mv.q, p: mv.p, s: mv.s, item: mv.item, sq: mv.sq }), f.rack.dx * .5, 0, 0), .55, true); key(start, .6, true);
  } else if (f.rack) {                                                          /* bench press: sit, lie back, unrack */
    const rk = { ...mv, a: { ...mv.a, H: f.rack.at }, b: { ...mv.a, H: f.rack.at } }, g = skeleton(rk, 0, 0); key(I, 0); key(sitting({ Hr: [.10, -.22] }), .8, false); key(g, .85, true, g.X); key(start, .5, true);
  } else if (it === 'barHip') { const b = mv.b, g = skeleton({ ...mv, a: { ...b, h: [b.h[0] + .01, .105], H: [.02, .19] }, b: { ...b, h: [b.h[0] + .01, .105], H: [.02, .19] } }, 0, 0); key(I, 0); key(g, 1.1, true, g.X); key(start, .5, true); }
  else if (/^(db|dbOne|dbFar|ez|goblet)$/.test(it || '') || mv.low && /dumbbell|\bDB\b/i.test(name)) {   /* from the floor */
    const g = take(it === 'ez' ? .10 : it === 'goblet' || mv.low ? .115 : .062, it === 'goblet' ? .028 : it === 'ez' ? mv.g : .155, it === 'ez' ? q : it === 'goblet' ? 'in' : 'neu'), G = place(g.sk, spot[0], spot[1], 0); key(I, 0); key(G, .75, true, G.X); if (sit || sits) key(sitting({ H: [start.X.pel[0] + .17, start.X.pel[1] + .10] }), .85, true); else key(place(P({ Hr: [.03, -.31], t: 2 }, { g: .15, q }), spot[0], spot[1], 0), .6, true); key(start, .6, true);
  } else if (mv.cable || mv.side || mv.low3 || mv.low && !mv.pair) {            /* walk to the pulley, take the handle, come back */
    const p = mv.cable ? [mv.cable[0], mv.cable[1], 0] : mv.side ? [.1, mv.side, -.62] : mv.low3 ? [mv.low3, .07, -.46] : [-.44, .08, 0], dir = unit([mv.side || mv.low3 ? 0 : p[0], 0, mv.side || mv.low3 ? -1 : 0]), h = add(p, mul(dir, -.055)); h[1] = Math.max(.07, Math.min(1.08, p[1] - .05)); const g = take(h[1], mv.one ? .05 : Math.min(mv.g || .05, .10), q === 'neu' ? 'neu' : 'pro'), a = Math.atan2(dir[2], dir[0]), G = place(g.sk, h[0] - dir[0] * g.x, h[2] - dir[2] * g.x, a);
    if (mv.foot || mv.a.G) { key(I, 0); key(start, 1.2, true, { ...G.X, gr: [h, h].map((v, i) => add(v, [0, 0, (i ? -1 : 1) * (mv.g || .03)])) }); K[1].drift = 1; } else { key(I, 0); key(G, .9, true, G.X); key(start, .95, true); }
  } else if (mv.pair) { const s2 = [1, -1].map(s => { const z = mv.pair[2] * s * (mv.cr ? -1 : 1); return [mv.pair[0], mv.pair[1] - .04, z * .93]; }), W = P({ t: 2, W: [.05, .0, .285] }, { g: .3, q: 'neu' }); key(I, 0); key(W, .9, true, { ...W.X, gr: s2 }); K[1].drift = 1; key(start, .6, true); }
  else if (mv.high) { key(I, 0); key(P({ h: [0, .535], H: [.05, 1.08] }, { g: mv.g, q: mv.q, p: mv.p, stag: 0 }), .8); key(start, .5, true, start.X); }
  else { key(I, 0); if (sit) { key(sitting({ Hr: [.08, -.24] }), .85); if (up) { const { G, G2, A2, f: _f, ...lie } = mv.a; if (!mv.sled) key(solve({ ...mv, alt2: 0, a: { ...lie, F: [fx, fy] }, b: { ...lie, F: [fx, fy] } }, 0, 0), .8); } } const wait = mv.deck === 1 ? { ...start.X, gr: skeleton(mv, 1).X.gr } : start.X; key(start, sit ? .8 : 1.05, true, wait); if (mv.deck === 1) K[K.length - 1].drift = 1; }
  let home = (K.find(k => k.home) || { home: start.X }).home; const T = K.reduce((n, k) => n + k.d, 0), grab = K.findIndex(k => k.held); const box = v => { const lo = [9, 0, 9], hi = [-9, 0, -9]; v.forEach(p => p.forEach((n, i) => { lo[i] = Math.min(lo[i], n - .07); hi[i] = Math.max(hi[i], n + .07); })); lo[1] = 0; return { lo, hi }; };
  s = { mv, K, T, home, spot, wide: box(K.flatMap(k => [k.sk.X.head, k.sk.X.pel, ...k.sk.X.gr, ...k.sk.X.an])), stroll: box([[spot[0] - .08, 1, spot[1] - .12], [spot[0] + .14, 0, spot[1] + .44]]), top, grab, start, plate: /^plate/.test(it || '') }; scripts.set(name, s); return s;
}
/* where he is, t seconds into the set-up. Backwards is putting it away */
function along(s, t) {
  let i = 1; while (i < s.K.length - 1 && t > s.K[i].d) { t -= s.K[i].d; i++; } const a = s.K[i - 1], b = s.K[i], u = clamp(t / b.d, 0, 1), sk = blend(a.sk, b.sk, u), held = a.held && b.held || u >= 1 && b.held;
  let gx = held ? sk.X : s.home; if (!held && b.drift) { const v = ez((u - .25) / .75); gx = { ...s.home, gr: s.home.gr.map((g, n) => mix3(g, sk.X.gr[n], v)) }; } if (s.plate) gx = { ...sk.X, plate: ez((u - (i === s.K.length - 1 ? 0 : 1)) / 1), hold: 1 };
  return { sk, gx, held: held ? 1 : i === s.grab ? ez((u - .8) / .2) : 0 };
}

/* ───────── between sets: breathe, shake out the arms, pace, drink ───────── */
const REST = [['stand', 4], ['shake', 3.6], ['walk', 7], ['stand', 3], ['bend', 1], ['up', .9], ['drink', 2.6], ['down', 1.5], ['rise', .9]], RT = REST.reduce((n, r) => n + r[1], 0);
function resting(s, t) {
  t %= RT; let i = 0; while (t > REST[i][1]) { t -= REST[i][1]; i++; } const [n, d] = REST[i], u = t / d, [x, z, a] = s.spot, at = (sk, dx, dz, r) => place(sk, x + (dx || 0), z + (dz || 0), a + (r || 0)), I = at(idle(t)), home = [x + .12, .06, z - .15], end = v => Math.min(1, v), edge = Math.min(ez(t / .5), ez((d - t) / .5));
  const out = (sk, bottle, held) => ({ sk, bottle: bottle && { at: held ? sk.X.gr[1] : home, up: held ? sk.X.ax[1] : [0, 1, 0] } });
  if (n === 'stand') return out(I, 1); if (n === 'shake') return out(blend(I, at(shakeOut(t)), edge), 1);
  if (n === 'walk') {                                                         /* turn, two steps out, turn, two steps back */
    const w = [[0, 0, 0], [0, .02, Math.PI / 2], [0, .20, Math.PI / 2], [0, .38, Math.PI / 2], [0, .36, -Math.PI / 2], [0, .18, -Math.PI / 2], [0, .02, -Math.PI / 2], [0, 0, 0]], q = Math.min(6.9999, u * 7), j = Math.floor(q), v = q - j, sw = P({ A: [16, 24], A2: [-12, 2], t: 3 }, { g: .15 }), sv = P({ A: [-12, 2], A2: [16, 24], t: 3 }, { g: .15 }), man = m => j > 0 && m > 0 && m < 7 && m !== 4 && m !== 1 ? m % 2 ? sw : sv : idle(0), p = m => at(man(m), w[m][0], w[m][1], w[m][2]); return out(blend(p(j), p(j + 1), v, j % 2), 1);
  }
  const L = at(low2), D = at(drink), C = at(P({ Hr: [.03, -.312], H2: [.16, .66] }, { g: .15, g2: .12, q2: [0, 0, 1] }));
  if (n === 'bend') return out(blend(I, L, u), 1); if (n === 'up') return out(blend(L, C, u), 1, 1); if (n === 'drink') return out(blend(C, D, edge), 1, 1); if (n === 'down') return out(blend(C, L, u), 1, 1); return out(blend(L, I, u), 1);
}
function cheering(s, kind, u) { const [p, q] = cheer[kind] || cheer.lift, [x, z, a] = s.spot, n = kind === 'lift' ? 3 : 2, I = place(idle(0), x, z, a), w = Math.min(ez(u / .22), ez((1 - u) / .25)), b = .5 - .5 * Math.cos(u * n * Math.PI * 2); return { sk: blend(I, blend(place(p, x, z, a), place(q, x, z, a), b), w) }; }

/* ───────── the set itself: heavier starts slower, and the last reps cost more ───────── */
const heavy = (name, load) => { const w = load && load.w || 0, m = moveFor(name), e = (window.forgeEx || {})[name.toLowerCase()] || {}; return clamp(w / (m.sled ? 260 : m.item === 'barBack' || m.item === 'barHip' ? 150 : e.bar ? 110 : /^db|auto/.test(m.item || '') ? 38 : 85), 0, 1); };
/* the drive as effort: a heavy weight leaves slowly and then speeds up */
const drive = (x, h) => { const e = -(Math.cos(Math.PI * x) - 1) / 2; return mix(e, Math.pow(x, 1 + .9 * h) * (1 + h * .35 * (1 - x)), clamp(h, 0, 1) * .8); };
/* how hard rep i of n is, 0 to 1: only the last three show it */
const tired = (i, n, h) => n < 3 ? 0 : clamp((i - (n - 4)) / 3, 0, 1) * (.55 + .45 * h);
/* one rep with its own timing: only the drive and the ease stretch, never the holds */
const repBeats = (B, f) => [B[0] * (1 - .10 * f), B[1], B[2] * (1 + .95 * f), B[3] * (1 + .25 * f)];

/* ───────── one athlete on one stage ───────── */
function create(name, was) {
  const S = { name, s: script(name), mode: 'reps', /* opens mid-lift: he only walks up to it after a rest */ t: 0, rep: 0, clk: 0, age: 0, snap: null, su: 1, last: null, cam: null, bottle: null, react: null };
  if (was && was.last) { S.cam = was.cam; S.snap = was.last; S.su = 0; S.memo = {}; S.react = was.react; if (was.name === name) { S.mode = was.mode; S.t = was.t; S.rep = was.rep; S.clk = was.clk; S.age = was.age; } else S.mode = 'rest'; }
  return S;
}
const go = (S, mode, t) => { S.mode = mode; S.t = t || 0; if (S.last) { S.snap = S.last; S.su = 0; S.memo = {}; } };
/* move on by dt. o: rest { left }, hold (phase or null), pace (clock) or null, B beats, reps, load */
function step(S, dt, o) {
  const s = S.s, B = o.B, h = heavy(S.name, o.load), off = s.top ? 0 : B[0] + B[1], n = Math.max(1, o.reps || 8), hurry = o.hold != null || !!o.pace, rest = o.rest && o.rest.left > 8; S.age += dt; if (S.su < 1) S.su = Math.min(1, S.su + dt / (hurry ? .22 : .65));
  if (rest) { if (S.mode === 'reps' || S.mode === 'setup') { const t = S.mode === 'setup' ? s.T - S.t : 0; go(S, 'finish', t); } } else if (S.mode === 'rest' && (o.rest || hurry || S.was || S.t > 5)) go(S, 'setup'); else if (S.mode === 'finish' && hurry) go(S, 'setup', s.T - S.t); else if (S.mode === 'cheer' && hurry) go(S, 'setup');
  if (S.mode === 'rest' && S.react && rest) { S.kind = S.react; S.react = null; go(S, 'cheer'); }
  S.was = rest;
  S.t += dt * (hurry && S.mode === 'setup' ? 5 : 1); let r, ph = { k: s.top ? 0 : 1, n: -1, left: 0 }, tire = 0, air = null, last = 0;
  if (S.mode === 'setup' && S.t >= s.T) { S.mode = 'reps'; S.t = 0; S.rep = 0; S.clk = 0; }
  if (S.mode === 'finish' && S.t >= s.T) { const c = S.react; S.react = null; if (c) { S.kind = c; go(S, 'cheer'); } else S.mode = 'rest', S.t = 0; }
  if (S.mode === 'cheer' && S.t >= 1.9) { S.mode = 'rest'; S.t = 0; }
  if (S.mode === 'setup') r = along(s, S.t); else if (S.mode === 'finish') r = along(s, s.T - S.t);
  else if (S.mode === 'rest') { r = resting(s, S.t); r.gx = s.home; r.held = 0; } else if (S.mode === 'cheer') { r = cheering(s, S.kind, S.t / 1.9); r.gx = s.home; r.held = 0; }
  else {
    let c; if (o.pace) { const T = B[0] + B[1] + B[2] + B[3]; c = o.pace() % T; S.rep = Math.floor(o.pace() / T); tire = tired(S.rep, n, h) * .6; }
    else { if (o.hold == null) S.clk += dt; tire = tired(S.rep, n, h); let b = repBeats(B, tire), T = b[0] + b[1] + b[2] + b[3]; if (S.clk >= T) { S.clk -= T; S.rep++; if (S.rep >= n && !o.loop) { S.rep = 0; S.clk = 0; go(S, 'finish'); return step(S, 0, o); } tire = tired(S.rep, n, h); b = repBeats(B, tire); T = b[0] + b[1] + b[2] + b[3]; } c = (S.clk + (s.top ? 0 : b[0] + b[1])) % T; o = { ...o, B: b }; }
    const b = o.B, e = x => -(Math.cos(Math.PI * x) - 1) / 2; let x = c;
    if (x < b[0]) { ph = { k: e(x / b[0]), n: 0, left: b[0] - x }; air = -Math.cos(x / b[0] * Math.PI); } else if ((x -= b[0]) < b[1]) { ph = { k: 1, n: 1, left: b[1] - x }; air = 1; } else if ((x -= b[1]) < b[2]) { ph = { k: 1 - drive(x / b[2], h), n: 2, left: b[2] - x }; air = Math.cos(x / b[2] * Math.PI); } else { x -= b[2]; ph = { k: 0, n: 3, left: b[3] - x }; air = -1; }
    ph.k = clamp(ph.k, 0, 1); last = S.rep >= n - 1 ? 1 : 0;
  }
  return { ...(r || {}), mode: S.mode, ph, tire, air, h, last, rep: S.rep };
}
/* the finished pose for this frame, after any interrupted move has been blended away */
function settle(S, sk) { const out = S.su < 1 && S.snap ? blend(S.snap, sk, S.su, false, S.memo) : sk; S.last = out; return out; }
window.forgeStory = { create, step, settle, script, blend, points, place, along, resting, cheering, heavy, drive, tired, repBeats, REST_LOOP: RT };
})();
