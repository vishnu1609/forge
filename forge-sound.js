/* FORGE sounds and vibration: three short sounds made on the phone, so there is nothing to download. One switch turns them all off.
   iPhones cannot vibrate from a web app, so every moment that matters has a sound too. */
(() => {
'use strict';
let ac = null; const on = () => localStorage.getItem('forge_sound') !== 'false';
/* a browser only allows sound after a tap, so the first tap wakes it */
function make() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ } }
function wake() { make(); try { if (ac.state === 'suspended') ac.resume(); } catch { /* no audio */ } }
/* building it takes a quarter of a second, so that happens behind the loading screen and not on the first tap */
if (on()) addEventListener('DOMContentLoaded', () => setTimeout(make, 0));
function note(f, at, ms, vol, type, to) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + ms / 1000 + .02);
}
/* log: a plate touching the bar. rest: two clear notes, loud enough for a gym. best: three notes climbing */
const SET = {
  tick: { v: 12, s: () => note(660, 0, 45, .07, 'sine', 880) },
  drop: { v: 10, s: () => note(420, 0, 110, .10, 'sine', 900) },
  done: { v: [25, 45, 25, 45, 90], s: () => { [392, 523, 659].forEach((f, i) => note(f, i * .10, i === 2 ? 420 : 150, .18)); } },
  log: { v: 20, s: () => { note(190, 0, 90, .30, 'triangle', 120); note(1240, 0, 55, .05); } },
  rest: { v: [180, 90, 180], s: () => { note(784, 0, 170, .32); note(1175, .17, 300, .32); } },
  best: { v: [40, 40, 120], s: () => { note(150, 0, 180, .34, 'triangle', 80); [523, 784, 1047].forEach((f, i) => { note(f, .10 + i * .11, i === 2 ? 480 : 170, .20); note(f * 2, .10 + i * .11, 120, .04); }); } }
};
function play(k) { const x = SET[k]; if (!x || !on()) return false; try { if (navigator.vibrate) navigator.vibrate(x.v); } catch { /* unsupported */ } try { if (ac && ac.state === 'running') { x.s(); return true; } } catch { /* no audio */ } return false; }
function toggle() { const v = !on(); try { localStorage.setItem('forge_sound', String(v)); } catch { /* full */ } wake(); if (v) setTimeout(() => play('log'), 60); return v; }
/* larger text: everything grows together, so nothing is cut off. Remembered on this phone */
const SIZES = [1, 1.12, 1.25], size = () => { const v = +localStorage.getItem('forge_text'); return SIZES.includes(v) ? v : 1; };
function text(v) { if (SIZES.includes(v)) try { localStorage.setItem('forge_text', String(v)); } catch { /* full */ } document.documentElement.style.setProperty('--zoom', size()); document.documentElement.toggleAttribute('data-big', size() > 1); }
/* ticking something off answers under the finger: a tap, a soft note, and the mark springs. Unticking stays quiet */
const TICK = '[data-meal], [data-supp], [data-dose]', still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest(TICK + ', [data-water="1"]'); if (!b || b.disabled) return; const w = b.dataset.water; if (!w && b.getAttribute('aria-checked') === 'true') return; play(w ? 'drop' : 'tick');
  if (still()) return; const k = ['meal', 'supp', 'dose', 'water'].find(x => x in b.dataset), v = b.dataset[k], box = b.closest('section') && b.closest('section').id;
  setTimeout(() => { const root = document.getElementById(box) || document, n = [...root.querySelectorAll(`[data-${k}]`)].find(x => x.dataset[k] === v), m = w ? root.querySelector('.fx-pool b') : n && n.querySelector('.fx-tick'); if (m && m.animate) m.animate([{ transform: 'scale(.8)' }, { transform: 'scale(1.18)', offset: .5 }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' }); }, 30);
}, true);
text(); window.forgeSound = { play, wake, on, toggle, text, size, SIZES };
})();
