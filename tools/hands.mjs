// Tries every control setting with real touches, silent. node tools/hands.mjs [chromium|webkit] [address]
import { launch } from './browser.mjs'
const engine = process.argv[2] || 'chromium', address = process.argv[3] || 'http://127.0.0.1:4480/'
const browser = await launch(engine), bad = []
let failed = 0
const say = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${more}`) }
await Promise.all([['turned', 390, 844], ['wide', 844, 390], ['small', 375, 550]].map(async ([label, width, height]) => {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true }), page = await context.newPage()
  page.on('pageerror', (e) => bad.push(`${label}: ${e.message}`))
  const open = async () => { await page.goto(address); await page.waitForFunction(() => window.riot && !document.getElementById('wait'), null, { timeout: 20000 }) }
  await open(); const check = (name, ok, more) => say(`${label}: ${name}`, ok, more)
  const turned = await page.evaluate(() => riot.stage.turned), wide = turned ? height : width, high = turned ? width : height
  const press = (what) => page.evaluate((w) => document.querySelector(`#menu ${w}`).click(), what)
  const thumb = (type, id, x, y) => page.evaluate(([type, id, x, y]) => { const at = document.elementFromPoint(x, y) || document.body; (type === 'pointerdown' ? at : window).dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true })) }, [type, id, ...(turned ? [width - y, x] : [x, y])])
  // Middle of a button, in the turned page's own directions.
  const where = (id) => page.evaluate(([id, turned, width]) => { const b = document.querySelector(`.act.${id}`).getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; return turned ? [y, width - x, b.width] : [x, y, b.width] }, [id, turned, width])
  const pull = async (id, x, y) => { const [a, b] = await where(id); await thumb('pointerdown', 7, a, b); await thumb('pointermove', 7, x, y); await thumb('pointerup', 7, x, y); await page.waitForTimeout(60) }
  const near = ([a, b], x, y) => Math.hypot(a - x, b - y) < 12

  await press('[data-do="setup"]'); await press('[data-do="arrange"]')
  const first = await where('dash'); await pull('dash', wide * .7, high * .5)
  const moved = await where('dash'); check('a button goes where it is dragged', near(moved, wide * .7, high * .5), `${first.map(Math.round)} to ${moved.map(Math.round)}`)
  await pull('bomb', -300, 900); const [ex, ey, es] = await where('bomb'); check('a button cannot be lost off the screen', ex > es / 2 && ex < wide && ey > 0 && ey < high, `${Math.round(ex)},${Math.round(ey)}`)
  await open(); await press('[data-do="setup"]'); await press('[data-do="arrange"]')
  check('the place is kept for next time', near(await where('dash'), moved[0], moved[1]))
  await press('[data-do="reset"]'); check('Put them back works', near(await where('dash'), first[0], first[1]))
  await press('[data-do="setup"]')
  const sizes = []; for (const v of [0, 1, 2]) { await press(`[data-set="size"][data-v="${v}"]`); await press('[data-do="arrange"]'); sizes.push((await where('dash'))[2]); await press('[data-do="setup"]') }
  check('three button sizes', sizes[0] < sizes[1] && sizes[1] < sizes[2], sizes.map(Math.round).join(' ')); await press('[data-set="size"][data-v="1"]')
  await press('[data-do="done"]')

  // A match: double tap dashes, one tap does not.
  const go = async () => { await press('[data-do="play"]'); await page.evaluate(() => { for (let i = 0; i < 230; i++) riot.advance(1 / 60, i % 40 > 0) }) }
  const quick = (id, x, y, n) => page.evaluate(async ([id, x, y, n]) => {
    const send = (t) => (t === 'pointerdown' ? document.elementFromPoint(x, y) : window).dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }))
    const f = riot.match.mine; Object.assign(f, { dash: 0, dashWait: 0, dashHeld: false, dead: 0, hp: 130, stun: 0 }); let went = false, began = performance.now()
    for (let i = 0; i < n; i++) { send('pointerdown'); await new Promise((r) => setTimeout(r, 40)); send('pointerup'); await new Promise((r) => setTimeout(r, 40)) }
    for (let i = 0; i < 20; i++) { riot.advance(1 / 60, i > 0); went ||= riot.match.mine.dash > 0 || riot.match.mine.dashWait > 0 }
    return went || (n > 1 && performance.now() - began > 260 ? 'slow' : false)
  }, [id, ...(turned ? [width - y, x] : [x, y]), n])
  const drive = (side) => page.evaluate(() => { const f = riot.match.mine, x0 = f.x, n0 = f.fired; Object.assign(f, { dash: 0, dashWait: 0, dashHeld: false, dead: 0, hp: 130, stun: 0 }); for (let i = 0; i < 20; i++) riot.advance(1 / 60, i > 0); return { dx: riot.match.mine.x - x0, fired: riot.match.mine.fired - n0 } })
  await go()
  const still = await where('dash'); await thumb('pointerdown', 6, still[0], still[1]); await page.waitForTimeout(250); const under = await where('dash'), seen = await page.evaluate(() => getComputedStyle(document.querySelector('.act.dash')).opacity); await thumb('pointerup', 6, 0, 0)
  check('a pressed button stays under the thumb', near(under, still[0], still[1]) && seen > .4, `${still.map(Math.round)} to ${under.map(Math.round)}, seen ${seen}`)
  await page.evaluate(() => { for (let i = 0; i < 110; i++) riot.advance(1 / 60, true) }); check('one tap on the left does not dash', !(await quick(3, wide * .2, high * .6, 1)))
  await page.waitForTimeout(300); let two = 'slow'; for (let i = 0; i < 5 && two === 'slow'; i++) { two = await quick(3, wide * .2, high * .6, 2); if (two === 'slow') await page.waitForTimeout(400) } check('two taps on the left dash', two === true, String(two)) // a busy computer can space the two taps too far apart, so that try does not count
  // Aim stick: a 28 px push fires on Quick and not on Steady.
  const push = async (reach) => { await page.evaluate((r) => { riot.saved.aimReach = r; riot.saved.auto = false; riot.input.layout() }, reach); await thumb('pointerdown', 4, wide * .7, high * .45); await thumb('pointermove', 4, wide * .7 - 28, high * .45); const r = await drive(); await thumb('pointerup', 4, 0, 0); await page.evaluate(() => { for (let i = 0; i < 40; i++) riot.advance(1 / 60, true) }); return r.fired }
  const short = await push(0), long = await push(2); check('Quick fires on a small push, Steady does not', short > 0 && long === 0, `${short} ${long}`)
  // The gun points where the thumb points, in every direction and on a turned screen too.
  const points = []
  for (const [x, y] of [[46, 0], [0, -46], [-46, 0], [30, 34]]) {
    await page.evaluate(() => { riot.saved.help = 0; riot.saved.aimReach = 1; riot.input.layout() })
    await thumb('pointerdown', 4, wide * .7, high * .5); await thumb('pointermove', 4, wide * .7 + x, high * .5 + y)
    const aim = await page.evaluate(() => { for (let i = 0; i < 20; i++) riot.advance(1 / 60, i > 0); Object.assign(riot.match.mine, { dead: 0, hp: 130 }); riot.advance(1 / 60, false); return riot.match.mine.aim }); await thumb('pointerup', 4, 0, 0)
    points.push(Math.abs(Math.atan2(Math.sin(aim - Math.atan2(y, x)), Math.cos(aim - Math.atan2(y, x)))) * 57.3)
  }
  check('the gun points where the thumb points', Math.max(...points) < 4, points.map((v) => v.toFixed(1)).join(' ')); await page.evaluate(() => { riot.saved.help = 2; riot.saved.auto = true })
  // Left-handed: the right side moves, the left side aims, and the buttons change sides.
  await page.evaluate(() => { riot.saved.lefty = true; riot.saved.reach = 1; riot.input.layout() })
  const swap = await where('dash'); check('left-handed puts the buttons on the left', swap[0] < wide * .4, `${Math.round(swap[0])}`)
  await thumb('pointerdown', 5, wide * .8, high * .6); await thumb('pointermove', 5, wide * .8 + 50, high * .6); const right = await drive(); await thumb('pointerup', 5, 0, 0)
  const back = await (async () => { await thumb('pointerdown', 5, wide * .8, high * .6); await thumb('pointermove', 5, wide * .8 - 50, high * .6); const r = await drive(); await thumb('pointerup', 5, 0, 0); return r })()
  check('left-handed moves with the right thumb', (right.dx > 25 || back.dx < -25) && right.fired === 0 && back.fired === 0, `${Math.round(right.dx)} ${Math.round(back.dx)}`)
  await page.evaluate(() => { riot.saved.lefty = false; riot.input.layout(); document.getElementById('stop').click() }); await press('[data-do="leave"]').catch(() => page.evaluate(() => [...document.querySelectorAll('#menu button')].find((b) => /leave/i.test(b.textContent)).click()))
  for (const v of [2, 5]) { await press(`[data-set="minutes"][data-v="${v}"]`); await press('[data-do="play"]'); const t = await page.evaluate(() => riot.match.world.time); check(`${v} minutes gives a ${v} minute match`, Math.abs(t - v * 60) < 1, `${t}`); await page.evaluate(() => { document.getElementById('stop').click(); [...document.querySelectorAll('#menu button')].find((b) => /leave/i.test(b.textContent)).click() }) }
  await context.close()
}))
// Opens again with no connection, and plays.
if (engine === 'chromium') {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'allow' }), page = await context.newPage(), at = address.startsWith('https') ? address : `${address}?offline`
  await page.goto(at); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800); await context.setOffline(true)
  await page.goto(at).catch((e) => bad.push(`offline: ${e.message}`)); await page.waitForFunction(() => !document.getElementById('wait') && document.querySelector('#menu [data-do="play"]'), null, { timeout: 15000 }).catch(() => {})
  await page.evaluate(() => document.querySelector('#menu [data-do="play"]')?.click()); await page.waitForTimeout(700)
  say('opens and starts a match with no connection', await page.evaluate(() => !document.querySelector('#menu [data-do="play"]')?.offsetParent && !!document.querySelector('#stop')))
  await context.close()
}
await browser.close()
for (const b of bad) console.log('ERROR', b)
console.log(failed || bad.length ? `${failed} failed` : 'All passed'); process.exit(failed || bad.length ? 1 : 0)
