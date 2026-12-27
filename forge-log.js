/* FORGE by hand: the Logs page (add, edit, clear), calculators, exercise videos, and the first-visit welcome.
   Data comes from forge-data.js. Logs are the same localStorage lists the rest of the app reads. */
(function () {
'use strict';
const $ = (s, c) => (c || document).querySelector(s), $$ = (s, c) => [...(c || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const localDay = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), todayStr = () => localDay(new Date());
const getLS = k => { try { return JSON.parse(localStorage.getItem('forge_' + k)) || []; } catch { return []; } };
const setLS = (k, v) => { try { localStorage.setItem('forge_' + k, JSON.stringify(v)); } catch { toast('This phone is out of storage. Not saved.'); throw new Error('storage full'); } window.dispatchEvent(new Event('forge:data')); };
let toastId = 0;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastId); toastId = setTimeout(() => t.classList.remove('show'), 3000); }

const forgeDB = {
  async getBody() { return getLS('body'); },
  async getWorkout() { return getLS('workout'); },
  async addBody(entry) { const l = getLS('body'); l.push(entry); l.sort((a, b) => b.date.localeCompare(a.date)); setLS('body', l); },
  async addWorkout(entry) { const l = getLS('workout'); l.push(entry); l.sort((a, b) => b.date.localeCompare(a.date) || (b.id || 0) - (a.id || 0)); setLS('workout', l); },
  /* a whole workout in one write: all of it is saved or none of it. The same workout saved twice stays one */
  addAll(list) { const ids = new Set(list.map(e => e.id)), l = getLS('workout').filter(e => !ids.has(e.id)).concat(list); l.sort((a, b) => b.date.localeCompare(a.date) || (b.id || 0) - (a.id || 0)); setLS('workout', l); },
  async deleteBody(idx) { const l = getLS('body'); if (idx < 0 || idx >= l.length) return; l.splice(idx, 1); setLS('body', l); },
  async deleteWorkout(idx) { const l = getLS('workout'); if (idx < 0 || idx >= l.length) return; l.splice(idx, 1); setLS('workout', l); },
  async clearBody() { if (window.forgeStore) window.forgeStore.cleared('body'); setLS('body', []); },
  async clearWorkout() { if (window.forgeStore) window.forgeStore.cleared('workout'); setLS('workout', []); }
};

/* ───────── the Logs page ───────── */
function initTracker() {
  // Tab switching
  $$('.ttab').forEach(tab => {
    tab.addEventListener('click', () => {
      activateTrackerTab(tab.dataset.tab);
    });
  });

  // Body Metrics
  const bDate = $('#bDate');
  bDate.value = todayStr();

  $('#addBodyBtn').addEventListener('click', async () => {
    const date = bDate.value;
    const weight = parseFloat($('#bWeight').value);
    const waist = parseFloat($('#bWaist').value);
    const bodyFat = parseFloat($('#bBodyFat').value);
    const muscle = parseFloat($('#bMuscle').value);
    const water = parseFloat($('#bWater').value);
    const bone = parseFloat($('#bBone').value);
    const bmr = parseFloat($('#bBMR').value);
    const visceral = parseFloat($('#bVisceral').value);
    const notes = $('#bNotes').value.trim();
    if (!date || (!weight && !waist && !bodyFat)) { toast('Add a date and at least one number'); return; }
    const entry = { date, weight: weight || null, waist: waist || null, bodyFat: bodyFat || null, muscle: muscle || null, water: water || null, bone: bone || null, bmr: bmr || null, visceral: visceral || null, notes };
    await forgeDB.addBody(entry);
    ['#bWeight','#bWaist','#bBodyFat','#bMuscle','#bWater','#bBone','#bBMR','#bVisceral','#bNotes'].forEach(s => $(s).value = '');
    renderBodyLogs();
    undo.body = null; drawLogs('body'); toast('Saved');
  });

  // Workout Log
  const wDate = $('#wDate');
  wDate.value = todayStr();

  $('#addWorkoutBtn').addEventListener('click', async () => {
    const date = wDate.value;
    const session = $('#wSession').value;
    const exercise = $('#wExercise').value.trim();
    const weight = parseFloat($('#wWeight').value);
    const sets = parseInt($('#wSets').value);
    const reps = $('#wReps').value.trim();
    if (!date || !exercise) { toast('Add a date and an exercise'); return; }
    const entry = { date, session, exercise, weight: weight || 0, sets: sets || 0, reps, id: Date.now() };
    await forgeDB.addWorkout(entry);
    $('#wExercise').value = ''; $('#wWeight').value = ''; $('#wSets').value = ''; $('#wReps').value = '';
    renderWorkoutLogs();
    toast('Saved');
  });

  ['body', 'workout'].forEach(k => $(BOX[k]).addEventListener('click', e => act(k, e.target.closest('button'))));
  $('#wNames').innerHTML = [...new Set(Object.values(window.forgeEx || {}).map(e => e.name))].sort().map(n => `<option value="${esc(n)}">`).join('');

  // Backup lives in forge-store.js
  $('#exportBtn').addEventListener('click', () => window.forgeStore.backup());
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await window.forgeStore.restore(f); renderBodyLogs(); renderWorkoutLogs(); });

  renderBodyLogs();
  renderWorkoutLogs();
}

/* newest first, a page at a time, so years of logs still open at once */
const BOX = { body: '#bodyLogBody', workout: '#workoutLogBody' }, most = { body: 20, workout: 20 }, undo = { body: null, workout: null };
const ROW = {
  body: l => [formatDate(l.date), [l.weight && l.weight + ' kg', l.waist && l.waist + ' in waist', l.bodyFat && l.bodyFat + '% fat'].filter(Boolean).join(', ') || 'Saved', [l.muscle && l.muscle + ' kg muscle', l.water && l.water + '% water', l.bone && l.bone + ' kg bone', l.bmr && l.bmr + ' kcal BMR', l.visceral && 'visceral fat ' + l.visceral, l.notes].filter(Boolean).join(', ')],
  workout: l => [formatDate(l.date), l.exercise, [(+l.weight ? l.weight + ' kg' : '') + (l.reps ? ` × ${String(l.reps).replace(/,/g, ', ')}` : l.sets ? ` ${l.sets} sets` : ''), l.secs && String(l.secs).split(',').filter(Boolean).join(', ') + ' s', l.session].filter(Boolean).join(' · ').trim()]
};
function drawLogs(k) {
  const all = getLS(k), L = all.slice(0, most[k]), u = undo[k];
  $(BOX[k]).innerHTML = (u ? `<div class="lg-undo" role="status"><p>Deleted ${esc(ROW[k](u)[1])}, ${esc(ROW[k](u)[0])}</p><button data-lg="undo">Undo</button></div>` : '')
    + (all.length ? `<h2>${all.length} saved</h2><ul>${L.map((l, i) => { const [d, t, s] = ROW[k](l); return `<li><div><b>${esc(t)}</b><span>${esc(d)}${s ? ' · ' + esc(s) : ''}</span></div><button data-lg="del" data-i="${i}" aria-label="Delete ${esc(t)}, ${esc(d)}">Delete</button></li>`; }).join('')}</ul>${all.length > L.length ? `<button class="fx-quiet wide" data-lg="more">Show ${Math.min(50, all.length - L.length)} more</button>` : ''}<button class="fx-text danger" data-lg="clear">Delete all ${all.length} ${k === 'body' ? 'body logs' : 'workout logs'}</button>`
      : `<div class="fx-empty"><b>Nothing saved yet</b><p>${k === 'body' ? 'Your weight from Today shows here too.' : 'Finish a workout and every set shows here.'}</p></div>`);
}
async function act(k, b) {
  if (!b) return; const w = b.dataset.lg, box = $(BOX[k]);
  if (w === 'more') { const n = most[k]; most[k] += 50; drawLogs(k); const x = $$('[data-lg="del"]', box)[n]; if (x) x.focus({ preventScroll: true }); return; }
  if (w === 'del') { const i = +b.dataset.i, l = getLS(k)[i]; if (!l) return; await (k === 'body' ? forgeDB.deleteBody(i) : forgeDB.deleteWorkout(i)); undo[k] = l; drawLogs(k); const x = $('[data-lg="undo"]', box); x.focus({ preventScroll: true }); const r = x.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - 70) x.scrollIntoView({ block: 'center', behavior: 'instant' }); return; }
  if (w === 'undo') { const { _sbid, ...l } = undo[k]; undo[k] = null; await (k === 'body' ? forgeDB.addBody(l) : forgeDB.addWorkout(l)); drawLogs(k); toast('Put back'); return; }
  /* everything at once: a second tap, and a backup file first */
  if (w === 'clear') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete them all. A backup file is saved first.'; return; } try { await window.forgeStore.backup(); } catch { toast('The backup did not save, so nothing was deleted'); return; } await (k === 'body' ? forgeDB.clearBody() : forgeDB.clearWorkout()); undo[k] = null; drawLogs(k); toast('Deleted. The backup file has them'); }
}
const renderBodyLogs = () => drawLogs('body'), renderWorkoutLogs = () => drawLogs('workout');

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
}
window.addEventListener('forge:view', e => { if (e.detail === 'log') { most.body = most.workout = 20; undo.body = undo.workout = null; drawLogs('body'); drawLogs('workout'); } });
window.addEventListener('forge:data', () => { if (document.body.dataset.view === 'log') { drawLogs('body'); drawLogs('workout'); } });
function activateTrackerTab(k) {
  if (!$(`#tab-${k}`)) k = 'body'; $$('.ttab').forEach(t => { const on = t.dataset.tab === k; t.classList.toggle('active', on); t.setAttribute('aria-pressed', on); }); $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + k));
}

/* ───────── calculators ───────── */
function initRMCalc() {
  const RM_ZONES = [
    { pct: 100, reps: '1', use: 'True max — testing only' },
    { pct: 95,  reps: '2', use: 'Peak strength' },
    { pct: 90,  reps: '3-4', use: 'Strength (RPE 9)' },
    { pct: 85,  reps: '5-6', use: 'Strength-hypertrophy' },
    { pct: 80,  reps: '7-8', use: 'Hypertrophy' },
    { pct: 75,  reps: '9-10', use: 'Hypertrophy' },
    { pct: 70,  reps: '11-12', use: 'Volume / endurance' },
    { pct: 65,  reps: '13-15', use: 'Metabolic / pump' },
    { pct: 60,  reps: '16-20', use: 'Warm-up / technique' },
  ];

  $('#calcRM').addEventListener('click', () => {
    const w = parseFloat($('#rmWeight').value);
    const r = parseInt($('#rmReps').value);
    if (!w || !r || r < 1) { toast('Enter weight and reps'); return; }

    // Epley formula: 1RM = w × (1 + r/30)
    const oneRM = r === 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10;

    $('#rmResult').innerHTML = `
      <div class="tr-val">${oneRM}<span style="font-size:16px;color:var(--dim);">kg</span></div>
      <div class="tr-label">ESTIMATED 1RM (EPLEY)</div>
    `;

    const table = $('#rmTable');
    table.style.display = '';
    $('#rmTableBody').innerHTML = RM_ZONES.map(z => {
      const kg = Math.round(oneRM * z.pct / 100 * 10) / 10;
      const isClose = Math.abs(kg - w) < 2.5;
      return `<tr><td>${z.pct}%</td><td class="${isClose ? 'rm-highlight' : ''}">${kg}kg</td><td>${z.reps}</td><td style="color:var(--muted)">${z.use}</td></tr>`;
    }).join('');
  });
}

/* ══════════════════════════════════════
   PLATE CALCULATOR
   ══════════════════════════════════════ */

function initPlateCalc() {
  const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

  $('#calcPlates').addEventListener('click', () => {
    const target = parseFloat($('#plateWeight').value);
    const barW = parseFloat($('#plateBar').value) || 20;
    if (!target || target < barW) { toast('Weight must be more than bar'); return; }

    let perSide = (target - barW) / 2;
    const plates = [];
    PLATES.forEach(p => {
      while (perSide >= p - 0.01) {
        plates.push(p);
        perSide -= p;
      }
    });

    // Visual
    const vizEl = $('#plateViz');
    let vizHTML = '';
    // Left side (reversed)
    [...plates].reverse().forEach(p => {
      vizHTML += `<div class="plate-disc" data-kg="${p}">${p}</div>`;
    });
    vizHTML += '<div class="plate-collar"></div>';
    vizHTML += '<div class="plate-bar"></div>';
    vizHTML += '<div class="plate-collar"></div>';
    plates.forEach(p => {
      vizHTML += `<div class="plate-disc" data-kg="${p}">${p}</div>`;
    });
    vizEl.innerHTML = vizHTML;

    // Text
    const textEl = $('#plateText');
    if (plates.length === 0) {
      textEl.innerHTML = '<div style="color:var(--acid);font-size:12px;">Just the bar! ('+barW+'kg)</div>';
    } else {
      const counts = {};
      plates.forEach(p => { counts[p] = (counts[p] || 0) + 1; });
      textEl.innerHTML = '<div style="width:100%;text-align:center;font-size:10px;color:var(--acid);letter-spacing:2px;margin-bottom:8px;">EACH SIDE</div>' +
        Object.entries(counts).map(([kg, n]) =>
          `<div class="plate-item"><span>${n}×</span> ${kg}kg</div>`
        ).join('') +
        `<div style="width:100%;text-align:center;font-size:10px;color:var(--muted);margin-top:8px;">Total: ${target}kg (bar ${barW}kg + ${((target-barW)/2).toFixed(1)}kg each side)</div>`;
    }
  });
}

/* ───────── exercise videos ───────── */
function openVideo(name) {
  const id = window.forgeData.VIDEOS[name]; if (!id) return;
  $('#videoFrame').src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0'; $('#videoTitle').textContent = name;
  $('#videoOverlay').classList.add('active'); document.body.style.overflow = 'hidden';
}
function closeVideo() { $('#videoOverlay').classList.remove('active'); $('#videoFrame').src = ''; document.body.style.overflow = ''; }

/* ───────── welcome, loading screen ───────── */
function welcome() {
  const m = $('#welcomeModal'), close = () => { if (!m.classList.contains('open')) return; m.classList.remove('open'); m.inert = true; localStorage.setItem('forge_welcomed', '1'); };
  $$('[data-close-welcome], #welcomeStart, #welcomeSkip').forEach(b => b.addEventListener('click', close));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; close(); if ($('#videoOverlay').classList.contains('active')) closeVideo(); });
  if (!localStorage.getItem('forge_welcomed')) setTimeout(() => { m.inert = false; m.classList.add('open'); const b = $('#welcomeStart'), take = n => setTimeout(() => { if (!m.classList.contains('open') || m.contains(document.activeElement)) return; b.focus({ preventScroll: true }); if (n) take(n - 1); }, 120); take(40); /* a button still hidden by the fade takes no focus, and a slow phone needs longer: ask until it does */ }, 800);
}
function loader() {
  const l = $('#forgeLoader'); if (!l) return; let gone = false;
  const hide = () => { if (gone) return; gone = true; l.classList.add('done'); setTimeout(() => l.remove(), 1000); }, go = () => setTimeout(hide, Math.max(0, 700 - performance.now()));
  setTimeout(go, 0); /* every screen is drawn by then */
}

window.forgeOpenVideo = openVideo;
window.forgeAPI = { ...window.forgeData, EXERCISE_VIDEOS: window.forgeData.VIDEOS, forgeDB, renderBodyLogs, renderWorkoutLogs, activateTrackerTab };
document.addEventListener('DOMContentLoaded', () => {
  welcome(); initTracker(); initRMCalc(); initPlateCalc(); loader();
  $('#videoClose').addEventListener('click', closeVideo); $('#videoOverlay').addEventListener('click', e => { if (e.target.id === 'videoOverlay') closeVideo(); });
});
})();
