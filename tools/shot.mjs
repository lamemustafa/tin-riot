// Pictures of the test gallery: node tools/shot.mjs [seconds] [seed]
import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { launch } from './browser.mjs'
const [secs = 12, seed = 3] = process.argv.slice(2).map(Number)
const server = createServer((q, r) => {
  const p = q.url.split('?')[0]
  try { const b = readFileSync('.dev' + (p === '/' ? '/gallery.html' : p)); r.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(b) } catch { r.statusCode = 404; r.end() }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
mkdirSync('shots', { recursive: true })
const browser = await launch()
const shoot = async (name, width, height) => {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 })).newPage()
  const bad = []
  page.on('pageerror', (e) => bad.push(String(e.stack || e).slice(0, 400)))
  page.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 300)))
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForFunction(() => window.play || document.title === 'fail', null, { timeout: 40000 }).catch((e) => bad.push(e.message.slice(0, 100)))
  const out = await page.evaluate(([s, n]) => window.play ? { ...window.play(s, n, 'a'), paintMs: window.paintMs } : null, [secs, seed]).catch((e) => bad.push(e.message.slice(0, 500)))
  await page.screenshot({ path: `shots/${name}.png` })
  console.log(name, JSON.stringify(out), bad.slice(0, 4).join('\n'))
}
await Promise.all([shoot('wide', 844, 390), shoot('tall', 390, 844)])
await browser.close(); server.close()
