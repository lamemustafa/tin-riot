// Plays a match and takes pictures of busy moments, one per gun. node tools/moments.mjs [tall|wide]
import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
mkdirSync('shots', { recursive: true })
const label = process.argv[2] || 'tall', [width, height] = label === 'tall' ? [390, 844] : [844, 390]
const browser = await launch('chromium'), page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage()
page.on('pageerror', (e) => console.log('page error', e.message))
await page.goto('http://127.0.0.1:4480/'); await page.waitForFunction(() => window.riot && !document.getElementById('wait'))
await page.evaluate(() => { riot.saved.taught = true; [...document.querySelectorAll('#menu button')].find((b) => /^play/i.test(b.textContent.trim())).click() })
// the page's own clock stands still while a picture is taken
await page.evaluate(() => { const real = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (window.held ? 0 : real.call(window, f)) })
const seen = []
for (const want of ['bellows', 'rattler', 'longneck', 'kettle', 'magpie', 'overdrive']) {
  const got = await page.evaluate(async (want) => {
    const far = riot.match.far; let n = 0
    while (riot.mode === 'match' && n < 11000) {
      const w = riot.match.world, f = riot.match.mine, foe = w.fighters.filter((e) => e !== f && e.dead <= 0).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]
      if (want !== 'overdrive' && f.gun !== want && f.dead <= 0) { f.gun = want; f.ammo = 60 }
      const dx = foe ? foe.x - f.x : 1, dy = foe ? foe.y - f.y : 0, d = Math.hypot(dx, dy) || 1
      far.a = { mx: Math.sign(dx) * (d > 160 ? 1 : -.6), my: dy < 20 && n % 90 < 60 ? -1 : 0, ax: dx / d, ay: dy / d, fire: d < 480, dash: n % 170 === 0, bomb: n % 300 === 0, take: false, assist: 1 }
      riot.advance(1 / 60, n % (want === 'overdrive' && riot.match.world.left > 29 ? 90 : 6) > 0); n++
      const near = w.fighters.filter((e) => e !== f && e.dead <= 0 && Math.hypot(e.x - f.x, e.y - f.y) < 330).length
      const shots = w.shots.filter((s) => Math.hypot(s.x - f.x, s.y - f.y) < 380).length
      if (n > 200 && f.dead <= 0 && f.safe <= 0 && near >= 2 && shots >= 5 && d > 90 && (want !== 'overdrive' || w.left < 28)) { window.held = true; riot.advance(1 / 60); return { n, near, shots, left: Math.round(w.left) } }
      if (n % 300 === 0) await new Promise((r) => setTimeout(r))
    }
    return null
  }, want)
  if (!got) { console.log(want, 'not found'); break }
  seen.push(want); console.log(want, JSON.stringify(got)); await page.screenshot({ path: `shots/moment-${label}-${want}.png` })
  await page.evaluate(() => { window.held = false })
}
await browser.close()
