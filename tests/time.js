/* moves fake time in quarter seconds. clock.runFor would draw all 60 pictures of every second, which made these tests slow and, on a busy computer, time out */
exports.pass = async (page, ms) => { for (let t = 0; t < ms; t += 250) await page.clock.fastForward(250); };
/* waits until fn gives something, and returns it. page.waitForFunction runs text as code, which the app's content policy rightly forbids */
exports.until = async (page, fn, arg, o = {}) => { const end = Date.now() + (o.timeout || 15000); for (;;) { const v = await page.evaluate(fn, arg); if (v) return v; if (Date.now() > end) throw new Error('waited too long for ' + String(fn).slice(0, 120)); await new Promise(r => setTimeout(r, 60)); } };
/* opens a card that is one line tall on a phone */
exports.unfold = async (page, id) => { const b = page.locator(`[data-fold="${id}"]`); if (await b.getAttribute('aria-expanded') === 'false') await b.click(); };
