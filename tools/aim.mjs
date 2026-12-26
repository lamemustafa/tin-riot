// Measures the actual WebGL camera during sustained local fire. It uses the loopback page only.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch } from './browser.mjs'

const address = process.argv[2] || 'http://127.0.0.1:4480/'
const tag = process.argv[3] || 'run'
const out = process.argv[4] || 'shots/aim'
mkdirSync(out, { recursive: true })

const browser = await launch('chromium')
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
const page = await context.newPage()
await page.route('**/*', (route) => {
  const host = new URL(route.request().url()).hostname
  return host === '127.0.0.1' || host === 'localhost' ? route.continue() : route.abort()
})
await page.addInitScript(() => {
  window.aimViews = []
  const original = WebGL2RenderingContext.prototype.uniform4f
  WebGL2RenderingContext.prototype.uniform4f = function (...args) {
    const result = original.apply(this, args)
    // Tin Riot has one vec4 camera-view uniform. The second and third values are its centre.
    if (args.length === 5) window.aimViews.push(args.slice(1))
    return result
  }
})
if (process.env.CALM === '1') await page.addInitScript(() => localStorage.setItem('tin-riot-1', JSON.stringify({ calm: true })))
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(address)
await page.waitForFunction(() => window.riot && !document.getElementById('wait'))
await page.locator('[data-do=play], [data-do=solo]').first().click()
await page.waitForFunction(() => riot.mode === 'match')

const calm = process.env.CALM === '1'
const result = await page.evaluate((calm) => {
  const frames = (events) => {
    aimViews.length = 0
    for (const list of events) {
      riot.scene.after(riot.match.world, list)
      riot.scene.draw(riot.match.world, 1, 1 / 60, { aim: true, watch: riot.match.me })
    }
    return aimViews.slice()
  }
  const delta = (views, first = views[0]) => {
    const canvas = document.getElementById('view'), width = canvas.clientWidth, height = canvas.clientHeight
    let x = 0, y = 0, zoom = 0
    for (const v of views) {
      x = Math.max(x, Math.abs(v[0] - first[0]) / (2 / first[2]) * width)
      y = Math.max(y, Math.abs(v[1] - first[1]) / (2 / -first[3]) * height)
      zoom = Math.max(zoom, Math.abs(v[2] - first[2]) / Math.abs(first[2]) * 100)
    }
    return { xPx: +x.toFixed(2), yPx: +y.toFixed(2), zoomPercent: +zoom.toFixed(3) }
  }
  const f = riot.match.mine
  f.x = 900; f.y = 1270; f.vx = f.vy = 0; f.aim = 0; f.dead = 0
  for (const other of riot.match.world.fighters) if (other !== f) { other.x = 1800; other.y = 1270; other.vx = other.vy = 0; other.dead = 0 }
  for (let i = 0; i < 90; i++) riot.scene.draw(riot.match.world, 1, 1 / 60, { aim: true, watch: f.id })
  const rest = frames([[]])[0]
  const control = delta(frames(Array.from({ length: 24 }, () => [])), rest)
  const guns = ['popper', 'rattler', 'bellows', 'longneck', 'kettle', 'magpie'].map((gun) => {
    // Keep the followed weapon fixed: Longneck's intentional look-ahead is not shot shake.
    for (let i = 0; i < 30; i++) riot.scene.draw(riot.match.world, 1, 1 / 60, { aim: true, watch: f.id })
    const event = { k: 'fire', id: f.id, gun, level: 2, x: f.x, y: f.y, a: f.aim }
    return [gun, delta(frames(Array.from({ length: 24 }, () => [event])), rest)]
  })
  const other = riot.match.world.fighters.find((p) => p !== f)
  const combat = [
    ['hit', [{ k: 'hit', id: f.id, by: other.id, n: 48, x: f.x, y: f.y, px: -220, py: 0, gun: 'bellows' }]],
    ['own-kill', [{ k: 'beat', id: other.id, by: f.id, x: f.x + 30, y: f.y, px: 100, py: 0 }]],
    ['kettle-burst', [{ k: 'burst', id: f.id, gun: 'kettle', x: f.x, y: f.y, r: 105 }]],
    ['combined', [{ k: 'hit', id: f.id, by: other.id, n: 48, x: f.x, y: f.y, px: -220, py: 0, gun: 'bellows' }, { k: 'beat', id: other.id, by: f.id, x: f.x + 30, y: f.y, px: 100, py: 0 }, { k: 'burst', id: f.id, gun: 'kettle', x: f.x, y: f.y, r: 105 }]],
  ].map(([kind, list]) => [kind, delta(frames(Array.from({ length: 24 }, () => list)), rest)])
  riot.scene.reset(riot.match.world, f.id)
  for (let i = 0; i < 90; i++) riot.scene.draw(riot.match.world, 1, 1 / 60, { aim: true, watch: f.id })
  const beforeEffects = riot.scene.count()
  const effects = frames([[{ k: 'fire', id: f.id, gun: 'bellows', level: 2, x: f.x, y: f.y, a: f.aim }]])
  let calmShake = null
  if (calm) { riot.scene.shake?.(1); calmShake = delta(frames(Array.from({ length: 24 }, () => [])), rest) }
  return { control, guns: Object.fromEntries(guns), combat: Object.fromEntries(combat), effects: { particlesAdded: riot.scene.count() - beforeEffects, views: effects.length }, calmShake }
}, calm)
await context.close(); await browser.close()
const steady = (m) => m.xPx <= 0.1 && m.yPx <= 0.1 && m.zoomPercent <= 0.01
const report = { tag, address, result, errors, pass: !errors.length && result.effects.views === 1 && steady(result.control) && result.effects.particlesAdded > 0 && Object.values(result.guns).every(steady) && Object.values(result.combat).every(steady) && (!calm || steady(result.calmShake)) }
writeFileSync(join(out, `${tag}.json`), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report))
process.exit(report.pass ? 0 : 1)
