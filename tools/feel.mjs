// How well a shaky, slow human thumb gets what it wants from the controls. A model with stated guesses, good for comparing two builds, never a claim about fun.
// node tools/feel.mjs [path to another thumbs.mjs]     guesses: 200 ms late on a surprise, 70 ms otherwise, 70 ms to move, thumb wanders by SHAKE pixels
// Not covered: lifting the aiming thumb for the dash and bomb buttons.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createWorld, step } from '../src/sim/world.mjs'
import { RIVAL_IDS, createMinds, think } from '../src/sim/bots.mjs'
import { MAPS, clear } from '../src/sim/map.mjs'
import { STEP, gunStats, BODY } from '../src/sim/config.mjs'
import { move as body } from '../src/sim/move.mjs'
const { createThumbs } = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2])).href : '../src/ui/thumbs.mjs')
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r())

// One thumb. People follow smooth motion closely and are only late on surprises, so a jump in the wish waits LATE and small changes wait 70 ms.
function thumb(r, shake, late = 0.2, slide = 0.07) {
  const queue = []; let now = 0, due = 0, was = null, w = null, x = 0, y = 0, wx = 0, wy = 0, held = false
  return (sticks, name, wish) => {
    now += STEP; const jump = !wish !== !was || wish && Math.hypot(wish[0] - was[0], wish[1] - was[1]) > 14; was = wish
    due = Math.max(due, now + (jump ? late : Math.min(late, 0.07))); queue.push([due, wish]); while (queue.length && queue[0][0] <= now + 1e-9) w = queue.shift()[1]
    wx += -wx * STEP / 0.3 + gauss(r) * shake * Math.sqrt(2 * STEP / 0.3); wy += -wy * STEP / 0.3 + gauss(r) * shake * Math.sqrt(2 * STEP / 0.3)
    if (!w) { if (held) { sticks.up(name); held = false } x = y = 0; return }
    if (!held) { held = true; x = y = 0; sticks.down(name, 0, 0) }
    const k = 1 - Math.exp(-STEP / slide); x += (w[0] - x) * k; y += (w[1] - y) * k
    sticks.drag(name, x + wx, y + wy)
  }
}
const FLAT = { solids: [{ x: -1e6, y: 1000, w: 2e6, h: 100 }], ledges: [], pads: [] }
const fresh = () => ({ x: 0, y: 978, vx: 0, vy: 0, face: 1, ground: true, fuel: 1, rest: 1, dash: 0, dashWait: 0, dashHeld: false, dx: 0, dy: 0, stun: 0, moved: 0, fell: 0, feather: 0, overclock: 0, air: 0, wasUp: false })
const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1]

// 1. Run along the floor with a thumb that rests TILT degrees above flat, as thumbs do. Any time in the air was not wanted.
function flat(tilt, shake = 4) {
  let air = 0, frames = 0
  for (let i = 0; i < 6; i++) {
    const r = rng(i + 1), t = createThumbs(), left = thumb(r, shake), f = fresh(), c = Math.cos(tilt * Math.PI / 180) * 48, u = -Math.sin(tilt * Math.PI / 180) * 48
    for (let n = 0; n < 900; n++) { f.fuel = 1; left(t, 'move', [n % 300 < 150 ? c : -c, u]); body(f, t.read(STEP, {}), FLAT, STEP); frames++; if (!f.ground) air++ }
  }
  return Math.round(100 * air / frames)
}
// 2. How each height of the thumb turns into climbing speed: the share of its travel that gives a gentle climb or a hover, neither full up nor falling.
function lift() {
  let gentle = 0, all = 0
  for (let u = 0; u <= 48; u++) { const t = createThumbs(), f = { ...fresh(), y: 0, ground: false }; t.down('move', 0, 0); t.drag('move', 0, -u); for (let n = 0; n < 200; n++) { f.fuel = 1; body(f, t.read(STEP, {}), FLAT, STEP); if (f.ground) break } all++; if (f.vy > -BODY.climb * 0.85 && f.vy < 120 && !f.ground) gentle++ }
  return Math.round(100 * gentle / all)
}
// 3. Hold one height, as when trading shots across a gap. A person learns the stick they have, so the best of many habits is taken for each build.
function hover(shake = 4) {
  let best = 1e9
  for (const rest of [-6, -12, -18, -24, -30]) for (const gain of [0.1, 0.25, 0.5]) for (const calm of [0.1, 0.25, 0.4]) {
    let err = 0, n = 0
    for (let i = 0; i < 2; i++) {
      const r = rng(i + 50), t = createThumbs(), left = thumb(r, shake), f = fresh()
      for (let k = 0; k < 600; k++) { f.fuel = 1; left(t, 'move', [0, clampTo(rest - (f.y - 720 + f.vy * calm) * gain, -48, 20)]); body(f, t.read(STEP, {}), FLAT, STEP); if (k > 180) { err += Math.abs(f.y - 720); n++ } }
    }
    best = Math.min(best, err / n)
  }
  return Math.round(best)
}
const clampTo = (v, a, b) => Math.max(a, Math.min(b, v))
// 4. Aim without firing (a half push), then fire (a firm push): shots nobody wanted, shots that did not come, degrees of wobble, and the time to turn the gun right round.
function aiming(shake = 4) {
  let odd = 0, lost = 0, n = 0, off = 0, turn = []
  for (let i = 0; i < 10; i++) {
    const r = rng(i + 90), t = createThumbs(), right = thumb(r, shake)
    for (let k = 0; k < 720; k++) { const firm = k % 240 >= 120, a = 0.3 + i, d = firm ? 46 : 22; right(t, 'aim', [Math.cos(a) * d, Math.sin(a) * d]); const o = t.read(STEP, {}); if (k % 120 > 30) { n++; if (firm && !o.fire) lost++; if (!firm && o.fire) odd++; const e = Math.atan2(o.ay, o.ax) - a; off += (Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) * 180 / Math.PI) } }
    const q = createThumbs(), one = thumb(r, shake, 0); let since = 0; for (let k = 0; k < 240; k++) { one(q, 'aim', [k < 120 ? 46 : -46, 0]); const o = q.read(STEP, {}); if (k >= 120) { since++; if (o.fire && o.ax < -0.9) { turn.push(since * STEP * 1000); break } } }
  }
  return { unwantedFire: Math.round(200 * odd / n) + '%', missingFire: Math.round(200 * lost / n) + '%', wobbleDegrees: +(off / n).toFixed(1), turnGunMs: Math.round(mid(turn)) }
}
// 5. A whole match: a good player's wishes, sent through the thumbs.
function match(shake, heat, slow = 1, games = 10) {
  let fired = 0, landed = 0, wins = 0, downs = 0, fights = [], first = [], time = 0, switches = [], met = 0, missed = 0
  for (let g = 0; g < games; g++) {
    const w = createWorld({ seed: 900 + g, time: 120, count: 0.01, players: RIVAL_IDS.map((b) => ({ id: b, name: b, bot: b })) }), me = w.fighters[g % 6]
    const minds = createMinds(w, heat, g + 1), r = rng(g + 7), t = createThumbs(), left = thumb(r, shake, 0.12 * slow), right = thumb(r, shake, 0.2 * slow)
    minds.get(me.id).level = { react: 0.1, miss: 0, hold: 1, pause: 0, dodge: 0.3, turn: 30 }
    const start = new Map(); let foe = null, since = 0, hit = true
    while (w.phase !== 'over') {
      const input = think(w, minds, STEP), mine = input[me.id]
      if (mine) {
        const gun = gunStats(me.gun, 0), e = w.fighters.filter((o) => o.team !== me.team && o.dead <= 0 && clear(MAPS[w.map], me.x, me.y - 6, o.x, o.y)).map((o) => [Math.hypot(o.x - me.x, o.y - me.y), o]).sort((a, b) => a[0] - b[0])[0]
        const go = e && e[0] < gun.reach * 1.1 ? e[1] : null
        if (go?.id !== foe) { if (!hit) missed++; if (go) met++; foe = go?.id ?? null; since = 0; hit = !go }
        since += STEP
        const m = Math.hypot(mine.mx, mine.my); left(t, 'move', m > .1 ? [mine.mx / Math.max(1, m) * 48, mine.my / Math.max(1, m) * 48] : null)
        const d = e?.[0] || 1; right(t, 'aim', go ? [(go.x - me.x) / d * 46, (go.y - me.y) / d * 46] : null)
        input[me.id] = { ...mine, ...t.read(STEP, { world: w, me }), auto: !process.env.RING, dash: mine.dash, bomb: mine.bomb }
      } else { left(t, 'move', null); right(t, 'aim', null) }
      step(w, input); time += STEP
      for (const v of w.events) {
        if (v.k === 'hit' && v.by === me.id && v.id !== me.id) { if (!start.has(v.id) || w.tick - start.get(v.id)[1] > 240) start.set(v.id, [w.tick, w.tick]); start.get(v.id)[1] = w.tick; if (v.id === foe && !hit) { hit = true; switches.push(since) } }
        if (v.k === 'beat') { if (v.by === me.id && start.has(v.id)) fights.push((w.tick - start.get(v.id)[0]) * STEP); start.delete(v.id) }
      }
    }
    fired += me.fired; landed += me.landed; wins += me.kills; downs += me.deaths
  }
  return { shotsThatHit: Math.round(100 * landed / fired) + '%', winsPerMin: +(wins / (time / 60)).toFixed(1), lossesPerMin: +(downs / (time / 60)).toFixed(1), firstHitToBeat: +mid(fights).toFixed(2), seeThemToHit: +mid(switches).toFixed(2), lookedAtButNeverHit: Math.round(100 * missed / met) + '%' }
}
// Each part runs in its own process, all at once.
const PARTS = {
  run: () => 'in the air while meaning to run, thumb 0/10/20/30 degrees above flat: ' + [0, 10, 20, 30].map((a) => flat(a) + '%').join(' ') + '\nthumb travel that gives a gentle climb: ' + lift() + '% | misses a height by: ' + hover(),
  aim: () => 'aim, shake 4 and 8 ' + JSON.stringify(aiming(4)) + ' ' + JSON.stringify(aiming(8)),
  heat2: () => 'match, heat 2 ' + JSON.stringify(match(4, 2)), heat5: () => 'match, heat 5 ' + JSON.stringify(match(4, 5)),
  perfect: () => 'perfect thumb, heat 5 ' + JSON.stringify(match(0, 5, 0)),
}
if (process.env.PART) console.log(PARTS[process.env.PART]())
else { const { execFile } = await import('node:child_process'); for (const out of await Promise.all(Object.keys(PARTS).map((PART) => new Promise((ok) => execFile(process.execPath, process.argv.slice(1), { env: { ...process.env, PART } }, (e, a, b) => ok(e ? b : a)))))) process.stdout.write(out) }
