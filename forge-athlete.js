/* FORGE athlete: a skinned 3D body (athlete.bin + athlete-*.webp) posed by inverse kinematics.
   Body, skin, hair, eyes and shoes are built from MakeHuman assets, released as CC0 (public domain).
   Units are body heights. x is forward, y is up, z is out to the athlete's left. */
(function () {
'use strict';
const RAD = Math.PI / 180, S = Math.sin, C = Math.cos;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / (len(a) || 1e-6)), mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ───────── every lift ─────────
   Side view numbers: a = end of the lift, b = the stretch. h pelvis, t trunk lean, c spine curl, n head tilt,
   H wrist, Hr wrist from shoulder, Hh wrist from head, A arm angles, F ankle, Fr ankle from pelvis, G leg angles, f foot angle.
   Width: g hand, s foot, W wrist from shoulder in 3D [forward, up, out]. p elbow direction, q palm. */
const stand = { h: [0, .52], t: 0, F: [0, .035] };
const MOVES = [
  [/^idle$/, { a: { ...stand, Hr: [.03, -.312], n: 0 }, b: { h: [0, .518], n: 2 }, g: .15, q: 'neu', stag: 1, yaw: 24 }],
  [/neck ext/i, { a: { h: [-.12, .30], t: 90, n: -24, Hh: [-.075, .0], G: [-90, -94] }, b: { n: 24 }, g: .03, p: [0, .2, 1], q: 'down', bench: [-.34, .14], item: 'plateBack', yaw: 62 }],
  [/neck curl/i, { a: { h: [.12, .30], t: -90, n: 30, Hh: [.085, .02], F: [.34, .035] }, b: { n: -20 }, g: .03, p: [.2, .1, 1], q: 'down', bench: [-.14, .17], item: 'plateFront', yaw: 62 }],
  [/floor press/i, { a: { h: [.12, .07], t: -90, H: [-.17, .375], F: [.36, .035] }, b: { H: [-.10, .19] }, g: .12, p: [1, -.3, .9], q: [1, 0, 0], item: 'db', yaw: 58 }],
  [/incline.*press/i, { a: { h: [.08, .30], t: -58, H: [-.12, .77], F: [.32, .035] }, b: { H: [-.05, .55] }, g: .12, gb: .17, p: [.8, -.6, .9], q: [1, 0, 0], rest: 1, item: 'db', yaw: 40, pitch: .30 }],
  [/bench press/i, { a: { h: [.12, .30], t: -90, H: [-.16, .605], F: [.34, .035] }, b: { H: [-.10, .375] }, g: .16, p: [.7, -.3, 1], q: [1, 0, 0], bench: [-.36, .17], item: 'bar', yaw: 52, pitch: .40 }],
  [/shoulder press/i, { a: { h: [-.03, .29], t: -7, H: [-.02, .885], F: [.23, .035] }, b: { H: [.06, .62] }, g: .14, p: [.5, -.6, 1], q: [1, 0, 0], rest: 1, item: 'handles', yaw: 34 }],
  [/overhead press/i, { a: { ...stand, H: [.01, 1.12] }, b: { H: [.08, .86] }, g: .13, gb: .16, p: [.5, -.6, 1], q: [1, 0, 0], item: 'db', yaw: 36 }],
  [/goblet/i, { a: { ...stand, t: 3, Hr: [.12, -.08] }, b: { h: [-.13, .24], t: 24 }, g: .028, s: .10, sq: 1, p: [-.2, -1, .3], q: 'in', item: 'goblet', yaw: 42 }],
  [/back squat/i, { a: { ...stand, t: 4, Hr: [-.045, -.015] }, b: { h: [-.15, .245], t: 36 }, g: .165, s: .09, sq: 1, p: [-.5, -1, .2], q: [1, 0, 0], item: 'barBack', yaw: 48 }],
  [/leg press/i, { a: { h: [-.14, .20], t: -52, H: [-.10, .10], F: [.19, .52], f: 48 }, b: { F: [.05, .40] }, g: .14, s: .055, q: 'neu', sled: 1, yaw: 128, pitch: .52 }],
  [/bulgarian/i, { a: { h: [.03, .47], t: 6, Hr: [0, -.315], F: [.17, .035], F2: [-.33, .265] }, b: { h: [-.02, .27], t: 14 }, g: .13, q: 'neu', box: [-.44, .22, .18], item: 'db', yaw: 55 }],
  [/lunge/i, { a: { h: [.05, .515], t: 3, Hr: [0, -.315], F: [.05, .035], F2: [.05, .035] }, b: { h: [-.09, .27], t: 8, F2: [-.39, .085] }, g: .13, q: 'neu', item: 'db', alt2: 1, over: .04, yaw: 55 }],
  [/single-leg r|single-leg romanian/i, { a: { ...stand, Hr: [.03, -.315], F2: [-.06, .06] }, b: { h: [-.08, .48], t: 78, Hr: [-.01, -.315], F2: [-.53, .55] }, g: .06, q: 'pro', item: 'dbFar', yaw: 150 }],
  [/romanian/i, { a: { ...stand, t: 2, Hr: [.06, -.305] }, b: { h: [-.15, .475], t: 74, Hr: [-.05, -.31] }, g: .125, q: 'pro', item: 'bar', yaw: 126 }],
  [/chest-supported/i, { a: { h: [-.16, .38], t: 52, H: [.0, .45], F: [-.30, .035] }, b: { H: [.09, .255] }, g: .15, p: [-.6, .6, .9], q: 'neu', pad: 1, item: 'db', yaw: 125 }],
  [/one-arm row/i, { a: { h: [-.16, .47], t: 78, H: [.03, .47], F: [-.14, .035], H2: [.20, .285] }, b: { H: [.14, .235] }, g: .115, q: 'neu', box: [.08, .25, .34, -.10], item: 'dbOne', yaw: 132, pitch: .30 }],
  [/seated cable row/i, { a: { h: [-.10, .19], t: -4, H: [.09, .32], F: [.31, .20], f: 60 }, b: { t: 16, H: [.27, .34] }, g: .025, p: [-1, -.4, .3], q: 'neu', seat: .038, cable: [.70, .32], item: 'grip', foot: 1, yaw: 112 }],
  [/straight-arm/i, { a: { h: [-.06, .51], t: 18, F: [-.02, .035], A: [8, 14] }, b: { A: [112, 118] }, g: .12, q: 'pro', cable: [.52, 1.14], item: 'cableBar', yaw: 118 }],
  [/chin-up/i, { a: { h: [-.03, .655], t: 6, H: [.05, 1.08], Fr: [-.14, -.42] }, b: { h: [0, .475], t: 1, Fr: [-.13, -.44] }, g: .10, q: [-1, 0, 0], p: [1, -.4, .3], high: 1, yaw: 140 }],
  [/\bdips?\b/i, { a: { h: [0, .57], t: 4, H: [.03, .575], Fr: [-.16, -.38] }, b: { h: [-.05, .42], t: 14 }, g: .155, p: [-1, 0, .25], q: 'neu', rail: 1, yaw: 118 }],
  [/incline dumbbell curl/i, { a: { h: [.06, .30], t: -38, A: [-2, 128], F: [.31, .035] }, b: { A: [-6, 0] }, g: .14, q: 'sup', rest: 1, item: 'db', yaw: 52 }],
  [/wrist/i, { a: { h: [-.10, .32], t: 30, Hw: [.165, .365], F: [.145, .035] }, b: {}, g: .06, q: 'sup', wrist: [32, -38], seat: 1, item: 'ez', yaw: 48 }],
  [/hammer.*altern/i, { a: { ...stand, A: [8, 138] }, b: { A: [0, 9] }, g: .13, q: 'neu', item: 'db', alt: 1, yaw: 36 }],
  [/hammer/i, { a: { ...stand, A: [8, 138] }, b: { A: [0, 9] }, g: .13, q: 'neu', item: 'db', yaw: 36 }],
  [/reverse ez/i, { a: { ...stand, A: [6, 132] }, b: { A: [0, 9] }, g: .11, q: 'pro', item: 'ez', yaw: 40 }],
  [/curl \(wide/i, { a: { ...stand, A: [8, 138] }, b: { A: [0, 9] }, g: .15, q: 'sup', item: 'ez', yaw: 36 }],
  [/pushdown/i, { a: { ...stand, t: 12, A: [14, 22] }, b: { A: [6, 104] }, g: .085, q: 'pro', cable: [.50, 1.15], item: 'vBar', yaw: 104 }],
  [/overhead.*tricep/i, { a: { ...stand, t: 8, A: [172, 178] }, b: { A: [168, 290] }, g: .032, q: 'neu', stag: 1, low: 1, yaw: 44 }],
  [/face pull/i, { a: { ...stand, t: -4, W: [.035, .125, .055] }, b: { t: 0, W: [.29, .05, -.085] }, p: [-.3, .1, 1], q: [0, 0, -1], stag: 1, cable: [.68, 1.0], item: 'rope', yaw: 128, pitch: .2 }],
  [/pallof/i, { a: { ...stand, t: 2, Hr: [.29, -.08] }, b: { Hr: [.10, -.10] }, g: .012, s: .10, p: [-.4, -.7, .8], q: 'neu', side: .74, yaw: 52 }],
  [/leg extension/i, { a: { h: [-.10, .40], t: -10, G: [90, 84], A: [-8, 6] }, b: { G: [86, -2] }, g: .14, q: 'neu', rest: 1, roll: 1, yaw: 42, pitch: .26 }],
  [/seated leg curl/i, { a: { h: [-.10, .42], t: -10, G: [88, -30], A: [-8, 6] }, b: { G: [90, 78] }, g: .14, q: 'neu', rest: 1, roll: -1, yaw: 72, pitch: .02 }],
  [/lying leg curl/i, { a: { h: [0, .37], t: 90, n: -14, G: [-90, -196], A: [42, 100] }, b: { G: [-90, -96] }, g: .10, q: 'pro', bench: [-.17, .40], low2: 1, roll: -1, yaw: 118, pitch: .32 }],
  [/hip thrust/i, { a: { h: [.06, .355], t: -88, n: 26, F: [.29, .035], H: [.05, .43] }, b: { h: [-.02, .175], t: -46, n: 10, H: [-.02, .26] }, g: .15, s: .085, p: [.2, -.4, 1], q: 'pro', box: [-.40, .285, .15], item: 'barHip', yaw: 26, pitch: .10 }],
  [/seated calf/i, { a: { h: [-.13, .33], t: 2, F: [.10, .13], f: -36, A: [34, 74] }, b: { F: [.10, .07], f: 10 }, g: .06, q: 'pro', seat: 1, step: 1, kneepad: 1, yaw: 58 }],
  [/standing calf/i, { a: { h: [0, .60], t: 0, F: [0, .12], f: -40, Hr: [.11, .02] }, b: { h: [0, .535], F: [0, .055], f: 14 }, g: .13, p: [-.2, -1, .4], q: 'neu', step: 1, yoke: 1, yaw: 138 }],
  [/hyperext/i, { a: { h: [0, .47], t: 46, G: [-46, -46], W: [.075, -.075, -.075] }, b: { t: 138 }, p: [0, -.4, 1], q: 'body', pad2: 1, yaw: 118 }],
  [/leg raise/i, { a: { h: [.02, .33], t: -90, c: 18, G: [174, 178], A: [62, 86] }, b: { h: [.02, .30], c: 0, G: [94, 92] }, g: .10, q: 'neu', bench: [-.36, .10], yaw: 60 }],
  [/reverse crunch/i, { a: { h: [.13, .335], t: -66, c: 46, n: -10, G: [206, 132], H: [-.341, .455] }, b: { h: [.13, .27], c: 0, G: [122, 58] }, g: .055, p: [.3, 1, .8], q: [1, .4, 0], decline: 1, yaw: 62 }],
  [/cable crunch/i, { a: { h: [-.05, .278], t: 104, c: 72, n: 24, G: [6, -90], Hh: [.02, .07] }, b: { t: 22, c: 6, n: 8 }, g: .055, p: [.6, -1, .5], q: 'neu', cable: [.60, 1.14], item: 'rope', yaw: 40 }],
  [/dead bug/i, { a: { h: [0, .065], t: -90, G: [178, 92], G2: [178, 92], A: [180, 180], A2: [180, 180] }, b: { G: [98, 94], A2: [262, 264] }, q: 'neu', mat: 1, alt2: 1, yaw: 58 }],
  [/farmer/i, { a: { ...stand, t: 3, G: [24, 14], G2: [-16, -36], Hr: [.02, -.315] }, b: { G: [-16, -36], G2: [24, 14] }, g: .135, q: 'neu', walk: 1, item: 'db', yaw: 40 }],
  [/high-to-low/i, { a: { ...stand, t: 12, W: [.20, -.20, -.092] }, b: { t: 8, W: [.06, .10, .275] }, p: [-.8, .2, .8], q: [.35, 0, -1], stag: 1, arc: 1, pair: [-.10, 1.14, .62], item: 'dgrip', yaw: 26 }],
  [/reverse pec/i, { a: { h: [-.05, .30], t: 3, W: [-.06, .015, .285], F: [.17, .035] }, b: { W: [.285, .01, -.055] }, s: .15, arc: 1, p: [-.5, -.3, 1], q: [.8, 0, -1], seat: 1, pad: 1, deck: -1, yaw: 142 }],
  [/pec deck/i, { a: { h: [-.03, .29], t: -4, W: [.285, -.03, -.060], F: [.23, .035] }, b: { W: [-.03, -.03, .285] }, s: .09, p: [-.5, -.35, 1], q: [.8, 0, -1], rest: 1, arc: 1, deck: 1, yaw: 30 }],
  [/reverse fly/i, { a: { ...stand, W: [.05, 0, .285] }, b: { W: [.24, .01, -.165] }, p: [-.6, -.3, .8], q: [0, 0, -1], cr: 1, arc: 1, pair: [.42, .83, .56], item: 'dgrip', yaw: 146 }],
  [/fly/i, { a: { ...stand, t: 8, W: [.275, -.02, -.092] }, b: { t: 5, W: [.08, -.01, .288] }, p: [-.8, -.2, .8], q: [.35, 0, -1], stag: 1, arc: 1, pair: [-.10, .80, .62], item: 'dgrip', yaw: 26 }],
  [/lateral raise \(cross/i, { a: { ...stand, t: 4, W: [.075, .0, .295] }, b: { W: [.125, -.275, -.10] }, p: [-.6, .3, .2], q: [0, -1, 0], one: 1, arc: 1, low3: .20, item: 'dgrip', yaw: 24 }],
  [/cable lateral|cable.*lateral|arm cable/i, { a: { ...stand, t: 4, W: [.055, .0, .295] }, b: { W: [-.125, -.275, -.02] }, p: [-.6, .3, .2], q: [0, -1, 0], one: 1, arc: 1, low3: -.20, item: 'dgrip', yaw: 18 }],
  [/lateral raise/i, { a: { ...stand, t: 4, W: [.055, .0, .295] }, b: { W: [.03, -.31, .035] }, p: [-.6, .3, .2], q: [0, -1, 0], arc: 1, item: 'db', yaw: 18 }],
  [/shrug/i, { a: { ...stand, t: 3, Hr: [.03, -.31], u: .045 }, b: { u: -.008 }, g: .14, q: 'pro', item: 'auto', yaw: 146 }],
  [/adduct/i, { a: { h: [-.10, .40], t: -8, F: [.14, .155], Hr: [.03, -.30], s: .035 }, b: { s: .19 }, g: .14, q: 'neu', rest: 1, knees: 1, yaw: 22 }],
  [/abduct/i, { a: { h: [-.10, .40], t: 10, F: [.14, .155], Hr: [.06, -.29], s: .19 }, b: { s: .035 }, g: .14, q: 'neu', rest: 1, knees: -1, yaw: 22 }]
];
MOVES.forEach(m => { m[1].b = { ...m[1].a, ...m[1].b }; });
const moveFor = n => (MOVES.find(m => m[0].test(n)) || MOVES.find(m => m[0].test('hammer')))[1];
/* straight-arm lifts swing on an arc. A straight line between the two ends would pull the hand in and fold the elbow. */
const arcMix = (a, b, k) => { const la = len(a), lb = len(b), u = mul(a, 1 / la), v = mul(b, 1 / lb), w = Math.acos(clamp(dot(u, v), -1, 1)); if (w < .01) return mix3(a, b, k); return mul(add(mul(u, S((1 - k) * w) / S(w)), mul(v, S(k * w) / S(w))), mix(la, lb, k)); };
const poseAt = (a, b, k) => { const o = {}; for (const n in a) o[n] = Array.isArray(a[n]) ? a[n].map((v, i) => mix(v, b[n][i], k)) : mix(a[n], b[n], k); return o; };

/* ───────── the common mistake for every lift ─────────
   Drawn from the "avoid" line in forge-lifts.js. x changes both ends of the lift, a and b one end, m the setup,
   on = the joint to circle, quick = done too fast, part = only this slice of the movement. */
const FLAWS = [
  [/bench press/i, { m: { p: [.02, -.12, 1] }, b: { H: [-.19, .375] }, on: 'el' }],
  [/shoulder press/i, { a: { t: -26, c: -30, h: [0, .29] }, on: 'waist' }],
  [/incline.*press/i, { free: 1, say: 'Too steep', x: { t: -24 }, a: { H: [.03, .87] }, b: { H: [.09, .62] }, on: 'waist' }],
  [/high-to-low/i, { a: { u: .055 }, b: { u: .01 }, on: 'sh' }],
  [/cable fly/i, { b: { W: [.11, -.06, .075] }, a: { W: [.24, -.02, -.092] }, on: 'el' }],
  [/single-arm cable lateral/i, { a: { r: -15 }, b: { r: 11 }, on: 'waist' }],
  [/lateral raise \(cross/i, { a: { u: .055 }, b: { u: .0 }, on: 'sh' }],
  [/face pull/i, { a: { t: -26, h: [.05, .51] }, b: { t: -8 }, on: 'waist' }],
  [/\bdips?\b/i, { b: { h: [-.04, .325], t: 26, v: .035 }, a: { v: 0 }, on: 'sh' }],
  [/overhead.*tricep/i, { m: { p: [.1, .1, 1], g: .05 }, x: { A: null }, a: { Hh: [-.02, .235] }, b: { Hh: [-.10, .04] }, on: 'el' }],
  [/pushdown/i, { a: { A: [-14, 10] }, b: { A: [48, 128] }, on: 'el' }],
  [/barbell shrug/i, { m: { p: [-.7, 0, 1] }, a: { Hr: [.09, -.225], u: .03 }, on: 'el' }],
  [/dumbbell shrug/i, { a: { v: -.04 }, b: { v: .05, u: .01 }, on: 'sh' }],
  [/neck ext/i, { say: 'Too heavy', m: { big: 1.7 }, on: 'head' }],
  [/neck curl/i, { quick: 1, on: 'head' }],
  [/back squat/i, { a: { kv: -.3 }, b: { kv: -1.15, h: [-.13, .27], F: [0, .06], f: -20 }, x0: { f: 0 }, on: 'kn' }],
  [/single-leg r/i, { a: { r: 0, z2: 0 }, b: { r: 34, z2: .13 }, on: 'pel' }],
  [/romanian/i, { a: { c: 0, n: 0 }, b: { c: 46, t: 92, n: 14, h: [-.12, .47] }, on: 'waist' }],
  [/leg press/i, { a: { c: 0 }, b: { c: 34, h: [-.10, .245] }, on: 'pel' }],
  [/leg curl \(prone|lying leg curl/i, { a: { h: [0, .45], t: 102 }, on: 'pel' }],
  [/seated leg curl|leg extension|abduct|adduct/i, { quick: 1, on: 'kn' }],
  [/standing calf/i, { a: { h: [.0, .555] }, b: { h: [0, .50] }, on: 'kn' }],
  [/seated calf/i, { quick: 1, part: [.35, .65], on: 'an' }],
  [/farmer/i, { x: { r: 15 }, on: 'waist' }],
  [/dead bug/i, { x: { h: [0, .082], t: -101, c: -27 }, on: 'waist' }],
  [/pallof/i, { say: 'Twisting', a: { w: 32 }, b: { w: 16 }, on: 'waist' }],
  [/wrist/i, { a: { Hw: [.145, .455] }, on: 'wr' }],
  [/chest-supported/i, { a: { t: 28, H: [-.05, .52] }, on: 'waist' }],
  [/chin-up/i, { a: { Fr: [.24, -.27], t: -16, h: [.08, .655] }, b: { Fr: [-.24, -.36] }, on: 'kn' }],
  [/seated cable row/i, { a: { t: -34 }, b: { t: 44, H: [.33, .30] }, on: 'waist' }],
  [/straight-arm/i, { a: { A: [-12, 34] }, b: { A: [66, 142] }, on: 'el' }],
  [/reverse pec/i, { a: { W: [-.09, -.06, .15] }, b: { W: [.22, 0, -.05] }, on: 'el' }],
  [/pec deck/i, { a: { W: [.23, -.04, -.060] }, b: { W: [.07, -.05, .13] }, on: 'el' }],
  [/reverse fly/i, { a: { W: [-.05, -.10, .155] }, b: { W: [.20, 0, -.10] }, on: 'el' }],
  [/incline dumbbell curl/i, { a: { A: [58, 172] }, on: 'el' }],
  [/reverse ez/i, { m: { wrist: [48, 40] }, on: 'wr' }],
  [/hammer/i, { a: { t: -15, h: [.055, .512] }, b: { t: 17, h: [-.045, .512] }, on: 'pel' }],
  [/curl \(wide/i, { a: { t: -19, h: [.055, .512] }, b: { t: 10 }, on: 'waist' }],
  [/reverse crunch/i, { a: { h: [.02, .31], c: 0, G: [168, 168] }, b: { G: [72, 40] }, on: 'pel' }],
  [/bulgarian/i, { a: { h: [-.07, .455], t: 0 }, b: { h: [-.15, .30], t: -2 }, on: 'an2' }],
  [/lunge/i, { a: { kv: 0 }, b: { kv: -1.1 }, on: 'kn1' }],
  [/hip thrust/i, { a: { h: [.06, .40], t: -112, c: -44, n: 44 }, b: { c: 0 }, on: 'waist' }],
  [/leg raise/i, { b: { h: [.02, .325], t: -99, c: -30 }, on: 'waist' }],
  [/cable crunch/i, { a: { h: [-.18, .21], t: 52, c: 8, G: [42, -90] }, on: 'pel' }],
  [/hyperext/i, { a: { t: 16, c: -20 }, b: { c: 0 }, on: 'waist' }],
  [/goblet/i, { x: { Hr: [.29, -.03] }, on: 'wr' }],
  [/floor press/i, { quick: 1, on: 'el' }],
  [/one-arm row/i, { a: { r: -30 }, b: { r: 0 }, on: 'sh' }],
  [/overhead press/i, { a: { t: -20, c: -20, h: [.05, .515] }, on: 'waist' }],
  [/lateral raise/i, { a: { t: -13, h: [.045, .515] }, b: { t: 20, h: [-.04, .515] }, on: 'waist' }]
];
const flawFor = n => (FLAWS.find(f => f[0].test(n)) || [])[1], wrongs = new Map();
const apart = (m, w) => { let d = 0; for (const k of [0, .25, .5, .75, 1]) { const x = skeleton(m, k, 0).J, y = skeleton(w, k, 0).J; x.forEach((j, i) => { d = Math.max(d, len(sub(j, y[i]))); }); } return d; };
const SPOT = { el: 'Elbows', waist: 'Back', sh: 'Shoulders', kn: 'Knees', an: 'Ankles', wr: 'Wrists', pel: 'Hips', head: 'Neck' };
function wrong(n) {
  if (wrongs.has(n)) return wrongs.get(n); const mv = moveFor(n), f = flawFor(n); let o = null;
  if (f) { const build = by => { const q = (g, ...l) => { const r = Object.assign({}, ...l); if (by !== 1) for (const k in r) { const v = r[k], was = g[k]; if (typeof v === 'number') r[k] = (was || 0) + (v - (was || 0)) * by; else if (Array.isArray(v) && Array.isArray(was)) r[k] = v.map((x, i) => was[i] + (x - was[i]) * by); } return r; };
    const o = { ...mv, ...f.m, a: { ...mv.a, ...q(mv.a, f.x0, f.x, f.a) }, b: { ...mv.b, ...q(mv.b, f.x0, f.x, f.b) } }; for (const k in o.a) if (!(k in o.b)) o.b[k] = o.a[k]; for (const k in o.b) if (!(k in o.a)) o.a[k] = Array.isArray(o.b[k]) ? o.b[k] : 0; return o; };
    /* a mistake too small to see on a phone is drawn larger, up to twice, until it is a tenth of his height off */
    o = build(1); const d = apart(mv, o); if (d > 0 && d < .10) o = build(Math.min(2, .10 / d)); }
  wrongs.set(n, o); return o;
}

/* ───────── skeleton ───────── */
const AD = [0, -C(42 * RAD), S(42 * RAD)], SH = [-.004, .815, .108], UA = .165, FA = .155, TH = .245, SK = .24, WAIST = .10, CH = .195;
const cols = (y, x) => { const z = unit(cross(y, x)); return [cross(z, y), y, z]; };              /* frame from a bone direction and its front */
const up2 = t => [S(t * RAD), C(t * RAD), 0], fr2 = t => [C(t * RAD), -S(t * RAD), 0];
const REST = (() => {
  const R = [], J = [], id = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; const put = (i, j, f) => { J[i] = j; R[i] = f; };
  put(0, [0, .52, 0], id); put(1, [0, .62, 0], id); put(2, [-.004, .845, 0], id);
  [1, -1].forEach((s, k) => { const o = 3 + k * 7, m = v => [v[0], v[1], v[2] * s], d = m(AD), sh = m(SH), el = add(sh, mul(d, UA)), wr = add(el, mul(d, FA)), F = cols(mul(d, -1), [1, 0, 0]); put(o, m([-.004, .83, .03]), id); put(o + 1, sh, F); put(o + 2, el, F); put(o + 3, wr, F); const L = cols([0, 1, 0], [1, 0, 0]); put(o + 4, [0, .52, .052 * s], L); put(o + 5, [0, .275, .056 * s], L); put(o + 6, [0, .035, .056 * s], id); });
  return { R, J };
})();
const inPlane = (v, y) => unit(sub(v, mul(y, dot(v, y))));
function reach(p, q, l1, l2, pole) { let d = sub(q, p), L = len(d); const m = (l1 + l2) * .998; if (L > m) { d = mul(d, m / L); L = m; } const y = unit(d), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), o = inPlane(pole, y); return [add(add(p, mul(y, a)), mul(o, h)), add(p, d), o]; }

const onBack = X => add(add(mul(add(X.sh[0], X.sh[1]), .5), mul(X.cu, .036)), mul(X.cf, -.062));
/* with a bar on his back the hands go to the bar, not the other way round */
function skeleton(mv, k, side) { let s = solve(mv, k, side), d = [0, 0]; if (mv.item === 'barBack') for (let i = 0; i < 4; i++) { const b = onBack(s.X), g = s.X.gr[0]; d = [d[0] + b[0] - g[0], d[1] + b[1] - g[1]]; s = solve(mv, k, side, d); } return s; }
let SWAY = 0;                                                               /* a heavy weight shifts him a few millimetres over his feet */
function solve(mv, k, side, nudge) {
  const swap = !!side && (mv.alt || mv.alt2), p = poseAt(mv.a, mv.b, k), J = [], R = [], X = {};
  const tc = p.t, tp = p.t - (p.c || 0); let pel = [p.h[0], p.h[1], 0];
  if (mv.arc) p.W = arcMix(mv.a.W, mv.b.W, k); if (mv.over) p.F2 = [p.F2[0], p.F2[1] + S(k * Math.PI) * mv.over];
  if (mv.walk) { const low = [p.G, p.G2].map(g => -C(g[0] * RAD) * TH - C(g[1] * RAD) * SK); pel[1] = .037 - Math.min(...low); }
  pel[0] += SWAY; const waist = add(pel, mul(up2(tp), WAIST)), cu = up2(tc), cf = fr2(tc);
  J[0] = pel; R[0] = [fr2(tp), up2(tp), [0, 0, 1]]; J[1] = waist; R[1] = [cf, cu, [0, 0, 1]];
  const neck = add(waist, add(mul(cu, .225), mul(cf, -.004))), lying = Math.abs(tc) > 60 && !mv.item?.match?.(/^(bar|dbFar|dbOne)$/) || mv.bench, hn = (lying ? tc : tc * .62) + (p.n || 0); J[2] = neck; R[2] = [fr2(hn), up2(hn), [0, 0, 1]];
  X.head = add(neck, mul(up2(hn), .095)); X.hf = R[2][0]; X.hu = R[2][1]; X.cf = cf; X.cu = cu; X.waist = waist; X.pel = pel; X.pf = R[0][0]; X.gr = []; X.ax = []; X.an = []; X.kn = []; X.sh = []; X.wr = []; X.el = []; X.shin = []; X.toe = [];
  [1, -1].forEach((s, i) => {
    const o = 3 + i * 7, first = (i === 0) !== !!swap, base = [add(waist, add(mul(cu, CH), mul(cf, -.004))), 0][0]; let lift = p.u || 0, sh, el, wr, xu, hinge;
    const g = !first && mv.g2 != null ? mv.g2 : mix(mv.g || .12, mv.gb || mv.g || .12, k);
    for (let pass = 0; pass < 2; pass++) {
      sh = add(add(base, add(mul(cu, lift), mul(cf, p.v || 0))), [0, 0, s * (.108 - Math.max(0, lift) * .35)]); const idle = mv.one && !first;
      const ang = idle ? [6, 16] : mv.alt && !first ? mv.b.A : !first && p.A2 ? p.A2 : p.A;
      if (ang) {
        const zz = clamp((g - .108), -.09, .06) * s, d1 = unit([S(ang[0] * RAD), -C(ang[0] * RAD), zz * (idle ? 0 : 1.2) / UA + (idle ? .12 * s : 0)]), d2 = unit([S(ang[1] * RAD), -C(ang[1] * RAD), zz * .8 / FA]);
        el = add(sh, mul(d1, UA)); wr = add(el, mul(d2, FA)); xu = inPlane([C(ang[0] * RAD), S(ang[0] * RAD), 0], d1); X.fx = [C(ang[1] * RAD), S(ang[1] * RAD), 0];
      } else {
        let tgt;
        if (p.W) tgt = add(add(sh, add(mul(cf, p.W[0]), mul(cu, p.W[1]))), [0, 0, p.W[2] * s]);
        else if (p.Hh) tgt = add(add(X.head, add(mul(X.hf, p.Hh[0]), mul(X.hu, p.Hh[1]))), [0, 0, g * s]);
        else { const h = !first && p.H2 ? p.H2 : p.H || p.Hw || [sh[0] + p.Hr[0], sh[1] + p.Hr[1] - (mv.a.u != null ? 0 : 0)]; tgt = [h[0], h[1], g * s]; if (mv.a.u != null) tgt[1] = base[1] + p.Hr[1] + lift; }
        if (nudge) { tgt[0] += nudge[0]; tgt[1] += nudge[1]; }
        const d = unit(sub(tgt, sh)), pole = mv.p && !( !first && p.H2) ? [mv.p[0], mv.p[1], mv.p[2] * s] : [d[1], -d[0], .28 * s];
        const r = reach(sh, tgt, UA, FA, pole); el = r[0]; wr = r[1]; xu = mul(r[2], -1);
      }
      if (pass) break; lift += .034 * clamp(dot(unit(sub(el, sh)), cu) * .9 + .15, 0, 1) + .012 * clamp((dot(unit(sub(wr, sh)), cu)), 0, 1);
    }
    const yu = unit(sub(sh, el)), yf = unit(sub(el, wr)); let Fu = cols(yu, xu); hinge = Fu[2]; const xf = inPlane(cross(hinge, yf), yf);
    /* palm */
    let q = mv.q || 'neu', Q; const flex = xf; if (mv.one && !first) q = 'neu'; if (!first && p.H2) q = mv.q2 || [0, -1, 0];
    Q = Array.isArray(q) ? [q[0], q[1], (q[2] || 0) * s] : q === 'sup' ? flex : q === 'pro' ? mul(flex, -1) : q === 'down' ? [0, mv.item === 'plateBack' ? -1 : -1, 0] : q === 'in' ? [-.3, .5, -s] : q === 'body' ? mul(cf, -1) : [0, 0, -s];
    let yh = yf; if (mv.wrist) { const w = mix(mv.wrist[0], mv.wrist[1], k) * RAD; yh = unit(sub(mul(yf, C(w)), mul(flex, S(w)))); if (Q === flex) Q = add(mul(flex, C(w)), mul(yf, S(w))); }
    if (q === 'down' && !mv.wrist) yh = unit(add(mul(yf, .35), [0, 0, s * .9]));
    const zq = inPlane(mul(Q, s), yh), Fh = [cross(zq, yh).map(v => v), yh, zq]; Fh[0] = cross(yh, zq).map(v => -v); Fh[0] = cross(zq, yh);
    const xm = inPlane(add(mul(xf, .55), mul(Fh[0], .75)), yf);
    J[o] = add(add(J[1], add(mul(cu, .21 + lift), mul(cf, -.004))), [0, 0, .03 * s]); const tilt = lift * 6; R[o] = [cf, add(mul(cu, C(tilt)), [0, 0, -s * S(tilt)]), add([0, 0, C(tilt)], mul(cu, s * S(tilt)))];
    J[o + 1] = sh; R[o + 1] = cols(yu, xu); J[o + 2] = el; R[o + 2] = cols(yf, xm); J[o + 3] = wr; R[o + 3] = [Fh[0], yh, zq];
    X.sh[i] = sh; X.el[i] = el; X.wr[i] = wr; X.gr[i] = add(add(wr, mul(yh, -.0525)), mul(zq, .013 * s)); X.ax[i] = Fh[0];
    /* leg */
    const hz = .052 * s, hp = add(pel, [0, 0, hz]), g2 = !first && p.G2 ? p.G2 : p.G; let kn, an, pol;
    const sz = ((p.s != null ? p.s : mv.s || .06) + (first ? 0 : p.z2 || 0)) * s;
    if (g2) { const zo = (sz - hz) / (TH + SK), d1 = unit([S(g2[0] * RAD), -C(g2[0] * RAD), zo]), d2 = unit([S(g2[1] * RAD), -C(g2[1] * RAD), zo]); kn = add(hp, mul(d1, TH)); an = add(kn, mul(d2, SK)); pol = [C(g2[0] * RAD), S(g2[0] * RAD), 0]; }
    else { let f = !first && p.F2 ? p.F2 : p.F || [pel[0] + p.Fr[0], pel[1] + p.Fr[1]]; if (mv.stag) f = [f[0] + (first ? .07 : -.09), f[1] + (first ? 0 : .012)]; const tgt = [f[0], f[1], sz], d = unit(sub(tgt, hp)); const r = reach(hp, tgt, TH, SK, [-d[1], d[0], (mv.sq ? .55 : p.s != null ? .9 * (Math.abs(sz) - .05) / .14 : .12) * s + (p.kv && (first || mv.sq) ? p.kv * s : 0)]); kn = r[0]; an = r[1]; pol = r[2]; }
    const yt = unit(sub(hp, kn)), ys = unit(sub(kn, an)), Ft = cols(yt, pol); J[o + 4] = hp; R[o + 4] = Ft; J[o + 5] = kn; const xs = inPlane(cross(Ft[2], ys), ys); R[o + 5] = cols(ys, xs);
    let toe; if (p.f != null && !(!first && p.F2)) toe = [C(p.f * RAD), S(p.f * RAD), 0]; else if (g2 || p.Fr) toe = inPlane(add(xs, mul(ys, p.Fr || !mv.walk ? -.45 : 0)), [0, 0, 1]); else if (!first && p.F2) toe = unit(mix3([1, 0, 0], inPlane(xs, [0, 0, 1]), clamp((p.F2[1] - .04) / .05, 0, 1))); else toe = [1, 0, 0];
    if (mv.walk && an[1] < .06) toe = [1, 0, 0]; const outz = mv.sq ? .32 : .14; toe = unit(add(toe, [0, 0, outz * s])); const ty = inPlane(p.f != null || g2 || p.F2 || p.Fr ? ys : [0, 1, 0], toe); J[o + 6] = an; R[o + 6] = [toe, ty, cross(toe, ty)];
    X.an[i] = an; X.kn[i] = kn; X.shin[i] = ys; X.toe[i] = toe;
  });
  if (p.r || p.w) {                                                        /* lean sideways or twist from the waist up */
    const r = (p.r || 0) * RAD, w = (p.w || 0) * RAD, t = v => { const y = v[1] * C(r) - v[2] * S(r), z = v[1] * S(r) + v[2] * C(r); return [v[0] * C(w) + z * S(w), y, z * C(w) - v[0] * S(w)]; }, at = v => add(waist, t(sub(v, waist)));
    [1, 2, 3, 4, 5, 6, 10, 11, 12, 13].forEach(i => { J[i] = at(J[i]); R[i] = R[i].map(t); }); ['sh', 'el', 'wr', 'gr'].forEach(k => { X[k] = X[k].map(at); }); X.ax = X.ax.map(t); X.head = at(X.head); ['hf', 'hu', 'cf', 'cu'].forEach(k => { X[k] = t(X[k]); });
  }
  return { J, R, X };
}
function matrices(sk, out) {
  for (let b = 0; b < 17; b++) { const A = sk.R[b], B = REST.R[b], j = sk.J[b], r = REST.J[b]; for (let i = 0; i < 3; i++) { let t = j[i]; for (let c = 0; c < 3; c++) { const v = A[0][i] * B[0][c] + A[1][i] * B[1][c] + A[2][i] * B[2][c]; out[b * 12 + i * 4 + c] = v; t -= v * r[c]; } out[b * 12 + i * 4 + 3] = t; } }
  return out;
}

/* ───────── renderer, shared by every stage ─────────
   One warm key light that casts real shadows, two coloured rim lights, a soft sky and film tone mapping.
   Skin lets red light bleed past the shadow edge, the way real skin does. */
const VS = `precision highp float;attribute vec3 p,n;attribute vec2 gm,uv;attribute float ao;attribute vec4 b,w;uniform vec4 bn[51];uniform mat4 vp,sm;uniform vec4 mus[15];uniform float work,air,flip,fat,sel,grow;uniform vec3 shp;uniform vec2 grip;varying vec3 vn,vp3,vs,rp;varying vec2 vt;varying float va,vl,vm,vg,vz,vo;
float bump(float y,float c,float s){float d=(y-c)/s;return exp(-d*d);}
void main(){va=ao;int g=int(gm.x+.5);vl=0.;vg=gm.x;vo=0.;vz=abs(gm.x-sel)<.5?w.w:0.;float bulge=0.;{vec4 q=mus[g];vec2 e=p.z>=0.?q.xz:q.yw;vl=e.x*w.w;bulge=(g>0?w.w:0.)*(e.y*.0064-.0020)*(gm.y>.5&&gm.y<1.5?smoothstep(.37,.55,uv.x):1.);if(grow>.5){vo=e.y*w.w;bulge=0.;}else if(gm.x>9.5)vo=vl;}
vec3 r=p*1.0922433;rp=r;r+=n*(vl*work*.0014+bulge);
/* his fist opens to the thickness of what it holds and closes on it */
float gr=p.z>=0.?grip.x:grip.y;if(gr>0.&&b.x>5.5&&(b.x<6.5||b.x>12.5&&b.x<13.5)){vec3 a=vec3(r.xy,abs(r.z))-vec3(-.004,.5772,.3221);float y=dot(a,vec3(0.,.74314,-.66913))+.0525,z=dot(a,vec3(0.,-.66913,-.74314))-.013,d=max(length(vec2(y,z)),1e-4),k=max(gr+d*(1.-gr/.036)-d,0.)/d*step(d,.036)*w.x;vec3 o=(vec3(0.,.74314,-.66913)*y+vec3(0.,-.66913,-.74314)*z)*k;o.z*=p.z>=0.?1.:-1.;r+=o;}float rib=smoothstep(.64,.72,r.y)*smoothstep(.82,.76,r.y)*step(abs(r.z),.12);r+=vec3(n.x,.15,n.z)*rib*air*.0040;{float az=abs(r.z),bl=bump(r.y,.605,.055)*smoothstep(.115,.05,az)*step(.44,r.y);r+=vec3(n.x*.0052,.0,n.z*.0022)*bl*(air*.5+.5);}
/* body fat: mostly belly and flanks, then chest, hips, thighs, arms and face. It follows the bones like everything else. */
vec3 n0=n;if(fat+shp.x>0.){float az=abs(r.z),tr=smoothstep(.165,.118,az)*step(.44,r.y),fr=smoothstep(-.35,.75,n.x),be=bump(r.y,.605,.088),fl=bump(r.y,.60,.07)*smoothstep(.3,.9,abs(n.z)),ch=bump(r.y,.745,.045),hi=bump(r.y,.50,.07),th=bump(r.y,.40,.12)*(1.-tr),ar=smoothstep(.125,.18,az)*step(.50,r.y),fa=bump(r.y,.885,.035)*smoothstep(.10,.06,az);
float d=tr*((be*(.011+.037*fr)+fl*.014)*shp.x+ch*(.003+.009*fr)*shp.y+hi*.010*fat)+(th*.009*step(r.y,.52)+fa*.0055)*fat+ar*.0065*shp.z;r+=n*d;
float soft=min(1.,tr*bump(r.y,.60,.105)*shp.x);n0=normalize(mix(n,normalize(vec3((r.x+.03)*1.1,n.y*.4,r.z*.8)),soft*.86*smoothstep(-.2,.4,n.x)));va=mix(ao,1.,soft*.75);
float slope=tr*fr*be*.037*(-2.)*(r.y-.605)/(.088*.088);n0=normalize(n0-vec3(0.,slope*shp.x*.75,0.));r.y-=tr*be*fr*.006*shp.x;}
vec4 q=vec4(r,1.),m=vec4(0.);vec3 N=vec3(0.);for(int i=0;i<3;i++){float wt=i==0?w.x:i==1?w.y:w.z;if(wt<=0.)continue;int k=int((i==0?b.x:i==1?b.y:b.z)+.5)*3;vec4 r0=bn[k],r1=bn[k+1],r2=bn[k+2];m.xyz+=wt*vec3(dot(r0,q),dot(r1,q),dot(r2,q));N+=wt*vec3(dot(r0.xyz,n0),dot(r1.xyz,n0),dot(r2.xyz,n0));}
if(gm.y>.5&&gm.y<1.5&&uv.x>.36){float h=smoothstep(.50,.93,uv.x);vec3 u=normalize(N);m.xyz+=u*h*.0008;m.y-=h*.004*smoothstep(-.05,-.9,u.y);}vn=N;vp3=m.xyz;vt=uv;vm=gm.y;vec4 s=sm*vec4(vp3+normalize(N)*.0035,1.);vs=s.xyz*.5+.5;vec3 P=vp3;P.y*=flip;gl_Position=vp*vec4(P,1.);}`;
const VS2 = `precision highp float;attribute vec3 p,n;attribute vec4 m0,m1,m2,ic;uniform mat4 vp,sm;uniform float flip;varying vec3 vn,vp3,vs,lo,sz,ax,ay;varying vec4 vc;
void main(){vec4 q=vec4(p,1.);vp3=vec3(dot(m0,q),dot(m1,q),dot(m2,q));vec3 X=vec3(m0.x,m1.x,m2.x),Y=vec3(m0.y,m1.y,m2.y),Z=vec3(m0.z,m1.z,m2.z);sz=vec3(length(X),length(Y),length(Z));ax=X/sz.x;ay=Y/sz.y;vec3 nn=n/(sz*sz);vn=normalize(X*nn.x+Y*nn.y+Z*nn.z);lo=p;vc=ic;vec4 z=sm*vec4(vp3+vn*.003,1.);vs=z.xyz*.5+.5;vec3 P=vp3;P.y*=flip;gl_Position=vp*vec4(P,1.);}`;
const LIGHT = `uniform vec3 eye,K,L,B1,B2,MO;uniform sampler2D sh;uniform float hasS,taps;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float shade(vec3 s,float r){if(hasS<.5||s.x<.01||s.x>.99||s.y<.01||s.y>.99)return 1.;float a=hash(gl_FragCoord.xy)*6.283,o=0.,g=0.,n=0.;for(int i=0;i<6;i++){float k=float(i),t=a+k*2.399963,z=texture2D(sh,s.xy+vec2(cos(t),sin(t))*sqrt((k+.5)/6.)*.022).r;if(z<s.z-.004){g+=s.z-z;n+=1.;}}if(n>0.)r=clamp(r+(g/n-.012)*.75,r,.034);for(int i=0;i<16;i++){float k=float(i);if(k>=taps)break;float t=a+k*2.399963;vec2 d=vec2(cos(t),sin(t))*sqrt((k+.5)/taps)*r;o+=step(s.z-.0016-r*.06,texture2D(sh,s.xy+d).r);}return o/taps;}
vec4 pan(sampler2D t,vec3 e,vec3 d,out float h){float a=dot(d.xz,d.xz),b=dot(e.xz,d.xz),c=dot(e.xz,e.xz)-7.3;float k=(-b+sqrt(max(b*b-a*c,0.)))/max(a,1e-4);vec3 q=e+d*k;h=q.y;return texture2D(t,vec2(atan(q.z,q.x)*.3183099,clamp(1.-q.y/1.7,.004,.996)));}
vec3 film(vec3 c){c*=.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float ggx(float nh,float r){float a=r*r,d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
float spec(vec3 N,vec3 V,vec3 l,float r,float f0){vec3 H=normalize(l+V);float nl=max(dot(N,l),0.),nv=max(dot(N,V),.06),k=(r+1.)*(r+1.)*.125,f=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);return ggx(max(dot(N,H),0.),r)*f*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}`;
const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;varying vec3 vn,vp3,vs,rp;varying vec2 vt;varying float va,vl,vm,vg,vz,vo;uniform vec3 col,K2;uniform sampler2D skin,norm,kit,det,drop;uniform float flip,heat,map,fat,beat,glow,sweat,grow,ghost;uniform vec3 PC;` + LIGHT + `
vec3 fold(vec3 N,float h){vec3 a=dFdx(vp3),b=dFdy(vp3),u=cross(b,N),v=cross(N,a);float d=dot(a,u);return normalize(abs(d)*N-sign(d)*(dFdx(h)*u+dFdy(h)*v));}
void main(){float m=floor(vm+.5);if(flip<0.&&vp3.y>.34)discard;
vec3 HK=mix(K,K2,clamp(vo/max(vl,.001),0.,1.));if(grow>.5){float tr=clamp(vo/max(vl/max(vl,.001),.001),0.,1.);HK=tr<.5?mix(vec3(1.,.50,.10),vec3(.80,.82,.88),tr*2.):mix(vec3(.80,.82,.88),vec3(.10,.95,.68),tr*2.-1.);}HK*=HK;float cw=1.,hot=heat*mix(vl,vl*sqrt(max(vl,0.)),map);if(glow>0.){HK=PC*PC;hot=vl*glow;hot=1.-pow(1.-min(hot,.98),1.35);}
vec3 N=normalize(vn),V=normalize(eye-vp3),alb=col*col,f=vec3(0.);float ro=.5,f0=.04,ao=va,al=1.,sss=0.,strand=0.;
if(m<.5){vec4 c=texture2D(skin,vt);alb=pow(c.rgb,vec3(2.2));alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.80)*vec3(.98,.95,1.);vec3 t=texture2D(norm,vt).xyz*2.-1.;t.xy*=mix(1.25,.22,clamp(fat,0.,1.));vec4 dt=texture2D(det,vt*13.),wd=texture2D(drop,vt*17.);float sw=sweat*(1.-map),bead=smoothstep(1.02-sw*.72,1.10-sw*.72,wd.b)*step(.02,sw);t.xy+=(dt.rg-.5)*.85*(1.-bead)+(wd.rg-.5)*3.2*bead;vec3 p1=dFdx(vp3),p2=dFdy(vp3);vec2 u1=dFdx(vt),u2=dFdy(vt);vec3 a2=cross(p2,N),a1=cross(N,p1),T=a2*u1.x+a1*u2.x,B=a2*u1.y+a1*u2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));N=normalize(T*iv*t.x+B*iv*t.y+N*t.z);
 float dark=smoothstep(.02,.10,dot(alb,vec3(.33)));sss=dark;float wet=dt.b;ro=mix(.66,mix(.56,.40,smoothstep(.35,.72,wet)),dark);ro=mix(ro,mix(.40,.27,wet),sw*.75*dark);ro=mix(ro,.14,bead);alb*=1.-.13*sw*dark-(.5-dt.a)*.22;f0=.036;alb=mix(alb,alb*vec3(1.22,.80,.74),vl*(1.-heat)*.55);alb=mix(alb,vec3(dot(alb,vec3(.33)))*vec3(.62,.68,.80),map*.82);if(glow>0.)alb=mix(alb,vec3(dot(alb,vec3(.4))),hot*.95);alb=mix(alb,HK*.75+alb*.15,hot*.85);sss*=1.-map*.7;}
else if(m<1.5){cw=mix(1.,smoothstep(.38,.62,vt.x),map);float d=vt.x*4.;float hemd=(.999-vt.x)/1.6-.05,wd=vt.x*.25-.05;bool band=vt.x<.36;if(band?wd<0.:hemd<0.)discard;{float lg=smoothstep(.30,.95,vt.x),fo;vec2 dr=normalize(vec2(rp.x+.004,abs(rp.z)-.056)+1e-4);fo=noise(dr*3.6+vec2(rp.y*6.,clamp(rp.z*30.,-1.,1.)*2.))*.7+noise(dr*8.+vec2(3.,rp.y*11.))*.3;float pf=1.-.75*smoothstep(.0015,.006,length(fwidth(vp3)));N=fold(N,pf*(fo*.0085*lg+noise(vec2(rp.y*46.,dr.x*2.+clamp(rp.z*30.,-1.,1.)*2.))*.0028*(1.-lg))*smoothstep(.37,.46,vt.x));}alb=vec3(.017,.0175,.021);float wv=noise(vp3.xy*1500.)*.5+.5;alb*=.7+.6*wv;ro=.78;if(band&&wd<.017){vec3 bk=mix(K,vec3(.46,.48,.53),map);alb=bk*bk*.55*(.75+.25*sin(vt.y*900.));ro=.6;}else if(!band&&hemd<.0035)alb*=.45;alb=mix(alb,mix(K*K,HK,max(heat,step(.001,glow)))*.8,vl*cw*mix(.10,.8,max(heat,glow)));f0=.03;hot*=cw;}
else if(m<2.5){vec4 c=texture2D(kit,vt);alb=pow(c.rgb,vec3(2.2));ro=.55;}
else if(m<3.5||m>4.5&&m<5.5){vec4 c=texture2D(kit,vt);al=smoothstep(.18,.62,c.a);if(al<.06)discard;alb=pow(c.rgb,vec3(2.2))*.9;ro=.72;f0=.012;if(!gl_FrontFacing)N=-N;strand=1.;if(m>4.){ao=1.;alb*=.6;}}
else if(m<4.5){vec4 c=texture2D(kit,vt);alb=pow(c.rgb,vec3(2.2))*.72;ro=.10;f0=.05;ao=.75;}
else ro=.6;
float nl=dot(N,L),s=nl>-.36?shade(vs,.0075):0.,fl=clamp(.5+.5*N.y,0.,1.);
vec3 key=vec3(3.45,3.28,3.05)*mix(vec3(1.),.80+MO*.40,.40),sky=mix(vec3(.13,.115,.125),mix(vec3(.27,.31,.40),MO*.42,.35),fl);
vec3 w=vec3(.34,.13,.08)*sss,df=clamp((nl+w)/(1.+w),0.,1.);df*=df*.35+.65;vec3 sv=mix(vec3(s),pow(vec3(s)+1e-3,vec3(.55,.95,1.1)),sss);
float r1=max(dot(N,B1),0.),r2=max(dot(N,B2),0.),sa=mix(.30,1.,ao);vec3 rk=MO*MO*3.4+.10,rw=vec3(1.0,1.16,1.38);float nv=max(dot(N,V),0.);
vec3 c=alb*(key*df*sv*mix(sa,1.,.55)*.86+sky*ao*1.15+rk*r1*sa*.75+rw*r2*sa*.62);c+=alb*vec3(.5,.13,.05)*sss*(1.-ao)*.30;c+=vec3(.55,.115,.045)*sss*pow(1.-nv,2.6)*(max(dot(-V,B1)*.5+.5,0.)*.10+max(nl+.5,0.)*.12)*sa;
float sp=spec(N,V,L,ro,f0)*s*3.4;if(sss>0.)sp+=spec(N,V,L,ro*.58,f0)*s*.75*sss;
c+=(key*sp+rk*spec(N,V,B1,ro*.95,f0)*3.6+rw*spec(N,V,B2,ro*.95,f0)*3.4)*sa;
if(strand>0.){vec3 T=normalize(cross(N,vec3(.25,.1,1.))+N*(noise(vt*vec2(340.,18.))-.5)*.5);float a=dot(T,normalize(L+V)),b=dot(T,normalize(B1+V));c+=(vec3(.030,.025,.021)*pow(max(1.-a*a,0.),60.)*s+rk*.006*pow(max(1.-b*b,0.),30.))*sa*step(m,3.5);}
vec3 R=reflect(-V,N);float fr=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.)*(1.-ro*.7);float box=smoothstep(.25,.55,dot(R,L))*.9+smoothstep(.35,.8,R.y)*.25+smoothstep(.55,.8,dot(R,B2))*.6;c+=fr*box*sa*(1.-ro)*.55*(m>3.5&&m<4.5?2.2:1.);
{float rim=pow(1.-max(dot(N,V),0.),2.2),scan=map*exp(-pow((fract(vp3.y*.9-beat*.16)-.5)*16.,2.));
c+=HK*hot*(.22+map*(.14+.12*sin(beat*2.4)*hot+rim*1.5+scan*1.1));c+=vec3(.10,.17,.26)*map*step(m,1.5)*(rim*.55+scan*.10);c+=(HK*1.3+vec3(.35))*vz*cw*map*(.24+.16*sin(beat*5.)+rim*1.7);}vec3 o=film(c);if(flip<0.){float k=.30*pow(clamp(1.-vp3.y/.34,0.,1.),1.7);gl_FragColor=vec4(o*k*al,k*al);gl_FragColor.a*=1.-ghost;}else gl_FragColor=vec4(o,al);}`;
/* gear: painted frames, brushed steel, rubber, worn leather, rope */
const FG = `#extension GL_OES_standard_derivatives : enable
precision highp float;varying vec3 vn,vp3,vs,lo,sz,ax,ay;varying vec4 vc;uniform float flip,kindG;uniform sampler2D rm;` + LIGHT + `
void main(){if(flip<0.&&vp3.y>.34)discard;float mt=floor(vc.w+.5);vec3 N=normalize(vn),V=normalize(eye-vp3),alb=vc.rgb*vc.rgb,az=cross(ax,ay);float ro=.45,f0=.045,metal=0.,edge=1.,bv=mt>2.5&&mt<3.5?.0075:.0022;vec2 g=vp3.xz;
if(kindG<.5){vec3 d=(.5-abs(lo))*sz,a=abs(vec3(dot(N,ax),dot(N,ay),dot(N,az))),q=sign(lo)*(1.-smoothstep(0.,bv,d))*(1.-step(.5,a));N=normalize(N+(ax*q.x+ay*q.y+az*q.z)*.85);d+=a*9.;edge=min(d.x,min(d.y,d.z));g=a.x>.5?lo.zy*sz.zy:a.y>.5?lo.xz*sz.xz:lo.xy*sz.xy;}
else{float l=dot(N,ay);vec3 rd=normalize(ax*lo.x*sz.x+az*lo.z*sz.z+1e-5);float r=length(lo.xz);if(abs(l)>.5){float d=(1.-r)*sz.x;N=normalize(N+rd*(1.-smoothstep(0.,bv,d))*.8);edge=d;g=lo.xz*sz.xz;}else if(kindG<1.5){float d=(.5-abs(lo.y-.5))*sz.y;N=normalize(N+ay*sign(lo.y-.5)*(1.-smoothstep(0.,bv,d))*.8);edge=d;g=vec2(atan(lo.z,lo.x)*sz.x,lo.y*sz.y);}}
float near=1.-smoothstep(.0009,.0028,length(fwidth(g))),mid=1.-smoothstep(.003,.009,length(fwidth(g)));
if(mt<.5){float w=noise(g*70.)*.6+noise(g*230.)*.4;ro=.40+.14*w;alb*=.80+.35*w;float ch=(1.-smoothstep(.0,.0028,edge))*smoothstep(.50,.72,noise(g*150.))*near;alb=mix(alb,vec3(.30,.31,.33),ch*.6);}
else if(mt<1.5){metal=1.;float b=noise(vec2(g.x*90.,g.y*2600.))*.6+noise(vec2(g.x*30.,g.y*900.))*.4;b=mix(.5,b,near);ro=.20+.20*b;alb*=.30+.10*b;f0=.62;float kn=kindG>.5&&sz.x<.0105&&sz.y>.5?smoothstep(.035,.045,abs((lo.y-.5)*sz.y))*(1.-smoothstep(.30,.31,abs((lo.y-.5)*sz.y))):0.;if(kn>0.){float k=sin(g.x*2600.+g.y*2600.)*sin(g.x*2600.-g.y*2600.);ro=mix(ro,.46,kn);alb*=1.-.35*kn*(.5+.5*k);}}
else if(mt<2.5){float w=mix(.5,noise(g*160.)*.5+noise(g*420.)*.5,near);ro=.74+.14*w;f0=.028;alb=alb*(.8+.6*w)+vec3(.016)*step(.80,noise(g*300.))*near;}
else if(mt<3.5){float gr=mix(.5,noise(g*340.)*.6+noise(g*130.)*.4,near),wr=smoothstep(.35,.85,noise(g*11.)*.6+noise(g*27.)*.4)*smoothstep(.0,.05,edge);ro=mix(.44,.70,wr)+(gr-.5)*.22;f0=.045;alb=vec3(.022,.0215,.024)*(.75+.5*gr);alb=mix(alb,vec3(.075,.062,.054),wr*.55);if(kindG<.5){float st=(1.-smoothstep(.0006,.0013,abs(edge-.0095)))*near;alb=mix(alb,vec3(.16,.155,.15),st*step(.35,fract((g.x+g.y)*85.))*.8);alb*=1.-.35*(1.-smoothstep(.0010,.0030,abs(edge-.0095)))*(1.-st)*near;}}
else if(mt<4.5){float r=length(lo.xz),a=atan(lo.z,lo.x);float w=mix(.5,noise(g*180.),near);vec3 rub=vec3(.012,.012,.0135)*(.75+.5*w);ro=.66+.16*w;f0=.032;alb=rub;float ring=smoothstep(.735,.745,r)*(1.-smoothstep(.885,.895,r));alb=mix(alb,vc.rgb*vc.rgb*(.85+.2*w),ring);ro=mix(ro,.50,ring);float hub=1.-smoothstep(.235,.25,r);if(hub>.5){metal=1.;alb=vec3(.52,.54,.62)*.32;ro=.26+.14*noise(vec2(r*420.,3.));f0=.6;}float tk=smoothstep(.50,.51,r)*(1.-smoothstep(.62,.63,r))*step(.35,fract(a*6.4))*step(.45,sin(a*2.));alb=mix(alb,vec3(.20,.20,.215),tk*.55*(1.-hub)*mid);}
else if(mt<5.5){ro=.85;f0=.02;alb*=mix(.85,.45+.75*smoothstep(-.4,.6,sin(g.y*900.+g.x*700.)),near);}
else{ro=.38+.12*noise(g*200.);}
float nl=max(dot(N,L),0.),s=nl>0.?shade(vs,.0075):0.,fl=clamp(.5+.5*N.y,0.,1.),nv=max(dot(N,V),0.),con=mix(.45,1.,smoothstep(0.,.05,vp3.y+.25*max(N.y,0.)));
vec3 key=vec3(3.45,3.28,3.05)*mix(vec3(1.),.80+MO*.40,.40),sky=mix(vec3(.11,.105,.115),mix(vec3(.27,.31,.40),MO*.42,.35),fl),rk=MO*MO*3.4+.10,rw=vec3(1.0,1.16,1.38),ms=mix(vec3(1.),alb*2.4+.25,metal);
vec3 c=alb*(key*nl*s*.86+sky*1.15*con+rk*max(dot(N,B1),0.)*.75+rw*max(dot(N,B2),0.)*.62);
c+=(key*spec(N,V,L,ro,f0)*s*3.4+rk*spec(N,V,B1,ro*.95,f0)*3.6+rw*spec(N,V,B2,ro*.95,f0)*3.4)*ms;
vec3 R=reflect(-V,N);float fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-ro*.7),box=smoothstep(.25,.55,dot(R,L))*.9+smoothstep(.35,.8,R.y)*.25+smoothstep(.55,.8,dot(R,B2))*.6;c+=fr*box*(1.-ro)*mix(vec3(.55),vec3(1.5),metal)*con;
if(metal>.5){float h;vec4 e=pan(rm,vp3,normalize(R+vec3(0.,.12,0.)),h);c+=(e.rrr*.8+e.g*MO*1.2)*f0*(1.-ro)*con*1.4;}
vec3 o=film(c);if(flip<0.){float k=.30*pow(clamp(1.-vp3.y/.34,0.,1.),1.7);gl_FragColor=vec4(o*k,k);}else gl_FragColor=vec4(o,1.);}`;
/* the gym behind him: one soft picture on a wall all round, two light beams, haze. It fades out before the edge of the stage. */
const VR = `attribute vec3 p;uniform vec3 rf,rr,ru;varying vec3 vd;varying vec2 q;void main(){q=p.xz;vd=rf+rr*p.x+ru*p.z;gl_Position=vec4(p.x,p.z,.9999,1.);}`;
const FR = `precision highp float;varying vec3 vd;varying vec2 q;uniform sampler2D rm;uniform float amt,tm;` + LIGHT + `
void main(){vec3 d=normalize(vd);float h;vec4 t=pan(rm,eye,d,h);float up=smoothstep(-.02,.05,h);vec3 c=(t.r*vec3(.115,.118,.128)+t.g*MO*MO*.30+t.b*mix(vec3(1.),MO,.35)*.55)*up;
float hz=exp(-pow((h-.12)*2.1,2.));c+=(MO*MO*.016+.0045)*hz;
for(int i=0;i<2;i++){float k=i==0?-1.:1.,y=1.15-q.y,x=q.x-k*(.62-.40*y*.62),w=.035+.17*y;float b=exp(-x*x/(w*w))*smoothstep(2.1,.2,y)*(.86+.14*noise(vec2(q.x*3.+tm*.05*k,q.y*2.-tm*.07)));c+=mix(vec3(.9,.95,1.),MO,i==0?.75:.30)*b*.036;}
float v=(1.-smoothstep(.45,1.,abs(q.x)))*(1.-smoothstep(.12,.98,abs(q.y)))*amt;c+=(hash(gl_FragCoord.xy)-.5)*.0022;gl_FragColor=vec4(film(max(c,0.))*v,v);}`;
/* which muscle is under the finger: every vertex carries its muscle number */
const FP = `precision highp float;varying float vg,vm;void main(){gl_FragColor=vec4(vm>1.5?0.:floor(vg+.5)/15.,0.,0.,1.);}`;
const FO = `precision mediump float;void main(){gl_FragColor=vec4(1.);}`;
const FD = `precision highp float;varying vec2 vt;varying float vm;uniform sampler2D kit;void main(){if(vm>2.5&&vm<3.5&&texture2D(kit,vt).a<.4)discard;if(vm>.5&&vm<1.5&&(vt.x<.36?vt.x*.25-.05:(.999-vt.x)/1.6-.05)<0.)discard;gl_FragColor=vec4(1.);}`;
const FF = `precision highp float;varying vec3 vp3;uniform vec2 ctr;uniform mat4 sm;uniform sampler2D rm;uniform float amt;` + LIGHT + `
void main(){vec2 q=vp3.xz-ctr;float r=length(q*vec2(1.,1.12)),a=smoothstep(.98,.12,r);vec4 z=sm*vec4(vp3,1.);float s=shade(z.xyz*.5+.5,.011),n=noise(vp3.xz*9.)*.5+noise(vp3.xz*31.)*.3+noise(vp3.xz*140.)*.2;vec3 V=normalize(eye-vp3),N=normalize(vec3((n-.5)*.10,1.,(noise(vp3.zx*27.)-.5)*.10));
vec3 c=vec3(.020,.0205,.023)*(.55+.9*n)*(vec3(3.7,3.4,3.1)*max(L.y,0.)*mix(.10,1.,s)+.35);{float h;vec3 R=reflect(-V,normalize(vec3(0.,1.,0.)+(N-vec3(0.,1.,0.))*.18));vec4 e=pan(rm,vp3,R,h);c+=(e.r*vec3(.10)+e.g*MO*MO*.55+e.b*.42)*(.10+.90*pow(1.-max(dot(N,V),0.),3.))*(.35+n)*amt;}c+=(MO*MO*spec(N,V,B1,.42,.05)*5.+vec3(1.,1.1,1.25)*spec(N,V,B2,.42,.05)*2.2)*(.4+n);c+=MO*MO*.018*(1.-r);gl_FragColor=vec4(film(c)*a,a*mix(.90,.50,s));}`;
const VF = `attribute vec3 p;uniform mat4 vp;uniform vec2 ctr;varying vec3 vp3;void main(){vp3=vec3(p.x+ctr.x,0.,p.z+ctr.y);gl_Position=vp*vec4(vp3,1.);}`;
let gl, cv, PB, PO, PF, PP, PR, DB, DO, vb, ib, count, solid, cube, cyl, disk, quad, tex, shT, shF, inst, ibuf, idata, state = 0;
function program(v, f) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('FORGE shader', gl.getShaderInfoLog(o)); gl.attachShader(p, o); }); gl.linkProgram(p); const u = {}, a = {}; return { p, u: n => n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n)), a: n => n in a ? a[n] : (a[n] = gl.getAttribLocation(p, n)) }; }
function mesh(v) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 6 }; }
let soft = false;                                                            /* no graphics chip: the processor draws every dot */
function load() {
  if (state) return; state = 1; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { state = -1; document.documentElement.classList.add('no-athlete'); return; }
  const G = gl.getExtension('WEBGL_debug_renderer_info'); soft = /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(G ? G.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); state = 1; }); cv.addEventListener('webglcontextrestored', build); build();
}
/* three small pictures made on the phone: skin pores, drops of sweat, and the soft gym behind him */
function small() {
  const up = (w, h, d, wrap, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (d instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t; };
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, N = 256, dots = (n, r0, r1) => { const h = new Float32Array(N * N); for (let i = 0; i < n; i++) { const x = rnd() * N, y = rnd() * N, r = r0 + (r1 - r0) * rnd() * rnd(), a = .5 + rnd() * .5, R = Math.ceil(r); for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const px = Math.floor(x) + u, py = Math.floor(y) + v, d = Math.hypot(px - x, py - y) / r; if (d < 1) { const j = (py + N) % N * N + (px + N) % N; h[j] = Math.max(h[j], a * Math.sqrt(1 - d * d)); } } } return h; };
  const pack = (h, k, b, a) => { const o = new Uint8Array(N * N * 4), at = (x, y) => h[(y + N) % N * N + (x + N) % N]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; o[i * 4] = clamp(128 + (at(x - 1, y) - at(x + 1, y)) * k, 0, 255); o[i * 4 + 1] = clamp(128 + (at(x, y - 1) - at(x, y + 1)) * k, 0, 255); o[i * 4 + 2] = b(i, x, y) * 255; o[i * 4 + 3] = a(i) * 255; } return o; };
  const wave = (g => (x, y, f) => { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), s = t => t * t * (3 - 2 * t), q = (a, b) => g[(b % f) * 64 + a % f]; return mix(mix(q(i, j), q(i + 1, j), s(u - i)), mix(q(i, j + 1), q(i + 1, j + 1), s(u - i)), s(v - j)); })(Array.from({ length: 4096 }, rnd));
  const pore = dots(2600, 1.2, 3), bead = dots(420, 1.6, 6.5), PO2 = pack(pore, -46, (i, x, y) => wave(x, y, 9) * .55 + wave(x, y, 31) * .45, i => .5 - pore[i] * .32), DR = pack(bead, 88, i => bead[i] > 0 ? .30 + bead[i] * .70 : 0, () => 1);
  const c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 256, x = c.getContext('2d'), R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); }; R('#000', 0, 0, W, H); x.globalCompositeOperation = 'lighter';
  const wall = x.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, 'rgb(20,0,0)'); wall.addColorStop(.55, 'rgb(74,0,0)'); wall.addColorStop(1, 'rgb(38,0,0)'); R(wall, 0, 0, W, H);
  for (let i = 0; i < 4; i++) { const o = i * 256; const g = x.createRadialGradient(o + 128, 60, 4, o + 128, 60, 120); g.addColorStop(0, 'rgb(0,96,0)'); g.addColorStop(1, 'rgb(0,0,0)'); R(g, o, 0, 256, 256); R('rgb(0,40,235)', o + 40, 30, 74, 5); R('rgb(0,40,235)', o + 146, 30, 74, 5); R('rgb(30,34,0)', o + 6, 60, 52, 118); }
  x.globalCompositeOperation = 'source-over'; const dk = 'rgb(9,3,0)', md = 'rgb(120,20,0)', disc = (a, b, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  for (let i = 0; i < 4; i++) { const o = i * 256; [76, 150].forEach(a => { R(dk, o + a, 46, 9, 200); R(md, o + a + 8, 46, 1.5, 200); }); R(dk, o + 70, 44, 96, 8); R(md, o + 40, 112, 156, 2.5); disc(o + 50, 113, 25, dk); disc(o + 188, 113, 25, dk); disc(o + 50, 113, 19, 'rgb(16,46,0)'); disc(o + 188, 113, 19, 'rgb(16,46,0)'); disc(o + 50, 113, 14, dk); disc(o + 188, 113, 14, dk);
    [168, 196, 224].forEach((y, r) => { R('rgb(26,4,0)', o + 196, y + 8, 116, 5); for (let k = 0; k < 6; k++) { const a = o + 204 + k * 18, z = 6 + r; [0, W].forEach(w => { disc(a - w, y + 2, z, dk); disc(a + 8 - w, y + 2, z, 'rgb(34,8,0)'); }); } }); }
  const b = document.createElement('canvas'); b.width = 256; b.height = 64; const y = b.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 512, 128); y.clearRect(0, 0, 256, 64); y.drawImage(c, 0, 0, 256, 64); y.globalAlpha = .5; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, d]) => y.drawImage(b, a, d));
  return [up(N, N, PO2, gl.REPEAT, true), up(N, N, DR, gl.REPEAT, true), up(256, 64, b, gl.CLAMP_TO_EDGE, false)];
}
let raw = null; const SZ = 1024;
function build() {
  const img = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `athlete-${n}.webp`; });
  (raw ? Promise.resolve(raw) : Promise.all([fetch('athlete.bin').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }), img('skin'), img('norm'), img('kit')])).then(all => {
    raw = all; const buf = all[0], [nv, ni, ns] = new Uint32Array(buf, 0, 3); count = ni; solid = ns; PB = program(VS, FS); PO = program(VS2, FG); PR = program(VR, FR); DB = program(VS, FD); DO = program(VS2, FO); inst = gl.getExtension('ANGLE_instanced_arrays'); ibuf = gl.createBuffer(); idata = new Float32Array(16 * 400); PF = program(VF, FF); PP = program(VS, FP);
    vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 16, nv * 24), gl.STATIC_DRAW); ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, 16 + nv * 24, ni * 2), gl.STATIC_DRAW);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); tex = all.slice(1).map(i => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; });
    shT = null; if (gl.getExtension('WEBGL_depth_texture')) { const mk = (f, t) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, f, SZ, SZ, 0, f, t, null); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b)); return x; };
      const c0 = mk(gl.RGBA, gl.UNSIGNED_BYTE); shT = mk(gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) shT = null; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    const c = []; [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, d]) => [-1, 1].forEach(s => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { const P = [0, 0, 0], N = [0, 0, 0]; P[a] = s * .5; P[b] = u * .5; P[d] = v * .5; N[a] = s; c.push(...P, ...N); }))); cube = mesh(c);
    const y = [], M = 32; for (let i = 0; i < M; i++) { const a = i / M * 6.28319, b = (i + 1) / M * 6.28319, A = [C(a), S(a)], B = [C(b), S(b)]; [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]].forEach(([q, h]) => y.push(q[0], h, q[1], q[0], 0, q[1])); [0, 1].forEach(h => [[0, 0], A, B].forEach(q => y.push(q[0], h, q[1], 0, h ? 1 : -1, 0))); } cyl = mesh(y);
    /* a plate turned on a lathe: hub, dished face, raised rim, rounded edge */
    const pl = [], pf = [[0, 1.12], [.24, 1.12], [.25, .94], [.33, .78], [.70, .74], [.735, .98], [.90, 1], [.965, .97], [1, .84]].map(([r, h]) => [r, .5 + h / 2]), all2 = [...pf, ...pf.map(([r, h]) => [r, 1 - h]).reverse()], Q = 44;
    for (let i = 0; i < Q; i++) { const a = i / Q * 6.28319, b = (i + 1) / Q * 6.28319; for (let j = 0; j < all2.length - 1; j++) { const [r0, h0] = all2[j], [r1, h1] = all2[j + 1], nr = (h0 - h1) * .18, ny = r1 - r0, l = Math.hypot(nr, ny) || 1, v = (t, r, h) => [C(t) * r, h, S(t) * r, C(t) * nr / l, ny / l, S(t) * nr / l]; pl.push(...v(a, r0, h0), ...v(b, r0, h0), ...v(b, r1, h1), ...v(a, r0, h0), ...v(b, r1, h1), ...v(a, r1, h1)); } } disk = mesh(pl);
    tex.push(...small());
    quad = mesh([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0]); state = 2;
  }).catch(e => { console.warn('FORGE athlete', e); state = -1; document.documentElement.classList.add('no-athlete'); });
}
const MAT = c => c === DARK ? 0 : c === STEEL ? 1 : c === IRON ? 2 : c === PAD ? 3 : c === ROPE ? 5 : 6;
const DARK = [.16, .165, .19], PAD = [.22, .23, .27], STEEL = [.72, .74, .79], IRON = [.10, .10, .115], ROPE = [.55, .5, .42];

/* real plates, in body heights: a 20 kg plate is 45 cm across on a man 1.75 m tall */
const PLATE = [[25, .1286, .030], [20, .1286, .026], [15, .113, .024], [10, .093, .022], [5, .076, .017], [2.5, .061, .013], [1.25, .049, .010]];
const split = w => { const o = []; PLATE.forEach(([k]) => { while (w >= k - .01 && o.length < 9) { o.push(k); w -= k; } }); return o; };
/* the rack a barbell starts from: over a bench, or a step in front of a man who stands */
function rackOf(mv, ex) {
  const it = mv.item === 'auto' ? ex.bar ? 'bar' : 'db' : mv.item; if (it !== 'bar' && it !== 'barBack') return null; if (mv.bench) return { at: [-.215, .612], dx: 0 };
  const X = skeleton(mv, mv.a.u != null ? 1 : 0).X, c = it === 'barBack' ? onBack(X) : mul(add(X.gr[0], X.gr[1]), .5); return { at: [c[0] + .15, c[1]], dx: .15 };
}
function gear(mv, X, fr, ex, K, free, load, bend) {
  const out = [], fx = fr.first.X, lx = fr.last.X, kgs = load && load.w || 0, side = !kgs ? [20, 10] : load.out || split(Math.max(0, kgs - (load.bar || 0)) / 2), px = free ? X : fx;
  const rod = (a, b, r, c) => { const d = sub(b, a), y = unit(d), x = inPlane(Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], y), z = cross(x, y); out.push([cyl, mul(x, r), d, mul(z, r), a, c]); };
  const box = (c, sx, sy, sz, col, ux, uy) => { ux = ux || [1, 0, 0]; uy = uy || [0, 1, 0]; out.push([cube, mul(ux, sx), mul(uy, sy), mul(cross(ux, uy), sz), c, col]); };
  const disc = (c, ax, r, w, col) => rod(sub(c, mul(ax, w / 2)), add(c, mul(ax, w / 2)), r, col);
  const plate = (c, ax, k) => { const [, r, w] = PLATE.find(p => p[0] === k) || PLATE[1], x = inPlane(Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0], ax); out.push([disk, mul(x, r), mul(ax, w), mul(cross(x, ax), r), sub(c, mul(ax, w / 2)), K, 4]); return w; };
  /* a loaded bar: every plate on it is a plate you would pick up */
  const loaded = (c, half, z0, r, list) => { const sag = (bend || 0) * .017, at = z => add(c, [0, -sag * Math.pow(Math.max(0, Math.abs(z) - .10) / .4, 2), z]); let z1 = half; [-1, 1].forEach(s => { let z = z0; const tip = unit([0, -sag * 5 * s, 1]); list.forEach(k => { const w = (PLATE.find(p => p[0] === k) || PLATE[1])[2]; plate(at(s * (z + w / 2)), tip, k); z += w + .002; }); disc(at(s * (z + .008)), tip, .021, .014, STEEL); z1 = Math.max(z1, z + .03); }); [-1, 1].forEach(s => { rod(at(s * (z0 - .014)), at(s * z1), r * 1.75, STEEL); disc(at(s * (z0 - .010)), [0, 0, 1], r * 2.7, .012, STEEL); }); if (sag > .001) { const q = [-z0, -z0 * .72, -z0 * .4, z0 * .4, z0 * .72, z0]; for (let i = 0; i < 5; i++) rod(at(q[i]), at(q[i + 1]), r, STEEL); } else rod(add(c, [0, 0, -z0]), add(c, [0, 0, z0]), r, STEEL); };
  const plates = c => loaded(c, .52, .362, .0078, side);
  const z = kgs ? clamp(Math.cbrt(kgs / 16), .70, 1.55) : 1, bell = (c, ax) => { const v = mul(ax, .042); rod(sub(c, v), add(c, v), .0085, STEEL); [-1, 1].forEach(s => { const e = add(c, mul(ax, s * (.036 + .020 * z))); disc(e, ax, .036 * z, .040 * z, IRON); disc(e, ax, .0365 * z, .010, K); }); };
  const mid = mul(add(X.gr[0], X.gr[1]), .5);
  const cable = (from, to) => { rod(from, to, .0028, [.8, .82, .86]); };
  /* a weight stack: the pinned part rises exactly as far as the cable is pulled */
  const stack = (c, ax, up, h) => { const sv = cross(ax, [0, 1, 0]), n = 12, on = clamp(Math.round(kgs ? kgs / 7.5 : 5), 1, n), top = h - .06, rise = clamp(up, 0, top - .05 - n * .030); for (let i = 0; i < n; i++) box([c[0], .055 + i * .030 + (i >= n - on ? rise : 0), c[2]], .052, .026, .135, i === n - on ? K : IRON, ax); [-1, 1].forEach(s => rod(add([c[0], .02, c[2]], mul(sv, s * .045)), add([c[0], top, c[2]], mul(sv, s * .045)), .005, STEEL)); rod([c[0], .055 + n * .030 + rise, c[2]], [c[0], top, c[2]], .0028, STEEL); };
  const tower = (p, h, ax, up) => { ax = ax || [1, 0, 0]; h = h || p[1] + .07; const sv = cross(ax, [0, 1, 0]), c = add([p[0], 0, p[2]], mul(ax, .075)); [-1, 1].forEach(s => box(add([c[0], h / 2, c[2]], mul(sv, s * .088)), .030, h, .022, DARK, ax)); box([c[0], h - .015, c[2]], .034, .030, .2, DARK, ax); box([c[0], .008, c[2]], .20, .016, .22, DARK, ax); box([p[0] + ax[0] * .035, p[1], p[2] + ax[2] * .035], .075, .022, .020, DARK, ax); disc(p, sv, .024, .016, STEEL); stack(c, ax, up || 0, h); };
  const pull = (p, now, was) => Math.max(0, len(sub(p, now)) - len(sub(p, was))), lm = mul(add(lx.gr[0], lx.gr[1]), .5);
  if (mv.bench) { const [a, b] = mv.bench, y = fx.pel[1] - .078; box([(a + b) / 2, y, 0], b - a, .035, .16, PAD); [a + .07, b - .07].forEach(x => { box([x, y / 2, 0], .025, y, .025, DARK); box([x, .008, 0], .03, .016, .2, DARK); }); }
  if (mv.decline) { const u = lx.cu, f = lx.cf, at = (a, b) => add(add(lx.pel, mul(u, a)), mul(f, b)); box(at(.20, -.092), .034, .68, .17, PAD, f, u); [[-.06, .16], [.46, .16]].forEach(([a, w]) => { const q = at(a, -.11); box([q[0], q[1] / 2, 0], .03, q[1], .03, DARK); box([q[0], .008, 0], .035, .016, .22, DARK); }); const g = add(mid, [0, 0, 0]); rod(add(g, [0, 0, -.10]), add(g, [0, 0, .10]), .010, STEEL); const e = at(.535, -.08); rod([g[0], g[1], 0], e, .011, DARK); }
  if (mv.rest) { const h = px.pel, u = px.cu, f = px.cf, c = add(add(h, mul(u, .17)), mul(f, -.093)); box(c, .035, .38, .16, PAD, f, u); box([h[0] + .075, h[1] - .088, 0], mv.roll < 0 ? .17 : .24, .035, .17, PAD); box([h[0] + .04, (h[1] - .1) / 2, 0], .05, h[1] - .1, .05, DARK); box([h[0] + .03, .008, 0], .34, .016, .05, DARK); }
  if (mv.seat) { const h = fx.pel; box([h[0] + .02, h[1] - (mv.seat < 1 ? mv.seat : .062), 0], .22, .035, .17, PAD); box([h[0] + .01, (h[1] - .08) / 2, 0], .05, Math.max(.02, h[1] - .08), .05, DARK); }
  if (mv.foot) { const a = fx.an[0]; box([a[0] + .085, a[1] / 2, 0], .03, a[1] + .02, .05, DARK); box([(a[0] + .085 + mv.cable[0]) / 2, .012, 0], mv.cable[0] - a[0] - .085, .022, .06, DARK); }
  if (mv.foot) box([fx.an[0][0] + .055, fx.an[0][1] + .05, 0], .02, .16, .26, IRON, [C(-.5), S(-.5), 0], [-S(-.5), C(-.5), 0]);
  if (mv.pad) { const c = add(add(fx.waist, mul(fx.cu, .09)), mul(fx.cf, .092)); box(c, .035, .30, .13, PAD, fx.cf, fx.cu); box([c[0] + .02, c[1] / 2 - .02, 0], .04, c[1] - .04, .04, DARK); box([c[0], .008, 0], .3, .016, .2, DARK); }
  if (mv.pad2) { box([.045, .40, 0], .06, .13, .19, PAD, [C(.76), S(.76), 0], [-S(.76), C(.76), 0]); box([.05, .19, 0], .04, .38, .04, DARK); const a = X.an[0]; rod([a[0] - .045, a[1] + .03, -.12], [a[0] - .045, a[1] + .03, .12], .024, PAD); rod([.05, .02, 0], [a[0], a[1] - .05, 0], .012, DARK); }
  if (mv.box) { const [x, h, w, z] = mv.box, cz = z || 0; box([x + w / 2, h - .018, cz], w, .036, z ? .15 : .36, PAD); [-1, 1].forEach(s => box([x + w / 2, (h - .03) / 2, cz + s * (z ? .05 : .13)], .03, h - .03, .03, DARK)); }
  if (mv.step) box([mv.a.F[0] + .085, .016, 0], .09, .032, .26, DARK);
  if (mv.high) { const g = fx.gr[0]; rod([g[0], g[1], -.34], [g[0], g[1], .34], .010, STEEL); [-1, 1].forEach(s => box([g[0], g[1] / 2, s * .34], .03, g[1], .03, DARK)); }
  if (mv.rail) [0, 1].forEach(i => { const g = fx.gr[i]; rod([g[0] - .17, g[1], g[2]], [g[0] + .17, g[1], g[2]], .011, STEEL); box([g[0] + .16, g[1] / 2, g[2]], .025, g[1], .025, DARK); });
  if (mv.sled) { const f = mul(add(X.an[0], X.an[1]), .5), nx = [C(42 * RAD), S(42 * RAD), 0], ny = [-S(42 * RAD), C(42 * RAD), 0], at = (a, b, z) => add(add(add(f, mul(nx, a)), mul(ny, b)), [0, 0, z || 0]); box(at(.050, .03), .022, .27, .30, DARK, nx, ny); box(at(.036, .03), .008, .25, .28, PAD, nx, ny); box(at(.085, .03), .05, .05, .40, DARK, nx, ny); const L = kgs ? split(kgs / 2) : [20, 10];
    [-1, 1].forEach(s => { rod(at(.085, .03, s * .20), at(.085, .03, s * .34), .012, STEEL); let z = .222; L.forEach(k => { z += plate(at(.085, .03, s * (z + .012)), [0, 0, 1], k) + .002; }); const lo = [.06, .06, s * .185], hi = [.52, .474, s * .185]; rod(lo, hi, .012, STEEL); box([.54, .235, s * .185], .03, .47, .03, DARK); }); box([.54, .008, 0], .05, .016, .44, DARK); box([.18, .010, .0], .74, .018, .05, DARK);
    const u2 = fx.cu, f2 = fx.cf; box(add(add(fx.pel, mul(u2, .16)), mul(f2, -.09)), .035, .42, .18, PAD, f2, u2); box(add(fx.pel, [.05, -.10, 0]), .16, .035, .18, PAD, unit([1, .25, 0]), unit([-.25, 1, 0])); box([-.18, .05, 0], .30, .1, .06, DARK); }
  if (mv.knees) [0, 1].forEach(i => { const s = i ? -1 : 1, c = add(X.kn[i], [-.02, 0, -s * .055 * mv.knees]); box(c, .10, .07, .026, PAD); rod(add(c, [-.02, -.02, 0]), [fx.pel[0] + .06, fx.pel[1] - .115, s * .05], .011, DARK); }); if (mv.knees) tower([fx.pel[0] - .20, .60, -.34], .74, [0, 0, -1], Math.abs(X.kn[0][2] - lx.kn[0][2]) * 1.1);
  if (mv.kneepad) { const c = mul(add(X.kn[0], X.kn[1]), .5); box([c[0] - .015, c[1] + .055, 0], .09, .035, .26, PAD); const e = [c[0] + .20, c[1] + .055, 0], P = [c[0] + .30, .05, 0]; rod([c[0] - .015, c[1] + .07, 0], e, .012, DARK); rod(e, P, .012, DARK); box([P[0] - .16, .016, 0], .36, .03, .06, DARK); rod(add(e, [0, 0, -.13]), add(e, [0, 0, .13]), .009, STEEL); const L = kgs ? split(kgs / 2) : [10]; [-1, 1].forEach(s => { let z = .03; L.forEach(k => { z += plate(add(e, [0, 0, s * (z + .012)]), [0, 0, 1], k) + .002; }); }); }
  if (mv.yoke) { [0, 1].forEach(i => { const p = X.sh[i]; box([p[0] + .01, p[1] + .055, p[2]], .12, .032, .075, PAD); rod([p[0] + .06, p[1] + .055, p[2]], [p[0] + .24, p[1] + .055, p[2]], .012, DARK); }); tower([X.sh[0][0] + .25, .95, 0], 1.04, [1, 0, 0], X.sh[0][1] - lx.sh[0][1]); }
  if (mv.roll) { const c = mul(add(X.an[0], X.an[1]), .5), s = X.shin[0], n = cross([0, 0, 1], s), p = add(add(c, mul(s, .035)), mul(n, mv.roll * -.052)); rod(add(p, [0, 0, -.13]), add(p, [0, 0, .13]), .028, PAD);
    /* the lever turns about his knee, the way the machine is built */
    const kn = mul(add(X.kn[0], X.kn[1]), .5), turn = Math.acos(clamp(dot(X.shin[0], lx.shin[0]), -1, 1)); [-1, 1].forEach(q => { const z = [0, 0, q * .148], o2 = add([kn[0], kn[1], 0], z); rod(o2, add(p, z), .011, DARK); disc(o2, [0, 0, 1], .030, .022, STEEL); disc(o2, [0, 0, 1], .019, .026, K); if (mv.rest) rod(o2, [fx.pel[0] + .06, fx.pel[1] - .105, q * .085], .012, DARK); else rod(o2, [kn[0] + .10, .02, q * .12], .012, DARK); }); rod(add(p, [0, 0, -.15]), add(p, [0, 0, .15]), .009, STEEL);
    if (mv.rest && mv.roll < 0) { const th = mix3(fx.pel, fx.kn[0], .70); rod([th[0], th[1] + .088, -.13], [th[0], th[1] + .088, .13], .030, PAD); rod([th[0], th[1] + .088, -.13], [th[0] - .02, fx.pel[1] - .10, -.13], .010, DARK); }
    tower([fx.pel[0] + (mv.rest ? -.22 : .52), .60, mv.rest ? -.30 : -.26], .74, [0, 0, -1], turn * .11); }
  if (mv.mat) box([0, -.002, 0], 1.15, .01, .36, PAD);
  if (mv.cable) { const p = [mv.cable[0], mv.cable[1], 0]; tower(p, 0, [1, 0, 0], pull(p, mid, lm)); cable(p, mid); }
  if (mv.pair) [0, 1].forEach(i => { const s = i ? -1 : 1, p = [mv.pair[0], mv.pair[1], mv.pair[2] * s * (mv.cr ? -1 : 1)]; tower(p, 1.2, [0, 0, s * (mv.cr ? -1 : 1)], pull(p, X.gr[i], lx.gr[i])); cable(p, X.gr[i]); });
  if (mv.deck) {                                                             /* pec deck: two arms swing from pivots above his shoulders, handles hang down to his hands */
    const d = mv.deck, y = .86, c = fx.sh[0][0], bx = c - d * (d < 0 ? .43 : .30); box([bx, .47, 0], .06, .94, .10, DARK); box([bx, .008, 0], .14, .016, .46, DARK); box([(bx + c) / 2, y + .035, 0], Math.abs(bx - c) + .06, .035, .07, DARK); box([c, y + .035, 0], .05, .035, .27, DARK);
    { const g = X.gr[0], w = lx.gr[0], a = v => Math.atan2(v[0] - c, v[2] - .108); stack([bx - d * .085, 0, 0], [1, 0, 0], Math.abs(a(g) - a(w)) * .13, .94); }
    [0, 1].forEach(i => { const s = i ? -1 : 1, g = X.gr[i], p = [c, y, s * .108], top = [g[0], y, g[2]]; disc([c, y + .01, s * .108], [0, 1, 0], .034, .05, STEEL); rod(p, top, .014, DARK); disc(top, [0, 1, 0], .018, .034, K); rod(top, add(g, [0, .05, 0]), .011, DARK); rod(add(g, [0, .055, 0]), add(g, [0, -.055, 0]), .013, PAD); });
  }
  if (mv.side) { const p = [.1, mv.side, -.62]; tower(p, 1.1, [0, 0, -1], pull(p, mid, lm)); cable(p, mid); rod(add(mid, [-.0, -.03, 0]), add(mid, [0, .03, 0]), .008, STEEL); }
  if (mv.low3) { const p = [mv.low3, .07, -.46]; tower(p, 1.1, [0, 0, -1], pull(p, X.gr[0], lx.gr[0])); cable(p, X.gr[0]); }
  if (mv.low) { if (/dumbbell|\bDB\b/i.test(ex.name)) { const u = unit(sub(mid, mul(add(X.el[0], X.el[1]), .5))); bell(add(mid, mul(u, .03)), u); } else { const p = [-.44, .08, 0]; tower(p, 1.1, [-1, 0, 0], pull(p, mid, lm)); cable(p, mid); [0, 1].forEach(i => rod(mid, X.gr[i], .009, ROPE)); } }
  let it = mv.item; if (it === 'auto') it = ex.bar ? 'bar' : 'db';
  if (it === 'bar') plates(mid); if (it === 'barBack') plates(onBack(X)); if (it === 'barHip') plates(add(X.pel, mul(X.pf, .085)));
  { const rk = rackOf(mv, ex); if (rk) { const [x, y] = rk.at; [-1, 1].forEach(s => { const u = x + (mv.bench ? -.036 : .036); box([u, (y + .07) / 2, s * .30], .030, y + .07, .026, DARK); box([u, .008, s * .30], .26, .016, .035, DARK); box([x + (mv.bench ? .004 : -.004), y - .016, s * .30], .058, .012, .022, STEEL); box([x + (mv.bench ? .030 : -.030), y - .003, s * .30], .006, .030, .022, STEEL); }); box([x + (mv.bench ? -.036 : .036), mv.bench ? .10 : .05, 0], .022, .03, .60, DARK); } }
  if (it === 'ez') loaded(mid, .33, .232, .0075, kgs ? side : [10]);
  if ((mv.high || mv.rail) && kgs) { const L = split(kgs), c = add(X.pel, [.075, -.17, 0]); let x = 0; L.forEach(k => { x += plate(add(c, [x, 0, 0]), [1, 0, 0], k) + .002; }); [-1, 1].forEach(s => rod(add(X.pel, [.05, .03, s * .07]), add(c, [0, .02, 0]), .0045, STEEL)); }
  if (it === 'db') { bell(X.gr[0], X.ax[0]); bell(X.gr[1], X.ax[1]); } if (it === 'dbOne') bell(X.gr[0], X.ax[0]); if (it === 'dbFar') bell(X.gr[1], X.ax[1]);
  if (it === 'goblet') { const c = add(mid, [.012, -.02, 0]); rod(add(c, [0, -.05, 0]), add(c, [0, .05, 0]), .010, STEEL); [-1, 1].forEach(s => { disc(add(c, [0, s * .055, 0]), [0, 1, 0], .042, .045, IRON); disc(add(c, [0, s * .055, 0]), [0, 1, 0], .0425, .012, K); }); }
  if (it === 'handles') [0, 1].forEach(i => { const g = X.gr[i], s = i ? -1 : 1; rod(add(g, [0, 0, -s * .04]), add(g, [0, 0, s * .05]), .011, STEEL); const e = add(g, [0, 0, s * .05]), P = [-.248, .672, s * .22]; rod(e, P, .015, DARK); disc(P, [0, 0, 1], .030, .024, STEEL); box([P[0], P[1] / 2, P[2]], .03, P[1], .03, DARK); if (!i) { rod(P, [P[0], P[1], -.22], .012, DARK); box([P[0], .008, 0], .05, .016, .5, DARK); tower([-.26, .62, -.36], .74, [0, 0, -1], (g[1] - lx.gr[0][1]) * .8); } });
  if (it === 'cableBar') rod(add(mid, [0, 0, -(mv.g + .05)]), add(mid, [0, 0, mv.g + .05]), .009, STEEL);
  if (it === 'vBar') { const top = add(mid, mul(unit(sub([mv.cable[0], mv.cable[1], 0], mid)), .06)); [0, 1].forEach(i => { const s = i ? 1 : -1, g = X.gr[i], n = add(g, [0, .008, -s * .042]); rod(n, add(g, [0, -.008, s * .048]), .0105, STEEL); rod(top, n, .0085, STEEL); }); }
  if (it === 'grip') { rod(add(mid, [0, 0, -.04]), add(mid, [0, 0, .04]), .009, STEEL); }
  if (it === 'dgrip') (mv.one ? [0] : [0, 1]).forEach(i => rod(sub(X.gr[i], mul(X.ax[i], .035)), add(X.gr[i], mul(X.ax[i], .035)), .0085, STEEL));
  if (it === 'rope') [0, 1].forEach(i => rod(add(mid, mul(unit(sub([mv.cable[0], mv.cable[1], 0], mid)), .06)), X.gr[i], .009, ROPE));
  if (it === 'plateFront' || it === 'plateBack') { const f = it === 'plateFront' ? 1 : -1, z = (mv.big || 1) * (kgs ? clamp(Math.sqrt(kgs / 5), .8, 1.5) : 1), c0 = add(X.head, mul(X.hf, f * .066)), c = X.plate == null ? c0 : mix3(add(mid, mul(X.cf, .03)), c0, X.plate); disc(add(c, mul(X.hu, .02)), X.hf, .062 * z, .018 * z, IRON); disc(add(c, mul(X.hu, .02)), X.hf, .052 * z, .021 * z, K); disc(add(c, mul(X.hu, .02)), X.hf, .040 * z, .022 * z, IRON); }
  if (X.bottle) { const { at, up } = X.bottle, c = sub(at, mul(up, .035)); rod(c, add(c, mul(up, .085)), .0195, K); rod(add(c, mul(up, .085)), add(c, mul(up, .098)), .0125, DARK); rod(add(c, mul(up, .028)), add(c, mul(up, .050)), .0200, IRON); }
  return out;
}

/* how short each muscle is right now, 0 stretched to 1 fully shortened, read from the joints */
const HOLDS = { bar: .0078, ez: .0075, db: .0085, dbOne: .0085, dbFar: .0085, handles: .011, cableBar: .009, vBar: .0105, grip: .009, dgrip: .0085, rope: .009 };
function flexOf(sk, i) {
  const R = sk.R, o = 3 + i * 7, s = i ? -1 : 1, up = R[1][1], front = R[1][0], arm = mul(R[o + 1][1], -1), turn = (a, b, m) => clamp(Math.acos(clamp(dot(a, b), -1, 1)) / (m * RAD), 0, 1), elbow = turn(R[o + 1][1], R[o + 2][1], 135), raise = clamp((1 + dot(arm, up)) / 1.3, 0, 1), fwd = dot(arm, front), inn = -arm[2] * s, knee = turn(R[o + 4][1], R[o + 5][1], 115), hip = turn(R[o + 4][1], R[0][1], 105), toe = clamp(.35 - dot(R[o + 6][0], R[o + 5][1]) * 1.3, 0, 1), curl = clamp(.35 + turn(up, R[0][1], 40), 0, 1);
  return { chest: clamp(.30 + fwd * .45 + inn * .75, 0, 1), back: clamp(.62 - fwd * .55 - raise * .55, 0, 1), traps: clamp(.3 + raise * .5, 0, 1), delts: clamp(.15 + raise * 1.1, 0, 1), biceps: elbow, triceps: 1 - elbow, forearms: .45 + elbow * .4, core: curl, obliques: curl, quads: 1 - knee, hams: clamp(knee * .65 + (1 - hip) * .4, 0, 1), adductors: .5, glutes: 1 - hip, calves: toe };
}

/* ───────── camera ───────── */
function camera(yaw, pitch, ctr, dist, asp, fov) {
  const e = add(ctr, [C(yaw) * C(pitch) * dist, S(pitch) * dist, S(yaw) * C(pitch) * dist]); if (e[1] < .06) e[1] = .06; const f = unit(sub(ctr, e)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), t = 1 / Math.tan(fov / 2), n = .1, F = 12;
  const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1], P = [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, 2 * F * n / (n - F), 0], M = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) M[c * 4 + i] += P[k * 4 + i] * V[c * 4 + k]; return { M, e, f, r: mul(r, asp / t), u: mul(u, 1 / t) };
}
const cache = new Map();
/* orthographic view from the light, for shadows */
function sunView(l, c, r) { const f = mul(l, -1), x = unit(cross(f, [0, 1, 0])), u = cross(x, f), k = 1 / r, d = r * 2; return new Float32Array([x[0] * k, u[0] * k, f[0] / d, 0, x[1] * k, u[1] * k, f[1] / d, 0, x[2] * k, u[2] * k, f[2] / d, 0, -dot(x, c) * k, -dot(u, c) * k, -dot(f, c) / d, 1]); }
function frameOf(mv) { let f = cache.get(mv); if (f) return f; const lo = [9, 0, 9], hi = [-9, -9, -9]; [0, .5, 1].forEach(k => { const X = skeleton(mv, k).X, pts = [add(X.head, mul(X.hu, .06)), X.pel, ...X.wr, ...X.el, ...X.kn, ...X.an, ...X.toe.map((t, i) => add(X.an[i], mul(t, .09)))]; pts.forEach(p => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v - .045); hi[i] = Math.max(hi[i], v + .045); })); }); lo[1] = -.02; if (mv.cable) hi[0] = Math.max(hi[0], mv.cable[0] + .12); if (mv.deck) hi[1] = .93; if (/^bar/.test(mv.item || '') || mv.sled) hi[1] += mv.item === 'barHip' ? .10 : .07; f = { lo, hi, ctr: mul(add(lo, hi), .5), first: skeleton(mv, 0), last: skeleton(mv, 1) }; cache.set(mv, f); return f; }
/* right and wrong side by side share one frame, so the difference is him and not the camera */
const pairs = new Map();
function pairFrame(n) { let f = pairs.get(n); if (f) return f; const g = frameOf(moveFor(n)), w = wrong(n) && frameOf(wrong(n)); f = g; if (w) { const lo = g.lo.map((v, i) => Math.min(v, w.lo[i])), hi = g.hi.map((v, i) => Math.max(v, w.hi[i])); f = { lo, hi, ctr: mul(add(lo, hi), .5), first: g.first, last: g.last }; } pairs.set(n, f); return f; }
const GROUP = ['none', 'chest', 'back', 'traps', 'delts', 'biceps', 'triceps', 'forearms', 'core', 'obliques', 'quads', 'hams', 'adductors', 'glutes', 'calves'], bones = new Float32Array(204), mus = new Float32Array(60);

/* the line the bar, the hands or the feet draw through one rep */
function track(mv, X, side, ex, near) {
  const mid = mul(add(X.gr[0], X.gr[1]), .5), it = mv.item === 'auto' ? ex.bar ? 'bar' : 'db' : mv.item, end = z => [[mid[0], mid[1], z * near]], m = side && (mv.alt || mv.alt2) ? 1 : 0;
  if (mv.walk) return []; if (it === 'bar') return end(.53); if (it === 'ez') return end(.34); if (it === 'cableBar') return end(mv.g + .05);
  if (it === 'barBack') { const b = onBack(X); return [[b[0], b[1], .53 * near]]; } if (it === 'barHip') { const b = add(X.pel, mul(X.pf, .085)); return [[b[0], b[1], .53 * near]]; }
  if (mv.G2 || mv.mat) return [X.gr[1 - m], X.an[m]]; if (mv.alt2) return [X.gr[0]]; if (mv.alt) return [X.gr[m]]; if (mv.one || it === 'dbOne') return [X.gr[0]]; if (it === 'dbFar') return [X.gr[1]];
  if (mv.roll || mv.sled || mv.decline || mv.bench && !it) return [X.an[0]]; if (mv.step) return [add(X.an[0], mul(X.toe[0], -.03))]; if (mv.knees) return X.kn; if (mv.high || mv.rail || mv.pad2) return [X.sh[0]]; if (/^plate/.test(it || '')) return [X.head];
  return mv.cable || mv.side || mv.low || it === 'goblet' ? [mid] : X.gr;
}
const trails = new Map(), hex = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`;
function trail(ctx, W, H, mv, o, m, ex, yaw) {
  const near = S(yaw) < 0 ? -1 : 1, id = (o.side ? 1 : 0) + (near < 0 ? 2 : 0) + (ex.bar ? 4 : 0); let T = trails.get(mv); if (!T) trails.set(mv, T = []); if (!T[id]) T[id] = Array.from({ length: 17 }, (_, i) => track(mv, skeleton(mv, i / 16, o.side).X, o.side, ex, near));
  const N = T[id][0].length; if (!N) return; const pt = v => { const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15]; return [((m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w * .5) * H]; };
  const u = Math.max(1.2, H / 260), k = clamp(o.k, 0, 1), from = o.n === 0 ? 0 : o.n === 2 ? 1 : k, was = ctx.globalAlpha; ctx.lineCap = ctx.lineJoin = 'round';
  const lone = N === 2 && !mv.alt2 && Math.abs(S(yaw)) > .72 ? near > 0 ? 0 : 1 : -1;      /* from the side, the far hand is hidden behind him */
  for (let j = 0; j < N; j++) {
    if (lone >= 0 && j !== lone) continue;
    const P = T[id].map(q => pt(q[j])), at = k => { const x = k * 16, i = Math.min(15, Math.floor(x)), f = x - i; return [mix(P[i][0], P[i + 1][0], f), mix(P[i][1], P[i + 1][1], f)]; }; let L = 0; for (let i = 1; i < 17; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L < H * .02) continue;
    const line = (a, b) => { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const q = at(mix(a, b, i / 14)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); };
    ctx.globalAlpha = was * .30; ctx.strokeStyle = '#fff'; ctx.lineWidth = u * 1.1; ctx.setLineDash([u * 1.2, u * 3.2]); line(0, 1); ctx.setLineDash([]); [0, 1].forEach(e => { const q = at(e); ctx.globalAlpha = was * .55; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], u * 1.5, 0, 7); ctx.fill(); });
    const c = hex(o.tint || o.K), q = at(k); if (from !== k) { ctx.globalAlpha = was * .95; ctx.strokeStyle = c; ctx.lineWidth = u * 2; line(from, k); } ctx.globalAlpha = was * .3; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q[0], q[1], u * 5.5, 0, 7); ctx.fill(); ctx.globalAlpha = was; ctx.beginPath(); ctx.arc(q[0], q[1], u * 2.6, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = was;
}
/* draws one frame into a 2D canvas; o = { name, k, yaw, spin, lit, K, work, pad } */
function draw(ctx, W, H, ex, o) {
  load(); if (state !== 2) return false; const good = moveFor(ex.name), bad = o.bad && wrong(ex.name), mv = bad || good, fl = bad && flawFor(ex.name), fr = o.cmp ? pairFrame(ex.name) : frameOf(good), sk = o.sk ? { J: o.sk.J.map(j => j.slice()), R: o.sk.R, X: o.sk.X } : skeleton(mv, o.k, o.side), asp = W / H;
  if (cv.width < W) cv.width = W; if (cv.height < H) cv.height = H;
  const yaw = (mv.yaw * RAD) + (o.spin || 0), pitch = mv.pitch == null ? .13 : mv.pitch, fov = .42, FR = o.wide ? { lo: fr.lo.map((v, i) => Math.min(v, o.wide.lo[i])), hi: fr.hi.map((v, i) => Math.max(v, o.wide.hi[i])) } : fr, mid3 = mul(add(FR.lo, FR.hi), .5), size = sub(FR.hi, FR.lo), wide = Math.abs(S(yaw)) * size[0] + Math.abs(C(yaw)) * size[2], tall = size[1] + .10 * (Math.abs(C(yaw)) * size[0] + Math.abs(S(yaw)) * size[2]);
  const T = Math.tan(fov / 2), pad = o.pad || 1.10, aim = [yaw - (o.spin || 0), pitch, (Math.max(tall / 2 / T, wide / 2 / T / asp) * pad + .22) * (1 - .13 * (o.push || 0)), mid3[0], mid3[1] + (o.dy || 0) * tall, mid3[2]];
  if (o.cam) { const c = o.cam; if (!c.v) c.v = aim.slice(); else { let d = aim[0] - c.v[0]; d -= Math.round(d / 6.2832) * 6.2832; const g = 1 - Math.exp(-(o.dt || 0) * 2.6); c.v[0] += d * g; for (let i = 1; i < 6; i++) c.v[i] += (aim[i] - c.v[i]) * g; } }
  const [yw, pt, dist, cx, cy, cz] = o.cam ? o.cam.v : aim, ctr = [cx, cy, cz], cam = camera(yw + (o.spin || 0), pt, ctr, dist, asp, fov);
  gl.viewport(0, cv.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND);
  const at = (P, list, stride) => { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); list.forEach(([n, s, t, norm, off]) => { const l = P.a(n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, norm, stride, off); }); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, now = calm ? 0 : performance.now() / 1000, idle = ex.name === 'idle', hard = idle ? 0 : clamp(o.work, 0, 1);
  const air = o.breath != null ? o.breath * 1.5 : S(now * (idle ? 1.5 : 2.6)) * (idle ? .8 : 1); if (hard && !calm) { const a = (S(now * 47) + S(now * 31.7)) * .00028 * hard * (1 + 7 * (o.shake || 0)); sk.J.forEach(j => { j[1] += a; }); }
  matrices(sk, bones); mus.fill(0); const idleSide = mv.one ? 1 : mv.alt ? (o.side ? 0 : 1) : -1, put = (g, v) => { const j = GROUP.indexOf(g); if (j > 0) for (let q = 0; q < 2; q++) mus[j * 4 + q] = q === idleSide ? v * .12 : v; };
  if (o.lit) for (const g in o.lit) put(g, o.lit[g]); else (ex.groups || []).forEach((g, i) => { if (i < 4) put(g, (i ? .34 : 1) * o.work); }); for (let q = 0; q < 2; q++) { const F = flexOf(sk, q); for (const g in F) mus[GROUP.indexOf(g) * 4 + 2 + q] = F[g] * (.5 + .5 * hard); } if (o.tone) for (const g in o.tone) { const j = GROUP.indexOf(g); mus[j * 4 + 2] = mus[j * 4 + 3] = o.tone[g]; } const GX = o.gx || sk.X, items = gear(mv, o.bottle ? { ...GX, bottle: o.bottle } : GX, fr, ex, o.K, fl && fl.free, o.load, o.bend);
  /* lights turn with the camera so he is always lit like a poster */
  const V = unit(sub(cam.e, ctr)), Rt = unit(cross([0, 1, 0], V)), L = unit(add(add(mul(V, .50), mul(Rt, .72)), [0, .86, 0])), B1 = unit(add(add(mul(V, -.62), mul(Rt, -.80)), [0, .30, 0])), B2 = unit(add(add(mul(V, -.70), mul(Rt, .74)), [0, .42, 0]));
  const it0 = mv.item === 'auto' ? ex.bar ? 'bar' : 'db' : mv.item, gr = mv.deck ? .013 : mv.rail ? .011 : mv.high ? .010 : mv.low && !HOLDS[it0] ? .009 : HOLDS[it0] || 0, hq = o.held == null ? 1 : o.held, grip = [mv.item === 'dbFar' ? 0 : gr * hq, o.bottle && o.bottle.up && o.sk && o.drink ? .0195 : mv.one || mv.item === 'dbOne' ? 0 : gr * hq], MO = o.mood || (Math.max(...o.K) - Math.min(...o.K) < .12 ? [1, .60, .28] : o.K), mir = o.mirror == null ? 1 : o.mirror, room = o.room ? o.room === true ? 1 : o.room : 0;
  const rad = .5 * len(size) + .16, sun = sunView(L, [mid3[0], mid3[1], mid3[2] * .5], rad), heat = o.lit ? 1 : 0;
  const F4 = Array.isArray(o.fat) ? o.fat : [o.fat || 0, o.fat || 0, o.fat || 0, o.fat || 0]; let pale = false, hairy = 0;
  const common = (P, M, flip) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('vp'), false, M); gl.uniformMatrix4fv(P.u('sm'), false, sun); gl.uniform1f(P.u('flip'), flip); gl.uniform1f(P.u('heat'), heat); gl.uniform1f(P.u('map'), o.map || pale ? 1 : 0); gl.uniform1f(P.u('fat'), F4[0]); gl.uniform3f(P.u('shp'), F4[1], F4[2], F4[3]); gl.uniform1f(P.u('ghost'), hairy); gl.uniform1f(P.u('grow'), o.tone ? 1 : 0); gl.uniform1f(P.u('glow'), o.tint && !heat ? (o.glow == null ? .62 : o.glow) * (o.lift == null ? 1 : o.lift) : 0); gl.uniform3fv(P.u('PC'), o.tint || o.K); gl.uniform1f(P.u('sel'), o.sel ? GROUP.indexOf(o.sel) : -9); gl.uniform1f(P.u('beat'), now % 1000); gl.uniform1f(P.u('hasS'), shT ? 1 : 0); gl.uniform1f(P.u('taps'), o.taps || 12); gl.uniform1f(P.u('sweat'), o.sweat || 0); gl.uniform1f(P.u('amt'), room); gl.uniform1f(P.u('tm'), now % 1000); [['det', 4], ['drop', 5], ['rm', 6]].forEach(([n, i]) => gl.uniform1i(P.u(n), i)); [['eye', cam.e], ['MO', MO], ['K', o.K], ['K2', o.K2 || o.K], ['L', L], ['B1', B1], ['B2', B2]].forEach(([n, v]) => gl.uniform3fv(P.u(n), v)); ['skin', 'norm', 'kit', 'sh'].forEach((n, i) => gl.uniform1i(P.u(n), i)); };
  const body = (P, M, flip, from, n) => { common(P, M, flip); gl.uniform4fv(P.u('bn'), bones); gl.uniform4fv(P.u('mus'), mus); gl.uniform1f(P.u('work'), heat ? 0 : hard); gl.uniform1f(P.u('air'), air); gl.uniform2fv(P.u('grip'), grip); gl.bindBuffer(gl.ARRAY_BUFFER, vb); at(P, [['p', 3, gl.SHORT, true, 0], ['gm', 2, gl.UNSIGNED_BYTE, false, 6], ['n', 3, gl.BYTE, true, 8], ['ao', 1, gl.UNSIGNED_BYTE, true, 11], ['b', 4, gl.UNSIGNED_BYTE, false, 12], ['w', 4, gl.UNSIGNED_BYTE, true, 16], ['uv', 2, gl.UNSIGNED_SHORT, true, 20]], 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2); };
  /* every box, tube and plate goes up once a frame, then each shape is a single draw */
  let sets; const pack = items => { sets = [cube, cyl, disk].map(m => ({ m, l: items.filter(t => t[0] === m) })).filter(q => q.l.length); let k = 0; if (items.length * 16 > idata.length) idata = new Float32Array(items.length * 32); sets.forEach(q => { q.at = k; q.l.forEach(([, x, y, z, p, c, mt]) => { for (let i = 0; i < 3; i++) { idata[k++] = x[i]; idata[k++] = y[i]; idata[k++] = z[i]; idata[k++] = p[i]; } idata[k++] = c[0]; idata[k++] = c[1]; idata[k++] = c[2]; idata[k++] = mt == null ? MAT(c) : mt; }); }); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); gl.bufferData(gl.ARRAY_BUFFER, idata.subarray(0, k), gl.DYNAMIC_DRAW); } }; pack(items);
  const props = (P, M, flip) => { common(P, M, flip); sets.forEach(q => { gl.uniform1f(P.u('kindG'), q.m === cube ? 0 : q.m === cyl ? 1 : 2); gl.bindBuffer(gl.ARRAY_BUFFER, q.m.b); at(P, [['p', 3, gl.FLOAT, false, 0], ['n', 3, gl.FLOAT, false, 12]], 24); const L4 = ['m0', 'm1', 'm2', 'ic'].map(n => P.a(n));
    if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, ibuf); L4.forEach((l, i) => { if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 64, q.at * 4 + i * 16); inst.vertexAttribDivisorANGLE(l, 1); }); inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, q.m.n, q.l.length); L4.forEach(l => { if (l >= 0) { inst.vertexAttribDivisorANGLE(l, 0); gl.disableVertexAttribArray(l); } }); }
    else q.l.forEach((_, n) => { L4.forEach((l, i) => { if (l >= 0) { const a = q.at + n * 16 + i * 4; gl.vertexAttrib4f(l, idata[a], idata[a + 1], idata[a + 2], idata[a + 3]); } }); gl.drawArrays(gl.TRIANGLES, 0, q.m.n); }); }); };
  if (o.pick) {
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); body(PP, cam.M, 1, 0, solid);
    const r = Math.round(W * .035), w = r * 2 + 1, px = new Uint8Array(w * w * 4); gl.readPixels(Math.round(o.pick[0] * W) - r, cv.height - Math.round(o.pick[1] * H) - r, w, w, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let hit = null, near = 1e9; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = px[i + 3] ? Math.round(px[i] / 17) : 0, d = (x - r) * (x - r) + (y - r) * (y - r); if (g && d < near) { near = d; hit = GROUP[g]; } } return hit;
  }
  tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + (i < 3 ? i : i + 1)); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  if (shT) { gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); body(DB, sun, 1, 0, count); props(DO, sun, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, cv.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, shT); }
  /* wet floor: his reflection, then the ground and his shadow over it */
  gl.blendFunc(gl.ONE, gl.ZERO); if (room) { gl.disable(gl.DEPTH_TEST); common(PR, cam.M, 1); [['rf', cam.f], ['rr', cam.r], ['ru', cam.u]].forEach(([n, v]) => gl.uniform3fv(PR.u(n), v)); gl.bindBuffer(gl.ARRAY_BUFFER, quad.b); at(PR, [['p', 3, gl.FLOAT, false, 0]], 24); gl.drawArrays(gl.TRIANGLES, 0, quad.n); gl.enable(gl.DEPTH_TEST); }
  if (mir > .01) { if (mir < 1) { gl.blendColor(0, 0, 0, mir); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } const hz = [-1, 1].flatMap(a => [-1, 1].map(b => { const p = [ctr[0] + a * 1.1, 0, ctr[2] + b * 1.1], w = cam.M[3] * p[0] + cam.M[11] * p[2] + cam.M[15]; return (cam.M[1] * p[0] + cam.M[9] * p[2] + cam.M[13]) / w * .5 + .5; })), top = clamp(Math.ceil(Math.max(...hz) * H), 1, H); gl.scissor(0, cv.height - H, W, top); body(PB, cam.M, -1, 0, solid); props(PO, cam.M, -1); gl.scissor(0, cv.height - H, W, H); } gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); common(PF, cam.M, 1); gl.uniform2f(PF.u('ctr'), ctr[0], 0); gl.bindBuffer(gl.ARRAY_BUFFER, quad.b); at(PF, [['p', 3, gl.FLOAT, false, 0]], 24); gl.drawArrays(gl.TRIANGLES, 0, quad.n);
  gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
  if (o.ghost && o.ghost.a > .01) {                                         /* last session, a step to his side and a little behind: depth first, so he is see-through but never shows his own insides */
    const G = o.ghost, off = clamp(dist * T * asp * .60, .34, .78), mv3 = add(mul(Rt, -off), mul(unit([V[0], 0, V[2]]), -.16)); mv3[1] = 0; const g2 = { J: G.sk.J.map(j => add(j, mv3)), R: G.sk.R, X: G.sk.X }, keep = bones.slice(), m0 = mus.slice(), gi = gear(mv, G.sk.X, fr, ex, [.55, .60, .70], false, G.load, 0).map(t => { const c = t.slice(); c[4] = add(t[4], mv3); return c; });
    matrices(g2, bones); mus.fill(0); pack(gi); pale = true; gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); body(PB, cam.M, 1, 0, solid); props(PO, cam.M, 1); gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, G.a); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); body(PB, cam.M, 1, 0, solid); gl.blendColor(0, 0, 0, G.a * .55); props(PO, cam.M, 1); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); hairy = 1 - G.a; body(PB, cam.M, 1, solid, count - solid); hairy = 0; pale = false; bones.set(keep); mus.set(m0); pack(items); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  gl.disable(gl.BLEND); body(PB, cam.M, 1, 0, solid); props(PO, cam.M, 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); body(PB, cam.M, 1, solid, count - solid);
  ctx.drawImage(cv, 0, 0, W, H, 0, 0, W, H);
  if (o.path && !(fl && !o.cmp)) trail(ctx, W, H, mv, o, cam.M, ex, yaw);
  if (fl && fl.on) {                                                        /* a pin on the joint that goes wrong, and its name */
    const X = sk.X, key = fl.on.replace(/\d/, ''), two = X[key], P = /\d/.test(fl.on) ? [two[fl.on.slice(-1) - 1]] : !Array.isArray(two[0]) ? [two] : fl.on === 'sh' || fl.on === 'an' || mv.one || mv.item === 'dbOne' ? [two[0]] : two, m = cam.M, beat = calm ? .5 : now * .9 % 1, u = W / (ctx.canvas.clientWidth || W);
    const Q = P.map(v => { const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15]; return [((m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w * .5 + .5) * W, (.5 - (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w * .5) * H]; });
    const [px, py] = Q.reduce((a, b) => b[1] < a[1] ? b : a), t = fl.quick ? 'Too fast' : fl.say || SPOT[key]; ctx.save(); ctx.font = `600 ${13 * u}px "Space Grotesk", system-ui, sans-serif`; const tw = ctx.measureText(t).width + 16 * u, th = 24 * u, right = px >= W / 2, lx = Math.max(8 * u, Math.min(W - tw - 8 * u, right ? px + 26 * u : px - 26 * u - tw)), hv = X.head, hw = hv ? m[3] * hv[0] + m[7] * hv[1] + m[11] * hv[2] + m[15] : 1, hx = hv ? ((m[0] * hv[0] + m[4] * hv[1] + m[8] * hv[2] + m[12]) / hw * .5 + .5) * W : -999, hy = hv ? (.5 - (m[1] * hv[0] + m[5] * hv[1] + m[9] * hv[2] + m[13]) / hw * .5) * H : -999, top = Math.max(8 * u, py - 58 * u), hit = hx > lx - 14 * u && hx < lx + tw + 14 * u && hy > top - 18 * u && hy < top + th + 18 * u, ly = hit ? Math.min(H - th - 8 * u, py + 34 * u) : top;   /* never over his face */
    ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1.5 * u; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(Math.max(lx + 6 * u, Math.min(lx + tw - 6 * u, px)), hit ? ly : ly + th); ctx.stroke();
    Q.forEach(([x, y]) => { ctx.globalAlpha = .8 * (1 - beat); ctx.beginPath(); ctx.arc(x, y, (5 + beat * 9) * u, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; ctx.fillStyle = '#050506'; ctx.beginPath(); ctx.arc(x, y, 6 * u, 0, 7); ctx.fill(); ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(x, y, 4 * u, 0, 7); ctx.fill(); });
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, tw, th, 6 * u); else ctx.rect(lx, ly, tw, th); ctx.fill(); ctx.fillStyle = '#1a1000'; ctx.textBaseline = 'middle'; ctx.fillText(t, lx + 8 * u, ly + th / 2 + u * .5); ctx.restore();
  }
  return true;
}
/* ───────── boxing: a guard, a light bounce, then jab, jab, cross ─────────
   Hands are aimed in the room, then turned back into his twisted chest, so a punch goes straight however far he turns. */
const GUARD = { h: [-.01, .487], t: 9, w: 24, L: [.185, .815, .055], R: [.115, .80, -.060], lq: 0, rq: 0 },
  JAB = { h: [.025, .483], t: 11, w: 40, L: [.47, .815, .012], R: [.115, .81, -.055], lq: 1, rq: 0 },
  CROSS = { h: [.045, .478], t: 14, w: -26, L: [.14, .80, .060], R: [.475, .805, -.005], lq: 0, rq: 1 };
const boxMove = p => { const wx = p.h[0] + S(p.t * RAD) * WAIST, c = C(p.w * RAD), s = S(p.w * RAD), aim = v => [wx + (v[0] - wx) * c - v[2] * s, v[1], v[2] * c + (v[0] - wx) * s], l = aim(p.L), r = aim(p.R), a = { h: p.h, t: p.t, n: 4, w: p.w, H: [l[0], l[1]], H2: [r[0], r[1]], F: [.13, .035], F2: [-.15, .052], s: .07, z2: .02 };
  return { a, b: a, g: l[2], g2: -r[2], p: [-.15, -1, .35], q: [0, -p.lq, p.lq - 1], q2: [0, -p.rq, p.rq - 1], yaw: 40 }; };
function box(t) {
  const x = t == null ? 0 : t % 4.4, hit = at => { const d = x - at; return t == null || d < 0 || d > .46 ? 0 : d < .13 ? 1 - Math.pow(1 - d / .13, 2) : d < .18 ? 1 : (1 + Math.cos((d - .18) / .28 * Math.PI)) / 2; };
  const j = Math.max(hit(.9), hit(2.5)), c = hit(2.86), p = {}; for (const k in GUARD) { const a = GUARD[k]; p[k] = Array.isArray(a) ? a.map((v, i) => v + (JAB[k][i] - v) * j + (CROSS[k][i] - v) * c) : a + (JAB[k] - a) * j + (CROSS[k] - a) * c; }
  if (t != null) { const b = Math.abs(S(t * 4.3)) * .011, r = S(t * 2.15) * .010; p.h = [p.h[0] + r, p.h[1] + b - .006]; [p.L, p.R] = [p.L, p.R].map((v, i) => [v[0] + r, v[1] + b - .006 + S(t * 4.3 + i) * .004, v[2]]); }
  const sk = solve(boxMove(p), 0), w = p.w * RAD * .85; sk.R[2] = sk.R[2].map(v => [v[0] * C(w) - v[2] * S(w), v[1], v[2] * C(w) + v[0] * S(w)]); return sk;   /* his eyes stay on the target */
}
MOVES.splice(1, 0, [/^boxing$/i, boxMove(GUARD)]); { const m = MOVES[1][1], j = boxMove(JAB); m.b = j.a; m.gb = j.g; }

window.forgeAthlete = { box, soft: () => soft,  kit: { skeleton: (mv, k, side, sway) => { SWAY = sway || 0; const s = skeleton(mv, k, side); SWAY = 0; return s; }, solve, moveFor, frameOf: (mv, ex) => ({ ...frameOf(mv), rack: rackOf(mv, ex || {}) }), add, sub, mul, dot, cross, unit, len, mix, mix3, clamp, reach, cols, inPlane, onBack, stand, IDLE: MOVES[0][1], TH, SK }, draw, load, knows: n => MOVES.some(m => m[0].test(n)), failed: () => state === -1, gap: n => { const w = wrong(n), f = flawFor(n); return w ? { d: +(apart(moveFor(n), w) * 100).toFixed(1), quick: !!f.quick, say: f.say || '', kit: !!f.m } : null; }, flaw: n => { const f = flawFor(n); return f ? { quick: !!f.quick, part: f.part || [0, 1] } : null; }, yaw: n => moveFor(n).yaw * RAD, lying: n => { const s = pairFrame(n), z = sub(s.hi, s.lo); return z[1] < z[0] * .95; }, alternates: n => !!moveFor(n).walk, sides: n => { const m = moveFor(n); return m.alt ? 1 : m.alt2 && !m.walk ? 2 : 0; }, flex: (n, k) => flexOf(skeleton(moveFor(n), k), 0), reach: n => { const m = moveFor(n); return [0, .25, .5, .75, 1].map(k => { const X = skeleton(m, k).X; return len(sub(X.wr[0], X.sh[0])) / (UA + FA); }); }, skeleton: (n, k, side) => skeleton(moveFor(n), k, side).X };
})();
