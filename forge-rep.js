/* FORGE rep counter. Body points in, reps out. No camera, no drawing, no guessing: when it cannot see, it says so.
   Every measure is an angle against straight down, read from heights in the picture, so it holds from the front, the side or in between. */
(function (root) {
'use strict';
const J = { nose: 0, sh: [11, 12], el: [13, 14], wr: [15, 16], hip: [23, 24], kn: [25, 26], an: [27, 28] };
const D = 180 / Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const med = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/* rest: the angle standing ready. go: least travel that is a rep. full: a full rep. view: where the phone should stand */
const LIFTS = {
  squat: { test: /^barbell back squat|goblet squat/i, need: ['hip', 'kn', 'an'], rest: 32, go: 30, full: 78, over: 999, view: 'any', place: 'Put the phone at hip height, 2 to 3 metres away, a little to your side.', ready: 'Stand tall to start' },
  rdl: { test: /^barbell romanian/i, need: ['sh', 'hip', 'kn'], rest: 28, go: 26, full: 62, over: 999, view: 'side', place: 'Put the phone at hip height, 2 to 3 metres away, side-on to you.', ready: 'Stand tall to start' },
  raise: { test: /^(db|cable|single-arm cable) lateral raise/i, one: /cable/i, need: ['sh', 'wr', 'hip'], rest: 38, go: 34, full: 76, over: 108, view: 'front', place: 'Put the phone at chest height, 2 to 3 metres away, facing you.', ready: 'Let your arms hang to start' }
};
/* one arm at a time: each arm gets its own count */
const oneArm = n => { const k = liftFor(n); return !!k && !!LIFTS[k].one && LIFTS[k].one.test(n); };
const liftFor = n => Object.keys(LIFTS).find(k => LIFTS[k].test.test(n)) || null;

function create(kind, arm) {
  if (arm === 'each') return both(kind);
  const L = LIFTS[kind], S = { kind, L, reps: [], state: 'find', gap: 0, unsure: 0, why: '', live: null };
  let size = {}, was = null, hist = [], prev = null, seen = 0, lostAt = null, still = 0, lo = null, hi = null, cur = null, body = null, dim = 0, crowd = 0, bright = .5;

  /* the person being followed: the one nearest to where they were, else the biggest */
  function choose(people) {
    const P = people.map(p => { const s = mid(p[11], p[12]), h = mid(p[23], p[24]); return { p, c: h, t: Math.max(dist(s, h), dist(h, mid(p[27], p[28])) * .62) }; }).filter(q => q.t > .03); if (!P.length) return null;
    if (!body) return P.sort((a, b) => b.t - a.t)[0]; const near = P.sort((a, b) => dist(a.c, body.c) - dist(b.c, body.c))[0]; return dist(near.c, body.c) < Math.max(.12, body.t * 1.1) && near.t > body.t * .45 && near.t < body.t * 2.1 ? near : null;
  }
  /* the longest a bone has looked lately stands in for its true length */
  const bone = (k, v) => { const l = size[k] || (size[k] = []); l.push(v); if (l.length > 240) l.shift(); if (l.length < 6) return Math.max(...l); const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length * .93)]; };
  /* how far a bone leans from straight down. Lying in the picture, its slope says it best; pointing at the phone, only its height does */
  const tilt = (a, b, k) => { const dx = Math.abs(b[0] - a[0]), dy = b[1] - a[1], l = Math.hypot(dx, dy), L = bone(k, l), w = clamp((l / L - .72) / .2, 0, 1); return (w * Math.atan2(dx, dy) + (1 - w) * Math.acos(clamp(dy / L, -1, 1))) * D; };
  const side = (p, need) => [0, 1].map(i => arm != null && i !== arm ? 0 : Math.min(...need.map(n => p[J[n][i]][3])));
  function measure(p, asp) {
    const q = i => [p[i][0] * asp, p[i][1], 0, p[i][3]], v = side(p, L.need), use = [0, 1].filter(i => v[i] >= .5), best = v[0] >= v[1] ? 0 : 1; if (!use.length) return { low: Math.max(...v) };
    const pick = f => { const l = use.map(f); return l.length > 1 && Math.abs(l[0] - l[1]) < 40 ? (l[0] + l[1]) / 2 : f(best); }, out = {};
    const s = mid(q(11), q(12)), h = mid(q(23), q(24)), a = mid(q(27), q(28)), v0 = tilt(s, h, 't'), torso = bone('t', dist(s, h)); out.lean = v0; out.sway = Math.atan2(s[0] - h[0], torso) * D; out.c = h; out.torso = torso; out.foot = a;
    out.wide = Math.abs(q(11)[0] - q(12)[0]) / torso;
    const thigh = i => tilt(q(J.hip[i]), q(J.kn[i]), 'th' + i);
    if (kind === 'squat') { out.v = pick(thigh); const k = Math.abs(q(25)[0] - q(26)[0]), n = Math.abs(q(27)[0] - q(28)[0]); if (use.length === 2 && out.wide > .5 && n > torso * .25) out.cave = k / n; }
    else if (kind === 'rdl') { out.v = out.lean; if (p[25 + best][3] > .5) out.thigh = thigh(best); }
    else { /* a hand that crosses in front of the body is still at rest, not lifting */
      const reach = i => { const a = q(J.sh[i]), b = q(J.wr[i]), t = tilt(a, b, 'ar' + i), out0 = a[0] - q(J.sh[1 - i])[0]; return out.wide > .35 && (b[0] - a[0]) * out0 < 0 && t < 60 ? 0 : t; }; out.v = pick(reach); }
    return out;
  }
  /* why the picture cannot be trusted right now, or '' */
  function trouble(P, others, light) {
    if (light != null) bright = bright * .8 + light * .2; if (bright < .09) return 'dark'; if (!P) return others > 1 ? 'other' : 'none';
    const p = P.p, xs = [], v = side(p, L.need); L.need.forEach(n => J[n].forEach((i, s) => { if ((arm == null || s === arm) && p[i][3] > .5) xs.push(p[i]); })); if (Math.max(...v) < .5) return 'part'; if (xs.some(q => q[0] < -.01 || q[0] > 1.01 || q[1] < -.01 || q[1] > 1.01)) return 'part';
    if (p[0][1] < .005 || p[0][0] < .005 || p[0][0] > .995) return 'part'; if (P.t < .085) return 'far'; return '';
  }
  const SAY = { dark: 'Too dark to see you clearly', none: 'Can’t see you clearly', other: 'Can’t tell who to follow', part: 'Can’t see your whole body', far: 'Come closer, you are too small', crowd: 'Someone else is close to you' };

  function finish(t) {
    const r = cur, a = r.peak - r.base; cur = null; if (a < need()) return null; const T = (t - r.t0) / 1000; if (T < .55 || T > 14) return null;
    const pts = r.pts, hiV = r.peak - a * .05, loV = r.base + a * .22, A = pts.findIndex(q => q.v >= hiV); let B = pts.length - 1; while (B > A && pts[B].v < hiV) B--; let f = A; while (f > 0 && pts[f].v > loV) f--; let z = B; while (z < pts.length - 1 && pts[z].v > loV) z++;
    /* the ends of a rep are slow and blur into standing still, so the middle is timed and the ends are worked out from it */
    const out = (pts[A].t - pts[f].t) / 560, back = (pts[z].t - pts[B].t) / 560, hold = Math.max(0, (pts[B].t - pts[A].t) / 1000 - (out + back) * .144);
    /* a walk or a turn is not a rep: the hips may move, the feet may not */
    { const x = pts.map(q => q.foot).filter(q => q != null), m = med(x); if (x.length > 6 && x.filter(q => Math.abs(q - m) > r.torso * .55).length > x.length * .25) return null; }
    const o = { n: S.reps.length + 1, at: t, travel: Math.round(a), top: Math.round(r.peak), out, hold, back, wide: med(pts.map(q => q.wide)), sway: Math.round(Math.max(...pts.map(q => q.sway)) - Math.min(...pts.map(q => q.sway))), tip: Math.round(Math.max(...pts.map(q => q.lean)) - Math.min(...pts.map(q => q.lean))), cave: Math.min(...pts.filter(q => q.cave != null && q.v > r.base + a * .6).map(q => q.cave), 9), thigh: Math.round(Math.max(0, ...pts.map(q => q.thigh || 0))), unsure: r.gap > .35, frames: pts.length };
    if (kind === 'raise' && o.sway > 26) return null; /* reaching for the weight, not lifting it */
    if (o.unsure) S.unsure++; S.reps.push(o); return o;
  }
  /* after two reps, a dip under 45% of your own usual travel is a wobble, not a rep */
  const need = () => Math.max(L.go, S.reps.length > 1 ? med(S.reps.slice(-5).map(r => r.travel)) * .45 : 0);

  /* people: lists of 33 [x, y, z, how sure], 0..1 in the picture. t in ms. light 0..1 */
  function push(people, t, asp, light) {
    const P = choose(people), raw = was == null ? 0 : Math.max(0, t - was), dt = Math.min(500, raw); was = t; if (raw) { S.pace = S.pace == null ? raw : S.pace * .85 + raw * .15; S.ran = (S.ran || 0) + raw; if (raw > 260) S.thin = (S.thin || 0) + raw; } let bad = trouble(P, people.length, light), rep = null, M = null; if (!bad) { M = measure(P.p, asp || 1); if (M.v == null) bad = 'part'; }
    if (!bad && people.length > 1) { const c = people.filter(p => p !== P.p).some(p => { const h = mid(p[23], p[24]), s = mid(p[11], p[12]); return dist(s, h) > P.t * .55 && Math.abs(h[0] - P.c[0]) * (asp || 1) < P.t * .9; }); crowd = c ? crowd + dt : 0; if (crowd > 500) bad = 'crowd'; }
    if (bad) {
      if (lostAt == null) lostAt = t; const g = t - lostAt; if (cur) cur.gap += dt / 1000; if (g > 700 || S.state === 'find') { S.why = bad; S.say = SAY[bad]; if (S.state !== 'find') S.blind = (S.blind || 0) + 1; S.state = S.reps.length || S.state !== 'find' ? 'lost' : 'find'; S.live = null; } if (g > 1600) { cur = null; prev = null; hist = []; still = 0; } if (g > 4000) body = null; return { rep: null, state: S.state };
    }
    lostAt = null; S.why = ''; S.say = ''; body = body ? { c: [body.c[0] * .6 + P.c[0] * .4, body.c[1] * .6 + P.c[1] * .4], t: body.t * .9 + P.t * .1 } : { c: P.c, t: P.t }; S.at = P.p;
    /* middle of three, then a light smooth: kills one-frame jumps without lag */
    hist.push(M.v); if (hist.length > 3) hist.shift(); const m = med(hist), k = 1 - Math.exp(-dt / 70), v = prev == null ? m : prev + (m - prev) * k, speed = prev == null || !dt ? 0 : (v - prev) / dt * 1000; prev = v; S.live = { v, k: clamp((v - 8) / (L.full - 8), 0, 1.15), wide: M.wide, lean: M.lean };
    const pt = { t, v, foot: M.foot && M.foot[0], wide: M.wide, sway: M.sway, lean: M.lean, cave: M.cave, thigh: M.thigh };
    if (S.state === 'find' || S.state === 'lost') { still = v < L.rest && Math.abs(speed) < 80 ? still + dt : 0; if (still > (S.reps.length ? 150 : 330)) { S.state = 'ready'; lo = v; } else return { rep: null, state: S.state }; }
    if (!cur) { lo = Math.min(lo == null ? v : lo + dt * .004, v); if (v > lo + 9) { const T = S.tail || []; let i = T.length; while (i && T[i - 1].v > lo + 3) i--; const back = T.slice(i); cur = { base: lo, t0: (back[0] || pt).t, peak: v, pts: back, gap: 0, torso: M.torso }; } S.tail = [...(S.tail || []), pt].slice(-24); }
    if (cur) {
      cur.pts.push(pt); if (v > cur.peak) { cur.peak = v; cur.low = v; } const a = cur.peak - cur.base; cur.low = Math.min(cur.low == null ? v : cur.low, v);
      /* back down: at least 65% of the way, and either home or already turning up again */
      const home = v < cur.base + Math.max(9, a * .2), turn = a > need() && cur.low < cur.base + a * .38 && v > cur.low + Math.max(8, a * .12); if (home || turn) { S.tail = []; lo = Math.min(v, cur.low); rep = finish(t); lo = v; } else if (t - cur.t0 > 14000) { cur = null; lo = v; }
    }
    S.state = cur ? (cur.peak - v > (cur.peak - cur.base) * .1 ? 'back' : 'out') : 'ready'; return { rep, state: S.state };
  }
  return Object.assign(S, { push, sure: () => !S.unsure && !S.blind });
}

function both(kind) {
  const L = create(kind, 0), Rt = create(kind, 1), S = { kind, L: LIFTS[kind], sides: [L, Rt], arm: 0, reps: [], state: 'find', why: '', say: '', live: null, unsure: 0 };
  const busy = q => q.state === 'out' || q.state === 'back';
  S.push = (people, t, asp, light) => {
    const o = [L, Rt].map(q => q.push(people, t, asp, light)), hit = o.findIndex(q => q.rep); if (hit >= 0) S.arm = hit; else if (busy(S.sides[1 - S.arm]) && !busy(S.sides[S.arm]) && S.sides[1 - S.arm].live.k > .5) S.arm = 1 - S.arm;
    const a = S.sides[S.arm], b = S.sides[1 - S.arm], c = a.why && !b.why && (busy(b) || !a.reps.length) ? b : a; if (c === b && !a.reps.length) S.arm = 1 - S.arm; Object.assign(S, { pace: L.pace, reps: S.sides[S.arm].reps, state: c.state, why: c.why, say: c.say, live: c.live, at: c.at || a.at || b.at, unsure: L.unsure + Rt.unsure, blind: S.sides[S.arm].blind || 0 }); return { rep: hit >= 0 ? o[hit].rep : null, state: S.state };
  };
  return S;
}

/* one short cue about the rep just done, the most useful first. Nothing is said about what 33 points cannot show, such as a rounding back */
function cue(kind, r, before) {
  const L = LIFTS[kind], out = []; if (r.unsure) return null;
  if (kind === 'squat') { if (r.cave < .72) out.push(['knees', 'Push your knees out']); if (r.top < 70) out.push(['depth', 'Sit a little deeper']); if (r.out < .8) out.push(['slow', 'Slower on the way down']); }
  if (kind === 'rdl') { if (r.thigh > 52) out.push(['hinge', 'Hips back, not down']); if (r.top < 52) out.push(['depth', 'Push your hips back further']); if (r.out < .8) out.push(['slow', 'Slower on the way down']); }
  if (kind === 'raise') { if (r.sway > 12) out.push(['swing', 'Keep your body still']); if (r.wide > .45 && r.top > L.over) out.push(['high', 'Stop at shoulder height']); if (r.wide > .45 && r.top < 66) out.push(['depth', 'Lift to shoulder height']); if (r.back < .8) out.push(['slow', 'Slower on the way down']); }
  if (!out.length) return null; const last = before && before.slice(-1)[0]; const q = out.find(o => !last || o[0] !== last) || (before && before.length > 1 && before.slice(-2).every(b => b === out[0][0]) ? null : out[0]); return q ? { id: q[0], say: q[1] } : null;
}
/* the phone stands in the wrong place for what this lift needs */
const angle = (kind, wide) => wide == null ? '' : LIFTS[kind].view === 'side' && wide > .72 ? 'Turn side-on to the phone' : LIFTS[kind].view === 'front' && wide < .42 ? 'Turn to face the phone' : '';
/* the first or last move of a set is dropped when it is both much shorter than the rest and done with the whole body: that is picking the weight up or putting it down */
function edges(R) { if (R.length < 4) return R; const m = med(R.map(r => r.travel)), w = med(R.map(r => r.sway)), odd = r => r.travel < m * .87 && r.sway > w + 9; return R.filter((r, i) => !((i === 0 || i === R.length - 1) && odd(r))); }
/* one arm at a time is logged per side, so the smaller side is the honest number */
function sum(S) { const all = S.sides ? S.sides.map(q => q.reps) : [S.reps], kept = all.map(edges), two = S.sides && kept.map(q => q.length), R = kept.flat(), left = all.flat().length - R.length, m = k => R.length ? med(R.map(r => r[k])) : 0; return { reps: two ? two[0] && two[1] ? Math.min(...two) : Math.max(...two) : R.length, two, left, slow: (S.sides ? S.sides[0] : S).thin > (S.sides ? S.sides[0] : S).ran * .12, unsure: S.unsure, blind: S.blind || 0, out: m('out'), hold: m('hold'), back: m('back'), top: m('top'), least: R.length ? Math.min(...R.map(r => r.top)) : 0, most: R.length ? Math.max(...R.map(r => r.top)) : 0 }; }
root.forgeRep = { create, cue, angle, sum, liftFor, oneArm, LIFTS, J };
})(typeof window !== 'undefined' ? window : globalThis);
