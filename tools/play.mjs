// Plays the real page at phone size, silent, and says what went wrong. node tools/play.mjs [chromium|webkit] [held|wide|small|upright] [address]
// held: a phone held upright, where the page turns itself. upright: the same phone with "Play upright" on.
import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
const engine = process.argv[2] || 'chromium', only = process.argv[3], address = process.argv[4] || 'http://127.0.0.1:4480/'
const shapes = [['held', 390, 844], ['wide', 844, 390], ['small', 375, 550], ['upright', 390, 844]].filter((s) => !only || s[0] === only)
if (!shapes.length) {
  console.error('Choose held, wide, small or upright, or omit the size to test all four.')
  process.exit(1)
}
mkdirSync('shots', { recursive: true })
const browser = await launch(engine), bad = []
let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${more}`) }
for (const [label, width, height] of shapes) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage()
  page.on('pageerror', (e) => bad.push(`${label}: ${e.message} ${e.stack?.split('\n')[1] || ''}`)); page.on('console', (m) => { if (m.type() === 'error') bad.push(`${label}: ${m.text()}`) })
  const shot = (n) => page.screenshot({ path: `shots/${engine}-${label}-${n}.png` })
  if (label === 'upright') await page.addInitScript(() => localStorage.setItem('tin-riot-1', JSON.stringify({ upright: true })))
  const t = Date.now(); await page.goto(address); await page.waitForFunction(() => window.riot && !document.getElementById('wait'), null, { timeout: 20000 }); console.log(`${label}: ready in ${Date.now() - t} ms`)
  check('nothing sticks out sideways', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const turned = await page.evaluate(() => riot.stage.turned); check('the game lies sideways', turned === (label === 'held' || label === 'small'))
  const wide = turned ? height : width, high = turned ? width : height
  await page.waitForTimeout(500); await shot('home')
  await page.evaluate(() => [...document.querySelectorAll('#menu button')].find((b) => /^play/i.test(b.textContent.trim())).click())
  await page.waitForTimeout(400); check('Play starts a match', await page.evaluate(() => riot.mode === 'match'))
  await shot('teach')
  check('the two lesson cards do not cover each other', await page.evaluate(() => { const [a, b] = [...document.querySelectorAll('#teach div')].map((d) => [d.offsetLeft, d.offsetLeft + d.offsetWidth]).sort((p, q) => p[0] - q[0]); return a[1] <= b[0] }))
  await page.evaluate(() => { for (let i = 0; i < 200; i++) riot.advance(1 / 60, i % 20 > 0) })
  // two thumbs at once, sent as real pointer events with different ids
  const thumb = (type, id, x, y) => page.evaluate(([type, id, x, y]) => { const at = document.elementFromPoint(x, y) || document.body; (type === 'pointerdown' ? at : window).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 })) }, [type, id, ...(turned ? [width - y, x] : [x, y])])
  const y = high * .72
  await thumb('pointerdown', 1, wide * .2, y); await thumb('pointerdown', 2, wide * .75, y - 60)
  await thumb('pointermove', 1, wide * .2 + 20, y - 45); await thumb('pointermove', 2, wide * .75 - 48, y - 62)
  const two = await page.evaluate(() => { const f = riot.match.mine, y0 = f.y, n0 = f.fired; let up = 0; for (let i = 0; i < 24; i++) { riot.advance(1 / 60); up = Math.max(up, y0 - riot.match.mine.y) } return { up, fired: f.fired - n0 } })
  check('both thumbs work at once', two.up > 20 && two.fired > 0, JSON.stringify(two))
  await shot('fight'); await thumb('pointerup', 1, 0, 0); await thumb('pointerup', 2, 0, 0)
  // the rest of the match, fast, with a simple stand-in for a person
  const end = await page.evaluate(async () => {
    const far = riot.match.far; let n = 0, most = 0, long = 0
    while (riot.mode === 'match' && n < 16000) {
      const w = riot.match.world, f = riot.match.mine, foe = w.fighters.filter((e) => e !== f && e.dead <= 0).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]
      const dx = foe ? foe.x - f.x : 1, dy = foe ? foe.y - f.y : 0, d = Math.hypot(dx, dy) || 1
      far.a = { mx: Math.sign(dx) * (d > 160 ? 1 : -.6), my: dy < 20 && n % 90 < 60 ? -1 : 0, ax: dx / d, ay: dy / d, fire: d < 480, dash: n % 170 === 0, bomb: n % 400 === 0, assist: 1 }
      const t = performance.now(); riot.advance(1 / 60, n % 60 > 0); const ms = performance.now() - t; most = Math.max(most, ms); if (ms > 16) long++
      if (++n % 240 === 0) await new Promise(requestAnimationFrame)
    }
    return { mode: riot.mode, frames: n, slowestTurnMs: Math.round(most), over16ms: long, bits: riot.scene.count() }
  })
  check('a full match runs to its end', end.mode === 'over', JSON.stringify(end))
  await page.waitForTimeout(700); await shot('over')
  check('the last screen offers another go', await page.evaluate(() => /again/i.test(document.getElementById('menu').textContent)))
  check('the record is kept', await page.evaluate(() => riot.saved.matches === 1))
  check('no sound got out', await page.evaluate(() => typeof keptSilent === 'number'), await page.evaluate(() => `closed ${keptSilent}`))
  await page.close()
}
check('no errors on the page', !bad.length, [...new Set(bad)].slice(0, 6).join('\n'))
await browser.close(); process.exit(failed ? 1 : 0)
