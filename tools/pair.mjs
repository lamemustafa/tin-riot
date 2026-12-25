// Two browsers meet through the real relays and play one match. node tools/pair.mjs [host engine] [guest engine] [address]
import { launch } from './browser.mjs'
const [a = 'chromium', b = a, at = 'http://127.0.0.1:4480/'] = process.argv.slice(2)
const checks = [], ok = (what, good, more = '') => { checks.push(good); console.log(good ? 'pass' : 'FAIL', what, more) }
const until = async (page, fn, ms = 30000, arg) => { const t = Date.now(); try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return Date.now() - t } catch { return -1 } }
const errors = [], open = async (engine) => {
  const browser = await launch(engine), context = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, deviceScaleFactor: 1 }), page = await context.newPage()
  await page.addInitScript(() => { const C = window.AudioContext || window.webkitAudioContext; if (C) C.prototype.resume = () => Promise.resolve() })
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); return { browser, page }
}
const host = await open(a), guest = await open(b)
const text = (p) => p.evaluate(() => document.getElementById('menu').innerText.replace(/\s+/g, ' ').slice(0, 260))
const state = (p) => p.evaluate(() => { const w = riot.match.world; return { mode: riot.mode, me: riot.match.me, phase: w.phase, left: +w.left.toFixed(1), points: w.fighters.map((f) => f.points).join(), silent: riot.match.silent, minded: !!riot.match.minded, at: w.fighters.slice(0, 2).map((f) => [Math.round(f.x), Math.round(f.y)]) } })
try {
  await host.page.goto(at); await until(host.page, () => window.riot)
  await host.page.click('[data-do=friend]'); await host.page.waitForSelector('[data-do=share]')
  const link = await host.page.evaluate(() => riot.together.link())
  ok('the link holds a ten letter code', /#[A-Z2-9]{10}$/.test(link))
  await guest.page.goto(link)
  const met = await until(host.page, () => document.querySelector('[data-do=start]'), 45000)
  ok('the two meet through the relays', met >= 0, `${met} ms`)
  if (met < 0) { console.log('host:', await text(host.page)); console.log('guest:', await text(guest.page)); throw Error('never met') }
  await until(guest.page, () => riot.together.friend); console.log('guest sees:', await text(guest.page))
  await guest.page.fill('.name input', 'Bo'); ok('a new name reaches the other phone', await until(host.page, () => /Bo is in/.test(document.getElementById('menu').innerText), 5000) >= 0)
  if (process.env.SHOTS) { await host.page.screenshot({ path: 'shots/room-host.png' }); await guest.page.screenshot({ path: 'shots/room-guest.png' }) }
  await host.page.click('[data-do=start]')
  ok('the match starts on both', await until(guest.page, () => riot.mode === 'match' && riot.match.me === 'b') >= 0 && (await state(host.page)).mode === 'match')
  await until(guest.page, () => riot.match.world.phase === 'play')
  // The guest walks left with a real thumb; the host must see it happen.
  const was = await state(host.page)
  await guest.page.evaluate(() => { const o = { mx: -1, my: -1, ax: 0, ay: 0, fire: false }, real = riot.input.read; riot.input.read = (...x) => ({ ...real(...x), ...o }) })
  await guest.page.waitForTimeout(2500); const now = await state(host.page), there = await state(guest.page)
  ok('the host sees the guest move', Math.hypot(now.at[1][0] - was.at[1][0], now.at[1][1] - was.at[1][1]) > 60, JSON.stringify([was.at[1], now.at[1], there.at[1]]))
  console.log('quiet steps on guest', there.silent, 'late', await guest.page.evaluate(() => riot.match.late))
  const direct = await guest.page.evaluate(async () => { const t = riot.match.silent; await new Promise((r) => setTimeout(r, 1500)); return [t, riot.match.silent] })
  ok('pictures keep coming', direct[1] < 30, direct.join())
  // The guest's page reloads in the middle of the match and comes back into it.
  await guest.page.reload(); await until(guest.page, () => window.riot)
  const taken = await until(host.page, () => riot.match.minded, 30000); ok('a bot takes over while the guest is gone', taken >= 0, `${taken} ms`)
  const back = await until(guest.page, () => riot.mode === 'match' && riot.match.me === 'b' && riot.match.world.phase === 'play', 45000); ok('the guest gets back into the same match', back >= 0, `${back} ms`)
  if (back < 0) console.log('host', JSON.stringify(await state(host.page)), 'guest', await text(guest.page))
  ok('the bot hands the robot back', await until(host.page, () => !riot.match.minded, 15000) >= 0)
  await until(host.page, () => riot.match.world.fighters.filter((f) => f.points > 0).length > 1, 60000)
  const running = [await state(host.page), await state(guest.page)]; console.log('mid match', running[0].points, '|', running[1].points)
  await host.page.evaluate(() => { riot.match.world.left = 3 })
  const over = await until(guest.page, () => riot.mode === 'over', 40000); await until(host.page, () => riot.mode === 'over', 20000)
  const [p, q] = [await state(host.page), await state(guest.page)]
  ok('both reach the end with the same score', over >= 0 && p.points === q.points, `${p.points} | ${q.points}`)
  console.log('host sees:', await text(host.page)); console.log('guest sees:', await text(guest.page))
  await guest.page.click('[data-do=again]'); ok('the host is told the guest wants another', await until(host.page, () => /wants another/.test(document.getElementById('menu').innerText), 8000) >= 0)
  await host.page.click('[data-do=again]'); ok('a second match starts on both', await until(guest.page, () => riot.mode === 'match' && riot.match.world.left > 170, 10000) >= 0)
  await host.page.click('#stop'); await host.page.click('[data-do=leave]')
  ok('the guest is told when the host leaves', await until(guest.page, () => riot.mode === 'home' && /left/.test(document.getElementById('menu').innerText), 8000) >= 0, await text(guest.page))
  ok('no page errors', !errors.length, errors.join(' / '))
} catch (e) { console.log('stopped:', String(e).slice(0, 300)); checks.push(false) } finally { await host.browser.close(); await guest.browser.close() }
console.log(`${checks.filter(Boolean).length} of ${checks.length} passed`); process.exit(checks.every(Boolean) ? 0 : 1)
