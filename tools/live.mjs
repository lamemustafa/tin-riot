// Plays the public page in real time, using only what a player can see and touch. Takes a whole match.
// node tools/live.mjs [solo|pair] [engine] [second engine] [address]
import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
const [kind = 'solo', a = 'chromium', b = a, at = 'https://lamemustafa.github.io/tin-riot/'] = process.argv.slice(2), errors = [], opened = []
let failed = 0
const ok = (name, yes, more = '') => { if (!yes) failed++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name} ${more}`) }
const until = async (page, fn, ms = 30000) => { const t = Date.now(); try { await page.waitForFunction(fn, null, { timeout: ms, polling: 200 }); return Date.now() - t } catch { return -1 } }
mkdirSync('shots', { recursive: true })
async function open(engine, address) {
  const browser = await launch(engine); opened.push(browser)
  const page = await (await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage()
  page.on('pageerror', (e) => errors.push(`${engine}: ${e.message}`)); page.on('console', (m) => { if (m.type() === 'error') errors.push(`${engine}: ${m.text().slice(0, 160)}`) })
  await page.addInitScript(() => {
    const keep = (v) => { window.sentLink = v?.url || v; return Promise.resolve() }
    Object.defineProperty(navigator, 'share', { value: keep, configurable: true })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: keep }, configurable: true })
  })
  const t = Date.now(); await page.goto(address); ok(`${engine} loads`, await until(page, () => !document.getElementById('wait') && document.querySelector('#menu button')) >= 0, `${Date.now() - t} ms`)
  ok(`${engine} fits 390 pixels`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); return page
}
// Two thumbs that wander: move, fly, aim round the circle and fire.
const thumbs = (page) => page.evaluate(() => {
  const H = innerHeight, W = innerWidth, on = !!document.querySelector('#stage.turned'), w = on ? H : W, h = on ? W : H
  const send = (type, id, sx, sy) => { const [x, y] = on ? [W - sy, sx] : [sx, sy]; const el = type === 'pointerdown' ? document.elementFromPoint(x, y) || document.body : window; el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 })) }
  const y = h * .72, l = w * .2, r = w * .75; let n = 0
  send('pointerdown', 1, l, y); send('pointerdown', 2, r, y - 60)
  setInterval(() => { n++; const s = n / 9; send('pointermove', 1, l + Math.sin(s / 3) * 45, y - 25 + Math.cos(s) * 40); send('pointermove', 2, r + Math.cos(s / 2) * 48, y - 60 + Math.sin(s / 2) * 48) }, 90)
})
const clock = (page) => page.evaluate(() => document.querySelector('.clock b')?.textContent)
const over = () => !!document.querySelector('#menu [data-do=again]')
try {
  const one = await open(a, at); let two
  if (kind === 'pair') {
    await one.click('[data-do=friend]'); await one.waitForSelector('[data-do=share]'); await one.click('[data-do=share]')
    ok('the share button gives a link to this page', await until(one, () => window.sentLink, 5000) >= 0)
    const link = await one.evaluate(() => window.sentLink); ok('the link opens this address', link?.startsWith(at + '#'))
    two = await open(b, link); const met = await until(one, () => document.querySelector('[data-do=start]'), 45000); ok('the two meet', met >= 0, `${met} ms`)
    if (met < 0) throw Error('never met')
    await one.waitForTimeout(500); await one.click('[data-do=start]')
  } else await one.click('[data-do=play]')
  const pages = [one, two].filter(Boolean)
  for (const p of pages) ok('the clock is running', await until(p, () => /^2:5\d$/.test(document.querySelector('.clock b')?.textContent), 25000) >= 0)
  for (const p of pages) await thumbs(p)
  await one.waitForTimeout(45000)
  for (const [i, p] of pages.entries()) { console.log(`clock ${await clock(p)}, silent ${await p.evaluate(() => window.keptSilent > 0)}`); await p.screenshot({ path: `shots/live-${kind}-${i}.png` }) }
  for (const [i, p] of pages.entries()) { ok('the match runs to its end', await until(p, over, 230000) >= 0); await p.screenshot({ path: `shots/live-${kind}-${i}-end.png` }); console.log((await p.evaluate(() => document.getElementById('menu').innerText)).replace(/\s+/g, ' ').slice(0, 220)) }
} catch (e) { failed++; console.log('FAIL', e.message.slice(0, 300)) }
ok('no page errors', !errors.length, errors.slice(0, 4).join(' | '))
await Promise.all(opened.map((x) => x.close())); console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0)
