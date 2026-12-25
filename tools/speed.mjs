// How heavy a frame is on a slower processor. node tools/speed.mjs [address]
// Only this page's own work is timed. Drawing here is done by software, so the graphics chip's part is not measured.
import { launch } from './browser.mjs'
const at = process.argv[2] || 'http://127.0.0.1:4480/', browser = await launch('chromium')
const shapes = { held: { width: 390, height: 780 }, wide: { width: 844, height: 390 } } // held upright with the picture turned, and held sideways
for (const [shape, viewport] of Object.entries(shapes)) for (const slow of [1, 6]) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage()
  let bytes = 0; const cdp = await c.newCDPSession(p); await cdp.send('Network.enable'); cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow })
  await p.addInitScript(() => {
    window.spent = []; const raf = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); spent.push(performance.now() - a) })
    for (const k of ['drawElementsInstanced', 'drawArraysInstanced', 'drawArrays', 'drawElements', 'bufferSubData', 'clear']) { const g = WebGL2RenderingContext.prototype, was = g[k]; window.gl = 0; g[k] = function (...a) { const t = performance.now(), r = was.apply(this, a); window.gl += performance.now() - t; return r } }
  })
  const began = Date.now(); await p.goto(at); await p.waitForSelector('[data-do=play], [data-do=solo]', { timeout: 60000 }); const ready = Date.now() - began
  await p.click('[data-do=play], [data-do=solo]'); await p.waitForTimeout(5000)
  await p.evaluate(() => { spent.length = 0; window.gl = 0 }); await p.waitForTimeout(12000)
  const r = await p.evaluate(() => { const s = [...spent].sort((a, b) => a - b), q = (n) => +s[Math.floor(s.length * n)].toFixed(1); return { frames: s.length, half: q(.5), most: q(.95), worst: q(.999), gl: +(gl / s.length).toFixed(1), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0 } })
  console.log(`${shape}, slowed ${slow}x: ready ${ready} ms, ${Math.round(bytes / 1024)} KB, frame work ms: middle ${r.half}, 95% ${r.most}, worst ${r.worst}; of it draw calls ${r.gl}; ${r.frames} frames in 12 s; heap ${r.heap} MB`)
  await c.close()
}
await browser.close()
