// Real taps and rotation. Also exercise denial, backgrounding and the wake
// lock lifecycle with local capability stubs, never on another player's tab.
import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const [engine = 'chromium', at = 'http://127.0.0.1:4480/'] = process.argv.slice(2)
const browser = await launch(engine), errors = []
mkdirSync('shots', { recursive: true })
async function phone(stub = false) {
  const c = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const p = await c.newPage()
  p.setDefaultTimeout(8500)
  p.on('pageerror', (e) => errors.push(e.message))
  if (stub) await p.addInitScript(() => {
    window.locks = [0, 0]
    Object.defineProperty(navigator, 'wakeLock', { value: { async request() {
      window.locks[0]++
      return { async release() { window.locks[1]++ } }
    } } })
    Object.defineProperty(document, 'fullscreenEnabled', { value: true })
    Element.prototype.requestFullscreen = () => Promise.reject(new Error('test denial'))
  })
  await p.goto(at)
  await p.waitForSelector('#wait', { state: 'detached' })
  return p
}
const b = (key) => `#menu [data-do="${key}"]`
async function fit(p, width, height) {
  await p.setViewportSize({ width, height })
  await p.waitForFunction(() => {
    const r = document.getElementById('stage').getBoundingClientRect()
    return Math.abs(r.width - innerWidth) < 2 && Math.abs(r.height - innerHeight) < 2
  }, null, { timeout: 4500 })
  await p.waitForTimeout(150)
  const blocked = await p.evaluate(() => [...document.querySelectorAll('#menu button, #menu input')].filter((el) => {
    const r = el.getBoundingClientRect()
    if (!r.width) return false
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return r.left < -1 || r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || !el.contains(hit)
  }).map((el) => el.dataset.do || el.ariaLabel || el.textContent))
  console.log(width, height, 'blocked', blocked)
  await p.screenshot({ path: `shots/bars-${engine}-${width}x${height}.png`, scale: 'css' })
  return blocked.length
}
try {
  const p = await phone()
  let count = 0
  for (const size of [[844, 390], [844, 292], [667, 270], [550, 375], [390, 844]]) count += await fit(p, ...size)
  await p.tap(b('screen'))
  await p.waitForTimeout(250)
  const result = await p.evaluate(() => document.fullscreenElement || document.webkitFullscreenElement ? 'full' : document.querySelector('dialog[open]') ? 'tips' : 'none')
  console.log('native tap', result)
  assert.notEqual(result, 'none')
  if (result === 'full') await p.tap(b('screen'))
  else await p.tap('dialog button')
  await p.tap(b('play'))
  await p.waitForSelector('#pad.on')
  for (const [width, height] of [[844, 390], [390, 844], [667, 280], [812, 375]]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(390)
    assert.equal(await p.evaluate(() => ['#stop', '.act.dash', '.act.bomb'].every((sel) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect()
      return r.width >= 42 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })), true, 'controls reachable at ' + width)
  }
  if (new URL(at).hostname === '127.0.0.1') {
    const cancelled = await p.evaluate(() => {
      const pad = document.getElementById('pad')
      const touch = (type, id, x) => pad.dispatchEvent(new PointerEvent(type, {
        bubbles: true, pointerType: 'touch', pointerId: id, clientX: x, clientY: 180,
      }))
      touch('pointerdown', 21, 170)
      touch('pointerdown', 22, 600)
      touch('pointermove', 22, 668)
      touch('pointercancel', 21, 170)
      const live = window.riot.input.aiming
      touch('pointercancel', 22, 668)
      touch('pointerdown', 23, 170)
      touch('pointermove', 23, 225)
      const next = window.riot.input.read(1/60, [400, 200])
      touch('pointercancel', 23, 225)
      return [live, window.riot.input.aiming, next.dash, next.fire]
    })
    assert.deepEqual(cancelled, [true, false, false, false])
    console.log('cancel preserves the other thumb and queues no dash or shot')
  }
  await p.tap('#stop')
  await p.tap(b('resume'))
  await p.context().close()
  assert.equal(count, 0, 'all opening choices fit')
  const q = await phone(true)
  await q.tap(b('screen'))
  await q.tap('dialog[open] button')
  await q.tap(b('play'))
  await q.waitForSelector('#pad.on')
  await q.tap('#stop')
  await q.tap(b('resume'))
  await q.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await q.tap(b('resume'))
  await q.tap('#stop')
  await q.tap(b('leave'))
  assert.deepEqual(await q.evaluate(() => window.locks), [3, 3])
  console.log('denial, pause, interruption, return and leave passed')
  assert.deepEqual(errors, [])
} finally { await browser.close() }
