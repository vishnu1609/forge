/* FORGE reminders: repeating alerts saved to the phone's own calendar, so they work offline and with the app closed. Nothing is sent anywhere. */
(function () {
'use strict';
const U = () => window.forgeUI, D = () => window.forgeStore, $ = s => document.querySelector(s), DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const KINDS = [['train', 'Workout', 'Mon, Tue, Thu, Fri and Sat', '18:00', [1, 2, 4, 5, 6], 'Time to train', 'Open FORGE and press Start.'], ['weigh', 'Weigh-in', 'Mon, Wed and Fri', '07:00', [1, 3, 5], 'Weigh in', 'Before breakfast, then save it in FORGE.'], ['supps', 'Supplements', 'Every day', '09:00', [0, 1, 2, 3, 4, 5, 6], 'Supplements', 'Tick them off in FORGE.'], ['food', 'Log your food', 'Every day', '21:30', [0, 1, 2, 3, 4, 5, 6], 'Log today’s food', 'Two minutes in FORGE.'], ['week', 'Week report', 'Sunday', '19:00', [0], 'Your week is ready', 'Play it in FORGE.']];
const saved = () => D().get('reminders', {}), pad = n => String(n).padStart(2, '0');
function open() {
  const s = saved(); U().openSheet(`<p class="fx-note">Pick what you want and add it to your calendar. The alerts arrive even when FORGE is closed.</p><form class="fx-form rm" data-form="remind">${KINDS.map(([k, t, when, at]) => { const o = s[k] || { on: k === 'train' || k === 'weigh', at }; return `<div class="rm-row"><label><input type="checkbox" name="${k}" ${o.on ? 'checked' : ''}><i aria-hidden="true"></i><span><b>${t}</b>${when}</span></label><input type="time" name="${k}At" value="${/^\d\d:\d\d$/.test(o.at) ? o.at : at}" aria-label="${t} time"></div>`; }).join('')}<p class="fx-err" id="rmErr" role="alert" hidden></p><button class="fx-go wide">Add to calendar</button></form><details class="fx-more"><summary>Change or remove them</summary><p>To change a time, set it here and add again. Your calendar updates the old one if it can. If you see two, delete the older. On a new phone, your times come back when you sign in: press Add to calendar once. To stop one, open it in your calendar and choose Delete All Future Events.</p></details>`, { title: 'Reminders', kind: 'upper', form: true });
}
const fold = l => { const o = []; while (l.length > 70) { o.push(l.slice(0, 70)); l = ' ' + l.slice(70); } return o.concat(l).join('\r\n'); };
function ics(set, now) {
  const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FORGE//Reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  KINDS.forEach(([k, , , , days, t, s]) => {
    const o = set[k]; if (!o || !o.on) return; const [h, m] = o.at.split(':').map(Number), d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m); while (!days.includes(d.getDay()) || d <= now) d.setDate(d.getDate() + 1);
    const at = x => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`, e = new Date(d.getTime() + 6e5);
    out.push('BEGIN:VEVENT', `UID:forge-${k}@forge.app`, `SEQUENCE:${Math.floor(now / 1000) - 1700000000}`, `DTSTAMP:${z(now)}`, `DTSTART:${at(d)}`, `DTEND:${at(e)}`, days.length === 7 ? 'RRULE:FREQ=DAILY' : `RRULE:FREQ=WEEKLY;BYDAY=${days.map(x => DAYS[x]).join(',')}`, `SUMMARY:${t}`, `DESCRIPTION:${s}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT');
  });
  return out.concat('END:VCALENDAR', '').map(fold).join('\r\n');
}
document.addEventListener('click', e => { if (e.target.closest('[data-remind]')) open(); });
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form="remind"]'); if (!f) return; e.preventDefault(); const set = {}; KINDS.forEach(([k, , , at]) => { set[k] = { on: f.elements[k].checked, at: f.elements[k + 'At'].value || at }; });
  if (!Object.values(set).some(x => x.on)) { const m = $('#rmErr'); m.textContent = 'Turn on at least one.'; m.hidden = false; return; } D().put('reminders', set);
  const file = new File([ics(set, new Date())], 'forge-reminders.ics', { type: 'text/calendar' }); U().dirty(false);
  const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); U().closeSheet(true); U().toast('Open the file to add them');
});
window.forgeRemind = { open, ics };
})();
