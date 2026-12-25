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
  [/incline.*press/i, { free: 1, x: { t: -24 }, a: { H: [.03, .87] }, b: { H: [.09, .62] }, on: 'waist' }],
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
  [/neck ext/i, { m: { big: 1.7 }, on: 'head' }],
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
  [/pallof/i, { a: { w: 32 }, b: { w: 16 }, on: 'waist' }],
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
function wrong(n) {
  if (wrongs.has(n)) return wrongs.get(n); const mv = moveFor(n), f = flawFor(n); let o = null;
  if (f) { o = { ...mv, ...f.m, a: { ...mv.a, ...f.x0, ...f.x, ...f.a }, b: { ...mv.b, ...f.x0, ...f.x, ...f.b } }; for (const k in o.a) if (!(k in o.b)) o.b[k] = o.a[k]; for (const k in o.b) if (!(k in o.a)) o.a[k] = Array.isArray(o.b[k]) ? o.b[k] : 0; }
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
function solve(mv, k, side, nudge) {
  const swap = !!side && (mv.alt || mv.alt2), p = poseAt(mv.a, mv.b, k), J = [], R = [], X = {};
  const tc = p.t, tp = p.t - (p.c || 0); let pel = [p.h[0], p.h[1], 0];
  if (mv.arc) p.W = arcMix(mv.a.W, mv.b.W, k); if (mv.over) p.F2 = [p.F2[0], p.F2[1] + S(k * Math.PI) * mv.over];
  if (mv.walk) { const low = [p.G, p.G2].map(g => -C(g[0] * RAD) * TH - C(g[1] * RAD) * SK); pel[1] = .037 - Math.min(...low); }
  const waist = add(pel, mul(up2(tp), WAIST)), cu = up2(tc), cf = fr2(tc);
  J[0] = pel; R[0] = [fr2(tp), up2(tp), [0, 0, 1]]; J[1] = waist; R[1] = [cf, cu, [0, 0, 1]];
  const neck = add(waist, add(mul(cu, .225), mul(cf, -.004))), lying = Math.abs(tc) > 60 && !mv.item?.match?.(/^(bar|dbFar|dbOne)$/) || mv.bench, hn = (lying ? tc : tc * .62) + (p.n || 0); J[2] = neck; R[2] = [fr2(hn), up2(hn), [0, 0, 1]];
  X.head = add(neck, mul(up2(hn), .095)); X.hf = R[2][0]; X.hu = R[2][1]; X.cf = cf; X.cu = cu; X.waist = waist; X.pel = pel; X.pf = R[0][0]; X.gr = []; X.ax = []; X.an = []; X.kn = []; X.sh = []; X.wr = []; X.el = []; X.shin = []; X.toe = [];
  [1, -1].forEach((s, i) => {
    const o = 3 + i * 7, first = (i === 0) !== !!swap, base = [add(waist, add(mul(cu, CH), mul(cf, -.004))), 0][0]; let lift = p.u || 0, sh, el, wr, xu, hinge;
    const g = mix(mv.g || .12, mv.gb || mv.g || .12, k);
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
    let q = mv.q || 'neu', Q; const flex = xf; if (mv.one && !first) q = 'neu'; if (!first && p.H2) q = [0, -1, 0];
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
const VS = `precision highp float;attribute vec3 p,n;attribute vec2 gm,uv;attribute float ao;attribute vec4 b,w;uniform vec4 bn[51];uniform mat4 vp,sm;uniform vec4 mus[15];uniform float work,air,flip,fat,sel;varying vec3 vn,vp3,vs;varying vec2 vt;varying float va,vl,vm,vg,vz,vo;
float bump(float y,float c,float s){float d=(y-c)/s;return exp(-d*d);}
void main(){va=ao;int g=int(gm.x+.5);vl=0.;vg=gm.x;vo=0.;vz=abs(gm.x-sel)<.5?w.w:0.;{vec4 q=mus[g];vl=(p.z>=0.?q.x:q.y)*w.w;}if(gm.x>9.5)vo=vl;
vec3 r=p*1.0922433;r+=n*vl*work*.0032;float rib=smoothstep(.64,.72,r.y)*smoothstep(.82,.76,r.y)*step(abs(r.z),.12);r+=vec3(n.x,.15,n.z)*rib*air*.0034;
/* body fat: mostly belly and flanks, then chest, hips, thighs, arms and face. It follows the bones like everything else. */
vec3 n0=n;if(fat>0.){float az=abs(r.z),tr=smoothstep(.165,.118,az)*step(.44,r.y),fr=smoothstep(-.35,.75,n.x),be=bump(r.y,.605,.088),fl=bump(r.y,.60,.07)*smoothstep(.3,.9,abs(n.z)),ch=bump(r.y,.745,.045),hi=bump(r.y,.50,.07),th=bump(r.y,.40,.12)*(1.-tr),ar=smoothstep(.125,.18,az)*step(.50,r.y),fa=bump(r.y,.885,.035)*smoothstep(.10,.06,az);
float d=tr*(be*(.011+.037*fr)+fl*.014+ch*(.003+.009*fr)+hi*.010)+th*.009*step(r.y,.52)+ar*.0065+fa*.0055;r+=n*d*fat;
float soft=tr*bump(r.y,.60,.105)*fat;n0=normalize(mix(n,normalize(vec3((r.x+.03)*1.1,n.y*.4,r.z*.8)),soft*.86*smoothstep(-.2,.4,n.x)));va=mix(ao,1.,soft*.75);
float slope=tr*fr*be*.037*(-2.)*(r.y-.605)/(.088*.088);n0=normalize(n0-vec3(0.,slope*fat*.75,0.));r.y-=tr*be*fr*.006*fat;}
vec4 q=vec4(r,1.),m=vec4(0.);vec3 N=vec3(0.);for(int i=0;i<3;i++){float wt=i==0?w.x:i==1?w.y:w.z;if(wt<=0.)continue;int k=int((i==0?b.x:i==1?b.y:b.z)+.5)*3;vec4 r0=bn[k],r1=bn[k+1],r2=bn[k+2];m.xyz+=wt*vec3(dot(r0,q),dot(r1,q),dot(r2,q));N+=wt*vec3(dot(r0.xyz,n0),dot(r1.xyz,n0),dot(r2.xyz,n0));}
vn=N;vp3=m.xyz;vt=uv;vm=gm.y;vec4 s=sm*vec4(vp3+normalize(N)*.0035,1.);vs=s.xyz*.5+.5;vec3 P=vp3;P.y*=flip;gl_Position=vp*vec4(P,1.);}`;
const VS2 = `precision highp float;attribute vec3 p,n;uniform mat4 vp,sm;uniform vec4 m0,m1,m2;uniform float flip;varying vec3 vn,vp3,vs;varying vec2 vt;varying float va,vl,vm,vg,vz,vo;
void main(){vec4 q=vec4(p,1.);vp3=vec3(dot(m0,q),dot(m1,q),dot(m2,q));vec3 s=vec3(dot(vec3(m0.x,m1.x,m2.x),vec3(m0.x,m1.x,m2.x)),dot(vec3(m0.y,m1.y,m2.y),vec3(m0.y,m1.y,m2.y)),dot(vec3(m0.z,m1.z,m2.z),vec3(m0.z,m1.z,m2.z)));vec3 nn=n/s;vn=vec3(dot(m0.xyz,nn),dot(m1.xyz,nn),dot(m2.xyz,nn));va=1.;vl=0.;vg=0.;vz=0.;vo=0.;vm=9.;vt=p.xy;vec4 z=sm*vec4(vp3+normalize(vn)*.003,1.);vs=z.xyz*.5+.5;vec3 P=vp3;P.y*=flip;gl_Position=vp*vec4(P,1.);}`;
const LIGHT = `uniform vec3 eye,K,L,B1,B2;uniform sampler2D sh;uniform float hasS;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
float shade(vec3 s,float r){if(hasS<.5||s.x<.01||s.x>.99||s.y<.01||s.y>.99)return 1.;float a=hash(gl_FragCoord.xy)*6.283,o=0.,g=0.,n=0.;for(int i=0;i<6;i++){float k=float(i),t=a+k*2.399963,z=texture2D(sh,s.xy+vec2(cos(t),sin(t))*sqrt((k+.5)/6.)*.022).r;if(z<s.z-.004){g+=s.z-z;n+=1.;}}if(n>0.)r=clamp(r+(g/n-.012)*.75,r,.034);for(int i=0;i<16;i++){float k=float(i),t=a+k*2.399963;vec2 d=vec2(cos(t),sin(t))*sqrt((k+.5)/16.)*r;o+=step(s.z-.0016-r*.06,texture2D(sh,s.xy+d).r);}return o/16.;}
vec3 film(vec3 c){c*=.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float ggx(float nh,float r){float a=r*r,d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
float spec(vec3 N,vec3 V,vec3 l,float r,float f0){vec3 H=normalize(l+V);float nl=max(dot(N,l),0.),nv=max(dot(N,V),.06),k=(r+1.)*(r+1.)*.125,f=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);return ggx(max(dot(N,H),0.),r)*f*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}`;
const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;varying vec3 vn,vp3,vs;varying vec2 vt;varying float va,vl,vm,vg,vz,vo;uniform vec3 col,K2;uniform sampler2D skin,norm,kit;uniform float flip,heat,map,fat,beat,glow;uniform vec3 PC;` + LIGHT + `
void main(){float m=floor(vm+.5);if(flip<0.&&vp3.y>.34)discard;
vec3 HK=mix(K,K2,clamp(vo/max(vl,.001),0.,1.));HK*=HK;float hot=heat*mix(vl,vl*sqrt(max(vl,0.)),map);if(glow>0.){HK=PC*PC;hot=vl*glow;hot=1.-pow(1.-min(hot,.98),1.35);}
vec3 N=normalize(vn),V=normalize(eye-vp3),alb=col*col,f=vec3(0.);float ro=.5,f0=.04,ao=va,al=1.,sss=0.,metal=0.;
if(m<.5){vec4 c=texture2D(skin,vt);alb=pow(c.rgb,vec3(2.2));alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.80)*vec3(.98,.95,1.);vec3 t=texture2D(norm,vt).xyz*2.-1.;t.xy*=mix(1.25,.22,clamp(fat,0.,1.));vec3 p1=dFdx(vp3),p2=dFdy(vp3);vec2 u1=dFdx(vt),u2=dFdy(vt);vec3 a2=cross(p2,N),a1=cross(N,p1),T=a2*u1.x+a1*u2.x,B=a2*u1.y+a1*u2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));N=normalize(T*iv*t.x+B*iv*t.y+N*t.z);
 float dark=smoothstep(.02,.10,dot(alb,vec3(.33)));sss=dark;float wet=noise(vt*46.)*.6+noise(vt*130.)*.4;ro=mix(.66,mix(.56,.40,smoothstep(.45,.78,wet)),dark);f0=.036;alb=mix(alb,alb*vec3(1.22,.80,.74),vl*(1.-heat)*.55);alb=mix(alb,vec3(dot(alb,vec3(.33)))*vec3(.30,.33,.40),map*.82);if(glow>0.)alb=mix(alb,vec3(dot(alb,vec3(.4))),hot*.95);alb=mix(alb,HK*.75+alb*.15,hot*.85);sss*=1.-map*.7;}
else if(m<1.5){float d=vt.x*4.;float hemd=(.999-vt.x)/1.6-.05,wd=vt.x*.25-.05;bool band=vt.x<.36;if(band?wd<0.:hemd<0.)discard;alb=vec3(.013,.0135,.016);float wv=noise(vp3.xy*1500.)*.5+.5;alb*=.7+.6*wv;ro=.78;if(band&&wd<.017){alb=K*K*.55*(.75+.25*sin(vt.y*900.));ro=.6;}else if(!band&&hemd<.0035)alb*=.45;alb=mix(alb,mix(K*K,HK,max(heat,step(.001,glow)))*.8,vl*mix(.10,.8,max(heat,glow)));f0=.03;}
else if(m<2.5){vec4 c=texture2D(kit,vt);alb=pow(c.rgb,vec3(2.2));ro=.55;}
else if(m<3.5||m>4.5&&m<5.5){vec4 c=texture2D(kit,vt);al=smoothstep(.18,.62,c.a);if(al<.06)discard;alb=pow(c.rgb,vec3(2.2))*.9;ro=.72;f0=.012;if(!gl_FrontFacing)N=-N;if(m>4.){ao=1.;alb*=.6;}}
else if(m<4.5){vec4 c=texture2D(kit,vt);alb=pow(c.rgb,vec3(2.2))*.72;ro=.10;f0=.05;ao=.75;}
else{metal=smoothstep(.55,.70,min(col.r,col.b))*step(abs(col.r-col.b),.12);ro=mix(.52,.26,metal);f0=mix(.045,.62,metal);alb*=mix(1.,.30,metal);float g=noise(vp3.xy*420.+vp3.z*300.);ro+=g*.10;}
float nl=dot(N,L),s=shade(vs,.0075),fl=clamp(.5+.5*N.y,0.,1.);
vec3 key=vec3(3.45,3.28,3.05),sky=mix(vec3(.13,.115,.125),vec3(.27,.31,.40),fl);
vec3 w=vec3(.34,.13,.08)*sss,df=clamp((nl+w)/(1.+w),0.,1.);df*=df*.35+.65;vec3 sv=mix(vec3(s),pow(vec3(s)+1e-3,vec3(.55,.95,1.1)),sss);
float r1=max(dot(N,B1),0.),r2=max(dot(N,B2),0.),sa=mix(.30,1.,ao);vec3 rk=K*K*3.4+.10,rw=vec3(1.0,1.16,1.38);
vec3 c=alb*(key*df*sv*mix(sa,1.,.55)*.86+sky*ao*1.15+rk*r1*sa*.75+rw*r2*sa*.62);c+=alb*vec3(.5,.13,.05)*sss*(1.-ao)*.30;
float sp=spec(N,V,L,ro,f0)*s*3.4;if(sss>0.)sp+=spec(N,V,L,ro*.58,f0)*s*.75*sss;
c+=(key*sp+rk*spec(N,V,B1,ro*.95,f0)*3.6+rw*spec(N,V,B2,ro*.95,f0)*3.4)*sa*mix(vec3(1.),alb*2.4+.25,metal);
vec3 R=reflect(-V,N);float fr=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.)*(1.-ro*.7);float box=smoothstep(.25,.55,dot(R,L))*.9+smoothstep(.35,.8,R.y)*.25+smoothstep(.55,.8,dot(R,B2))*.6;c+=fr*box*sa*(1.-ro)*mix(vec3(.55),vec3(1.5),metal);
{float rim=pow(1.-max(dot(N,V),0.),2.2),scan=map*exp(-pow((fract(vp3.y*.9-beat*.16)-.5)*16.,2.));
c+=HK*hot*(.22+map*(.14+.12*sin(beat*2.4)*hot+rim*1.5+scan*1.1));c+=vec3(.10,.17,.26)*map*step(m,1.5)*(rim*.55+scan*.10);c+=(HK*1.3+vec3(.35))*vz*map*(.24+.16*sin(beat*5.)+rim*1.7);}vec3 o=film(c);if(flip<0.){float k=.30*pow(clamp(1.-vp3.y/.34,0.,1.),1.7);gl_FragColor=vec4(o*k*al,k*al);}else gl_FragColor=vec4(o,al);}`;
/* which muscle is under the finger: every vertex carries its muscle number */
const FP = `precision highp float;varying float vg,vm;void main(){gl_FragColor=vec4(vm>1.5?0.:floor(vg+.5)/15.,0.,0.,1.);}`;
const FD = `precision highp float;varying vec2 vt;varying float vm;uniform sampler2D kit;void main(){if(vm>2.5&&vm<3.5&&texture2D(kit,vt).a<.4)discard;if(vm>.5&&vm<1.5&&(vt.x<.36?vt.x*.25-.05:(.999-vt.x)/1.6-.05)<0.)discard;gl_FragColor=vec4(1.);}`;
const FF = `precision highp float;varying vec3 vp3;uniform vec2 ctr;uniform mat4 sm;` + LIGHT + `
void main(){vec2 q=vp3.xz-ctr;float r=length(q*vec2(1.,1.12)),a=smoothstep(.98,.12,r);vec4 z=sm*vec4(vp3,1.);float s=shade(z.xyz*.5+.5,.011),n=noise(vp3.xz*9.)*.5+noise(vp3.xz*31.)*.3+noise(vp3.xz*140.)*.2;vec3 V=normalize(eye-vp3),N=normalize(vec3((n-.5)*.10,1.,(noise(vp3.zx*27.)-.5)*.10));
vec3 c=vec3(.020,.0205,.023)*(.55+.9*n)*(vec3(3.7,3.4,3.1)*max(L.y,0.)*mix(.10,1.,s)+.35);c+=(K*K*spec(N,V,B1,.42,.05)*5.+vec3(1.,1.1,1.25)*spec(N,V,B2,.42,.05)*2.2)*(.4+n);c+=K*K*.018*(1.-r);gl_FragColor=vec4(film(c)*a,a*mix(.90,.50,s));}`;
const VF = `attribute vec3 p;uniform mat4 vp;uniform vec2 ctr;varying vec3 vp3;void main(){vp3=vec3(p.x+ctr.x,0.,p.z+ctr.y);gl_Position=vp*vec4(vp3,1.);}`;
let gl, cv, PB, PO, PF, PP, DB, DO, vb, ib, count, solid, cube, cyl, quad, tex, shT, shF, state = 0;
function program(v, f) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error('FORGE shader', gl.getShaderInfoLog(o)); gl.attachShader(p, o); }); gl.linkProgram(p); const u = {}, a = {}; return { p, u: n => n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n)), a: n => n in a ? a[n] : (a[n] = gl.getAttribLocation(p, n)) }; }
function mesh(v) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return { b, n: v.length / 6 }; }
function load() {
  if (state) return; state = 1; cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) { state = -1; document.documentElement.classList.add('no-athlete'); return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); state = 1; }); cv.addEventListener('webglcontextrestored', build); build();
}
let raw = null; const SZ = 1024;
function build() {
  const img = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `athlete-${n}.webp`; });
  (raw ? Promise.resolve(raw) : Promise.all([fetch('athlete.bin').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }), img('skin'), img('norm'), img('kit')])).then(all => {
    raw = all; const buf = all[0], [nv, ni, ns] = new Uint32Array(buf, 0, 3); count = ni; solid = ns; PB = program(VS, FS); PO = program(VS2, FS); DB = program(VS, FD); DO = program(VS2, FD); PF = program(VF, FF); PP = program(VS, FP);
    vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 16, nv * 24), gl.STATIC_DRAW); ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, 16 + nv * 24, ni * 2), gl.STATIC_DRAW);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); tex = all.slice(1).map(i => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; });
    shT = null; if (gl.getExtension('WEBGL_depth_texture')) { const mk = (f, t) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, f, SZ, SZ, 0, f, t, null); [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b)); return x; };
      const c0 = mk(gl.RGBA, gl.UNSIGNED_BYTE); shT = mk(gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c0, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) shT = null; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    const c = []; [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(([a, b, d]) => [-1, 1].forEach(s => [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { const P = [0, 0, 0], N = [0, 0, 0]; P[a] = s * .5; P[b] = u * .5; P[d] = v * .5; N[a] = s; c.push(...P, ...N); }))); cube = mesh(c);
    const y = [], M = 28; for (let i = 0; i < M; i++) { const a = i / M * 6.28319, b = (i + 1) / M * 6.28319, A = [C(a), S(a)], B = [C(b), S(b)]; [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]].forEach(([q, h]) => y.push(q[0], h, q[1], q[0], 0, q[1])); [0, 1].forEach(h => [[0, 0], A, B].forEach(q => y.push(q[0], h, q[1], 0, h ? 1 : -1, 0))); } cyl = mesh(y);
    quad = mesh([-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0]); state = 2;
  }).catch(e => { console.warn('FORGE athlete', e); state = -1; document.documentElement.classList.add('no-athlete'); });
}
const DARK = [.16, .165, .19], PAD = [.22, .23, .27], STEEL = [.72, .74, .79], IRON = [.10, .10, .115], ROPE = [.55, .5, .42];

/* real plates, in body heights: a 20 kg plate is 45 cm across on a man 1.75 m tall */
const PLATE = [[25, .1286, .030], [20, .1286, .026], [15, .113, .024], [10, .093, .022], [5, .076, .017], [2.5, .061, .013], [1.25, .049, .010]];
const split = w => { const o = []; PLATE.forEach(([k]) => { while (w >= k - .01 && o.length < 9) { o.push(k); w -= k; } }); return o; };
function gear(mv, sk, fr, ex, K, free, load) {
  const out = [], X = sk.X, fx = fr.first.X, lx = fr.last.X, kgs = load && load.w || 0, side = !kgs ? [20, 10] : load.out || split(Math.max(0, kgs - (load.bar || 0)) / 2), px = free ? X : fx;
  const rod = (a, b, r, c) => { const d = sub(b, a), y = unit(d), x = inPlane(Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], y), z = cross(x, y); out.push([cyl, mul(x, r), d, mul(z, r), a, c]); };
  const box = (c, sx, sy, sz, col, ux, uy) => { ux = ux || [1, 0, 0]; uy = uy || [0, 1, 0]; out.push([cube, mul(ux, sx), mul(uy, sy), mul(cross(ux, uy), sz), c, col]); };
  const disc = (c, ax, r, w, col) => rod(sub(c, mul(ax, w / 2)), add(c, mul(ax, w / 2)), r, col);
  const plate = (c, ax, k) => { const [, r, w] = PLATE.find(p => p[0] === k) || PLATE[1]; disc(c, ax, r, w * .8, IRON); disc(c, ax, r * .90, w, K); disc(c, ax, r * .74, w * 1.04, IRON); if (r > .08) disc(c, ax, r * .30, w * 1.12, STEEL); return w; };
  /* a loaded bar: every plate on it is a plate you would pick up */
  const loaded = (c, half, z0, r, list) => { let z1 = half; [-1, 1].forEach(s => { let z = z0; list.forEach(k => { const w = (PLATE.find(p => p[0] === k) || PLATE[1])[2]; plate(add(c, [0, 0, s * (z + w / 2)]), [0, 0, 1], k); z += w + .002; }); disc(add(c, [0, 0, s * (z + .008)]), [0, 0, 1], .021, .014, STEEL); z1 = Math.max(z1, z + .03); }); [-1, 1].forEach(s => { rod(add(c, [0, 0, s * (z0 - .014)]), add(c, [0, 0, s * z1]), r * 1.75, STEEL); disc(add(c, [0, 0, s * (z0 - .010)]), [0, 0, 1], r * 2.7, .012, STEEL); }); rod(add(c, [0, 0, -z0]), add(c, [0, 0, z0]), r, STEEL); };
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
  if (mv.foot) box([fx.an[0][0] + .055, fx.an[0][1] + .05, 0], .02, .16, .26, PAD, [C(-.5), S(-.5), 0], [-S(-.5), C(-.5), 0]);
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
  if (it === 'bar') plates(mid); if (it === 'barBack') plates(onBack(X)); if (it === 'barHip') plates(add(add(X.pel, mul(sk.R[0][0], .085)), mul(sk.R[0][1], -.0)));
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
  if (it === 'plateFront' || it === 'plateBack') { const f = it === 'plateFront' ? 1 : -1, z = (mv.big || 1) * (kgs ? clamp(Math.sqrt(kgs / 5), .8, 1.5) : 1), c = add(X.head, mul(X.hf, f * .066)); disc(add(c, mul(X.hu, .02)), X.hf, .062 * z, .018 * z, IRON); disc(add(c, mul(X.hu, .02)), X.hf, .052 * z, .021 * z, K); disc(add(c, mul(X.hu, .02)), X.hf, .040 * z, .022 * z, IRON); }
  return out;
}

/* ───────── camera ───────── */
function camera(yaw, pitch, ctr, dist, asp, fov) {
  const e = add(ctr, [C(yaw) * C(pitch) * dist, S(pitch) * dist, S(yaw) * C(pitch) * dist]); if (e[1] < .06) e[1] = .06; const f = unit(sub(ctr, e)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), t = 1 / Math.tan(fov / 2), n = .1, F = 12;
  const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1], P = [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, 2 * F * n / (n - F), 0], M = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) M[c * 4 + i] += P[k * 4 + i] * V[c * 4 + k]; return { M, e };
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
  load(); if (state !== 2) return false; const good = moveFor(ex.name), bad = o.bad && wrong(ex.name), mv = bad || good, fl = bad && flawFor(ex.name), fr = o.cmp ? pairFrame(ex.name) : frameOf(good), sk = skeleton(mv, o.k, o.side), asp = W / H;
  if (cv.width < W) cv.width = W; if (cv.height < H) cv.height = H;
  const yaw = (mv.yaw * RAD) + (o.spin || 0), pitch = mv.pitch == null ? .13 : mv.pitch, fov = .42, size = sub(fr.hi, fr.lo), wide = Math.abs(S(yaw)) * size[0] + Math.abs(C(yaw)) * size[2], tall = size[1] + .10 * (Math.abs(C(yaw)) * size[0] + Math.abs(S(yaw)) * size[2]);
  const T = Math.tan(fov / 2), pad = o.pad || 1.10, dist = Math.max(tall / 2 / T, wide / 2 / T / asp) * pad + .22, ctr = [fr.ctr[0], fr.ctr[1] + (o.dy || 0) * tall, fr.ctr[2]], cam = camera(yaw, pitch, ctr, dist, asp, fov);
  gl.viewport(0, cv.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND);
  const at = (P, list, stride) => { for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); list.forEach(([n, s, t, norm, off]) => { const l = P.a(n); if (l < 0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, t, norm, stride, off); }); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, now = calm ? 0 : performance.now() / 1000, idle = ex.name === 'idle', hard = idle ? 0 : clamp(o.work, 0, 1);
  const air = o.breath != null ? o.breath * 2.2 : S(now * (idle ? 1.5 : 2.6)) * (idle ? .8 : 1); if (hard && !calm) { const a = (S(now * 47) + S(now * 31.7)) * .00028 * hard; sk.J.forEach(j => { j[1] += a; }); }
  matrices(sk, bones); mus.fill(0); const idleSide = mv.one ? 1 : mv.alt ? (o.side ? 0 : 1) : -1, put = (g, v) => { const j = GROUP.indexOf(g); if (j > 0) for (let q = 0; q < 2; q++) mus[j * 4 + q] = q === idleSide ? v * .12 : v; };
  if (o.lit) for (const g in o.lit) put(g, o.lit[g]); else (ex.groups || []).forEach((g, i) => { if (i < 4) put(g, (i ? .34 : 1) * o.work); }); const items = gear(mv, sk, fr, ex, o.K, fl && fl.free, o.load);
  /* lights turn with the camera so he is always lit like a poster */
  const V = unit(sub(cam.e, ctr)), Rt = unit(cross([0, 1, 0], V)), L = unit(add(add(mul(V, .50), mul(Rt, .72)), [0, .86, 0])), B1 = unit(add(add(mul(V, -.62), mul(Rt, -.80)), [0, .30, 0])), B2 = unit(add(add(mul(V, -.70), mul(Rt, .74)), [0, .42, 0]));
  const rad = .5 * len(size) + .16, sun = sunView(L, [fr.ctr[0], fr.ctr[1], 0], rad), heat = o.lit ? 1 : 0;
  const common = (P, M, flip) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u('vp'), false, M); gl.uniformMatrix4fv(P.u('sm'), false, sun); gl.uniform1f(P.u('flip'), flip); gl.uniform1f(P.u('heat'), heat); gl.uniform1f(P.u('map'), o.map ? 1 : 0); gl.uniform1f(P.u('fat'), o.fat || 0); gl.uniform1f(P.u('glow'), o.tint && !heat ? o.glow == null ? .62 : o.glow : 0); gl.uniform3fv(P.u('PC'), o.tint || o.K); gl.uniform1f(P.u('sel'), o.sel ? GROUP.indexOf(o.sel) : -9); gl.uniform1f(P.u('beat'), now % 1000); gl.uniform1f(P.u('hasS'), shT ? 1 : 0); [['eye', cam.e], ['K', o.K], ['K2', o.K2 || o.K], ['L', L], ['B1', B1], ['B2', B2]].forEach(([n, v]) => gl.uniform3fv(P.u(n), v)); ['skin', 'norm', 'kit', 'sh'].forEach((n, i) => gl.uniform1i(P.u(n), i)); };
  const body = (P, M, flip, from, n) => { common(P, M, flip); gl.uniform4fv(P.u('bn'), bones); gl.uniform4fv(P.u('mus'), mus); gl.uniform1f(P.u('work'), heat ? 0 : hard); gl.uniform1f(P.u('air'), air); gl.bindBuffer(gl.ARRAY_BUFFER, vb); at(P, [['p', 3, gl.SHORT, true, 0], ['gm', 2, gl.UNSIGNED_BYTE, false, 6], ['n', 3, gl.BYTE, true, 8], ['ao', 1, gl.UNSIGNED_BYTE, true, 11], ['b', 4, gl.UNSIGNED_BYTE, false, 12], ['w', 4, gl.UNSIGNED_BYTE, true, 16], ['uv', 2, gl.UNSIGNED_SHORT, true, 20]], 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2); };
  const props = (P, M, flip) => { common(P, M, flip); let was = null; items.forEach(([m, x, y, z, p, c]) => { if (m !== was) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b); at(P, [['p', 3, gl.FLOAT, false, 0], ['n', 3, gl.FLOAT, false, 12]], 24); was = m; } ['m0', 'm1', 'm2'].forEach((n, i) => gl.uniform4f(P.u(n), x[i], y[i], z[i], p[i])); gl.uniform3fv(P.u('col'), c); gl.drawArrays(gl.TRIANGLES, 0, m.n); }); };
  if (o.pick) {
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); body(PP, cam.M, 1, 0, solid);
    const r = Math.round(W * .035), w = r * 2 + 1, px = new Uint8Array(w * w * 4); gl.readPixels(Math.round(o.pick[0] * W) - r, cv.height - Math.round(o.pick[1] * H) - r, w, w, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let hit = null, near = 1e9; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = px[i + 3] ? Math.round(px[i] / 17) : 0, d = (x - r) * (x - r) + (y - r) * (y - r); if (g && d < near) { near = d; hit = GROUP[g]; } } return hit;
  }
  tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  if (shT) { gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); body(DB, sun, 1, 0, count); props(DO, sun, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, cv.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, shT); }
  /* wet floor: his reflection, then the ground and his shadow over it */
  gl.blendFunc(gl.ONE, gl.ZERO); body(PB, cam.M, -1, 0, solid); props(PO, cam.M, -1); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); common(PF, cam.M, 1); gl.uniform2f(PF.u('ctr'), ctr[0], 0); gl.bindBuffer(gl.ARRAY_BUFFER, quad.b); at(PF, [['p', 3, gl.FLOAT, false, 0]], 24); gl.drawArrays(gl.TRIANGLES, 0, quad.n);
  gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); body(PB, cam.M, 1, 0, solid); props(PO, cam.M, 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); body(PB, cam.M, 1, solid, count - solid);
  ctx.drawImage(cv, 0, 0, W, H, 0, 0, W, H);
  if (o.path && !(fl && !o.cmp)) trail(ctx, W, H, mv, o, cam.M, ex, yaw);
  if (fl && fl.on) {                                                        /* circle the joint that goes wrong */
    const X = sk.X, key = fl.on.replace(/\d/, ''), two = X[key], P = /\d/.test(fl.on) ? [two[fl.on.slice(-1) - 1]] : !Array.isArray(two[0]) ? [two] : fl.on === 'sh' || fl.on === 'an' || mv.one || mv.item === 'dbOne' ? [two[0]] : two, m = cam.M, beat = calm ? .5 : now * 1.1 % 1;
    P.forEach(v => { const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15], x = ((m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w * .5 + .5) * W, y = (.5 - (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w * .5) * H, r = H * .062;
      ctx.lineWidth = Math.max(2, H * .009); ctx.strokeStyle = '#ffb020'; ctx.globalAlpha = .95; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.globalAlpha = .7 * (1 - beat); ctx.beginPath(); ctx.arc(x, y, r * (1 + beat * .8), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; });
  }
  return true;
}
window.forgeAthlete = { draw, load, knows: n => MOVES.some(m => m[0].test(n)), failed: () => state === -1, flaw: n => { const f = flawFor(n); return f ? { quick: !!f.quick, part: f.part || [0, 1] } : null; }, yaw: n => moveFor(n).yaw * RAD, lying: n => { const s = pairFrame(n), z = sub(s.hi, s.lo); return z[1] < z[0] * .95; }, alternates: n => !!moveFor(n).walk, sides: n => { const m = moveFor(n); return m.alt ? 1 : m.alt2 && !m.walk ? 2 : 0; }, reach: n => { const m = moveFor(n); return [0, .25, .5, .75, 1].map(k => { const X = skeleton(m, k).X; return len(sub(X.wr[0], X.sh[0])) / (UA + FA); }); }, skeleton: (n, k, side) => skeleton(moveFor(n), k, side).X };
})();
