/* FORGE voice: short spoken cues in a workout. Off until you turn it on. Uses a voice built into the phone, so nothing is sent anywhere. */
(function () {
'use strict';
const S = () => window.speechSynthesis, ok = () => !!(S() && window.SpeechSynthesisUtterance), on = () => ok() && localStorage.getItem('forge_voice') === 'true';
let pick = null;
function voice() { if (pick) return pick; const l = S().getVoices().filter(v => v.localService && /^en/i.test(v.lang)), by = r => l.find(v => r.test(v.lang)); return pick = by(/^en[-_]IN/i) || by(/^en[-_]GB/i) || l[0] || null; }
/* a new line replaces the old one, so a cue is never late; `add` waits its turn */
function say(t, add) { if (!on() || !t) return; try { if (!add) S().cancel(); const u = new SpeechSynthesisUtterance(t), v = voice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB'; u.rate = 1.05; S().speak(u); } catch { /* unsupported */ } }
const stop = () => { try { if (ok()) S().cancel(); } catch { /* unsupported */ } };
function toggle() { const v = !on(); localStorage.setItem('forge_voice', String(v)); if (v) say('Voice on'); else stop(); return v; }
window.forgeVoice = { ok, on, say, stop, toggle };
})();
