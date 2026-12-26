/* moves fake time in quarter seconds. clock.runFor would draw all 60 pictures of every second, which made these tests slow and, on a busy computer, time out */
exports.pass = async (page, ms) => { for (let t = 0; t < ms; t += 250) { await page.clock.fastForward(250); await page.evaluate(() => window.realFrame && new Promise(ok => { window.realFrame(ok); })); } };
/* waits until fn gives something, and returns it. page.waitForFunction runs text as code, which the app's content policy rightly forbids */
exports.until = async (page, fn, arg, o = {}) => { const end = Date.now() + (o.timeout || 15000); for (;;) { const v = await page.evaluate(fn, arg); if (v) return v; if (Date.now() > end) throw new Error('waited too long for ' + String(fn).slice(0, 120)); await new Promise(r => setTimeout(r, 60)); } };
/* opens a card that is one line tall on a phone. Cards slide in as they scroll into view: bring it to the middle and wait until it has stood still for half a second, or the click is aimed at where the card was */
exports.unfold = async (page, id) => { const b = page.locator(`[data-fold="${id}"]`); if (await b.getAttribute('aria-expanded') !== 'false') return; await b.evaluate(e => { const f = window.realFrame || requestAnimationFrame, go = () => e.scrollIntoView({ block: 'center', behavior: 'instant' }); go(); return new Promise(ok => { let was = '', at = performance.now(); const look = () => { const r = e.getBoundingClientRect(), now = [r.x, r.y, r.width].map(Math.round).join(); if (now !== was) { was = now; at = performance.now(); if (r.top < 80 || r.bottom > innerHeight - 90) go(); } if (performance.now() - at > 500) ok(); else f(look); }; look(); }); }); await b.click(); };
/* The fake clock hands out frames too, and owes one for every 16 ms. Where a frame takes longer to draw than that, it falls behind and
   never catches up: the page hangs. So dates and timers are fake, but frames come from the browser. */
const real = new WeakSet();
exports.fake = async (page, how, at) => {
  if (real.has(page)) return page.clock[how](at); real.add(page); const c = page.context();
  await c.addInitScript(() => { window.realFrame = window.requestAnimationFrame.bind(window); window.realStop = window.cancelAnimationFrame.bind(window); });
  await page.clock[how](at);
  await c.addInitScript(() => { window.requestAnimationFrame = f => window.realFrame(() => f(performance.now())); window.cancelAnimationFrame = n => window.realStop(n); });
};
