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
      $$('.ttab').forEach(t => t.classList.remove('active'));
      $$('.tab-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      $(`#tab-${target}`).classList.add('active');
      if (target === 'heatmap') renderHeatmap();
      if (target === 'pr') renderPRs();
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
    if (!date || (!weight && !waist && !bodyFat)) { toast('Enter date + at least one metric'); return; }
    const entry = { date, weight: weight || null, waist: waist || null, bodyFat: bodyFat || null, muscle: muscle || null, water: water || null, bone: bone || null, bmr: bmr || null, visceral: visceral || null, notes };
    await forgeDB.addBody(entry);
    ['#bWeight','#bWaist','#bBodyFat','#bMuscle','#bWater','#bBone','#bBMR','#bVisceral','#bNotes'].forEach(s => $(s).value = '');
    renderBodyLogs();
    toast('Body metrics logged!');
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
    if (!date || !exercise) { toast('Enter date + exercise name'); return; }
    const entry = { date, session, exercise, weight: weight || 0, sets: sets || 0, reps, id: Date.now() };
    await forgeDB.addWorkout(entry);
    $('#wExercise').value = ''; $('#wWeight').value = ''; $('#wSets').value = ''; $('#wReps').value = '';
    renderWorkoutLogs();
    toast('Workout logged!');
  });

  // Clear buttons
  $$('[data-clear]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const type = btn.dataset.clear;
      if (confirm(`Clear all ${type} logs? This cannot be undone.`)) {
        if (type === 'body') { await forgeDB.clearBody(); renderBodyLogs(); }
        else { await forgeDB.clearWorkout(); renderWorkoutLogs(); }
        toast(`${type} logs cleared`);
      }
    });
  });

  // Backup lives in forge-store.js
  $('#exportBtn').addEventListener('click', () => window.forgeStore.backup());
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await window.forgeStore.restore(f); renderBodyLogs(); renderWorkoutLogs(); });

  renderBodyLogs();
  renderWorkoutLogs();
}

function renderBodyLogs() {
  const logs = getLS('body');
  const tbody = $('#bodyLogBody');
  const empty = $('#bodyEmpty');
  if (logs.length === 0) { tbody.innerHTML = ''; empty.style.display = ''; return; }
  empty.style.display = 'none';
  tbody.innerHTML = logs.map((l, i) => `
    <tr>
      <td>${formatDate(l.date)}</td>
      <td>${l.weight ? esc(l.weight) + ' kg' : '—'}</td>
      <td>${l.waist ? esc(l.waist) + ' in' : '—'}</td>
      <td>${l.bodyFat ? esc(l.bodyFat) + '%' : '—'}</td>
      <td>${l.muscle ? esc(l.muscle) + ' kg' : '—'}</td>
      <td>${l.water ? esc(l.water) + '%' : '—'}</td>
      <td><button class="del-btn" data-type="body" data-idx="${i}">×</button></td>
    </tr>
  `).join('');
  /* columns nobody filled in only push the table off a phone's screen */
  const cols = tbody.closest('table').rows;
  ['waist', 'bodyFat', 'muscle', 'water'].forEach((k, i) => { const none = !logs.some(l => l[k]); for (const r of cols) if (r.cells[i + 2]) r.cells[i + 2].hidden = none; });
  tbody.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      await forgeDB.deleteBody(parseInt(btn.dataset.idx));
      renderBodyLogs();
    });
  });
}

function renderWorkoutLogs() {
  const logs = getLS('workout');
  const tbody = $('#workoutLogBody');
  const empty = $('#workoutEmpty');
  if (logs.length === 0) { tbody.innerHTML = ''; empty.style.display = ''; return; }
  empty.style.display = 'none';
  // Detect PRs
  const prs = detectPRs(logs);
  tbody.innerHTML = logs.map((l, i) => {
    const isPR = prs.some(p => p.exercise === l.exercise && p.date === l.date && p.weight === l.weight);
    return `<tr${isPR ? ' class="pr-row"' : ''}>
      <td>${formatDate(l.date)}</td>
      <td>${esc(l.session || '—')}</td>
      <td>${esc(l.exercise)}${isPR ? ' <span class="pr-badge">PR</span>' : ''}</td>
      <td>${l.weight ? esc(l.weight) + 'kg' : '—'}</td>
      <td>${esc(l.sets || '—')}</td>
      <td>${esc(l.reps || '—')}</td>
      <td><button class="del-btn" data-type="workout" data-idx="${i}">×</button></td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      await forgeDB.deleteWorkout(parseInt(btn.dataset.idx));
      renderWorkoutLogs();
    });
  });
}

function detectPRs(logs) {
  const best = {};
  const prs = [];
  // Process chronologically
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  sorted.forEach(l => {
    if (!l.weight || l.weight <= 0) return;
    const key = String(l.exercise).toLowerCase().trim();
    if (!best[key] || l.weight > best[key]) {
      best[key] = l.weight;
      prs.push({ exercise: l.exercise, weight: l.weight, date: l.date, reps: l.reps });
    }
  });
  return prs;
}

function renderPRs() {
  const logs = getLS('workout');
  const prBody = $('#prBody');
  const prEmpty = $('#prEmpty');
  if (logs.length === 0) { prBody.innerHTML = ''; prEmpty.style.display = ''; return; }
  const prs = detectPRs(logs);
  if (prs.length === 0) { prBody.innerHTML = ''; prEmpty.style.display = ''; return; }
  prEmpty.style.display = 'none';
  // Show latest PR per exercise
  const latest = {};
  prs.forEach(p => { latest[String(p.exercise).toLowerCase().trim()] = p; });
  prBody.innerHTML = Object.values(latest).map(p => `
    <tr><td>${esc(p.exercise)}</td><td class="pr-weight">${esc(p.weight)}kg</td><td>${esc(p.reps || '—')}</td><td>${formatDate(p.date)}</td></tr>
  `).join('');
}

function renderHeatmap() {
  const wrap = $('#heatmapWrap');
  const logs = getLS('workout');
  const sessionDates = new Set(logs.map(l => l.date));
  const today = new Date();
  const now = localDay(today);
  
  // Last 16 weeks = 112 days
  let html = '<div class="heatmap-grid">';
  const dayLabels = ['M','T','W','T','F','S','S'];
  html += '<div class="hm-labels">' + dayLabels.map(d => `<div class="hm-day-label">${d}</div>`).join('') + '</div>';
  html += '<div class="hm-weeks">';
  
  for (let w = 15; w >= 0; w--) {
    html += '<div class="hm-week">';
    for (let d = 0; d < 7; d++) {
      const offset = w * 7 + (6 - d);
      const date = new Date(today);
      date.setDate(date.getDate() - offset);
      const dateStr = localDay(date);
      const isToday = dateStr === now;
      const hasSession = sessionDates.has(dateStr);
      let cls = 'hm-cell';
      if (isToday) cls += ' today';
      if (hasSession) cls += ' has-session';
      html += `<div class="${cls}" title="${dateStr}"></div>`;
    }
    html += '</div>';
  }
  html += '</div></div>';
  wrap.innerHTML = html;
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' });
}
function activateTrackerTab(tabName) {
  $$('.ttab').forEach(t => t.classList.remove('active'));
  $$('.tab-panel').forEach(p => p.classList.remove('active'));
  const tabBtn = $$('.ttab').find(t => t.dataset.tab === tabName);
  if (tabBtn) tabBtn.classList.add('active');
  const panel = $(`#tab-${tabName}`);
  if (panel) panel.classList.add('active');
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
  const m = $('#welcomeModal'), close = () => { if (!m.classList.contains('open')) return; m.classList.remove('open'); localStorage.setItem('forge_welcomed', '1'); };
  $$('[data-close-welcome], #welcomeStart, #welcomeSkip').forEach(b => b.addEventListener('click', close));
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; close(); if ($('#videoOverlay').classList.contains('active')) closeVideo(); });
  if (!localStorage.getItem('forge_welcomed')) setTimeout(() => m.classList.add('open'), 800);
}
function loader() {
  const l = $('#forgeLoader'); if (!l) return; const t0 = performance.now(); let gone = false;
  const hide = () => { if (gone) return; gone = true; l.classList.add('done'); setTimeout(() => l.remove(), 1000); }, go = () => setTimeout(hide, Math.max(0, 900 - (performance.now() - t0)));
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true }); setTimeout(hide, 4000);
}

window.forgeOpenVideo = openVideo;
window.forgeAPI = { ...window.forgeData, EXERCISE_VIDEOS: window.forgeData.VIDEOS, forgeDB, renderBodyLogs, renderWorkoutLogs, activateTrackerTab };
document.addEventListener('DOMContentLoaded', () => {
  welcome(); initTracker(); initRMCalc(); initPlateCalc(); loader();
  $('#videoClose').addEventListener('click', closeVideo); $('#videoOverlay').addEventListener('click', e => { if (e.target.id === 'videoOverlay') closeVideo(); });
});
})();
