// The awkward moments of finding a friend. node tools/apart.mjs [engine] [address]
import { launch } from './browser.mjs'
const [engine = 'chromium', at = 'http://127.0.0.1:4480/'] = process.argv.slice(2), browser = await launch(engine)
const open = async (url, { blocked, size = [390, 780] } = {}) => { const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true }), p = await c.newPage(); if (blocked) await p.addInitScript(() => { const R = RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor(o) { super({ ...o, iceTransportPolicy: 'relay' }) } } }); await p.goto(url); await p.waitForFunction(() => window.riot); return p }
const host = async (o) => { const p = await open(at, o); await p.click('[data-do=friend]'); await p.waitForSelector('[data-do=share]'); return [p, await p.evaluate(() => riot.together.link())] }
const says = (p, re, ms) => { const t = Date.now(); return p.waitForFunction((re) => new RegExp(re).test(document.querySelector('.say')?.innerText || ''), re, { timeout: ms }).then(() => Date.now() - t, () => -1) }
const words = (p) => p.evaluate(() => document.querySelector('.say')?.innerText)
const results = await Promise.all([
  (async () => { const p = await open(`${at}#ABCDEFGHJK`); const t = await says(p, 'Still looking', 26000); return ['nobody there: advice appears', t > 0, t] })(),
  (async () => { const [p, link] = await host(); await p.evaluate(() => riot.together.seen(false)); await p.waitForTimeout(3000); await p.evaluate(() => riot.together.seen(true)); await p.waitForTimeout(500); const q = await open(link), t = await says(q, 'will start', 40000); return ['host came back from another app: they meet', t > 0, t] })(),
  (async () => { const [, link] = await host({ blocked: true }), q = await open(link, { blocked: true }), t = await says(q, 'Still looking|could not reach', 45000); return ['phones cannot reach each other: said plainly', t > 0, `${t} ${await words(q)}`] })(),
  (async () => { const [p, link] = await host({ size: [844, 390] }), q = await open(link, { size: [844, 390] }); await says(q, 'will start', 40000); await q.screenshot({ path: 'shots/room-wide-guest.png' }); await p.screenshot({ path: 'shots/room-wide-host.png' }); const r = await open(link), t = await says(r, 'already', 30000); await p.click('[data-do=start]'); await p.waitForTimeout(1500); return ['a third person is turned away', t > 0 && await q.evaluate(() => riot.mode === 'match'), t] })(),
])
for (const [what, good, more] of results) console.log(good ? 'pass' : 'FAIL', what, more)
await browser.close(); process.exit(results.every((r) => r[1]) ? 0 : 1)
