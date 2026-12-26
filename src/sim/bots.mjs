import { SCRAP, gunStats, tierOf } from './config.mjs'
import { CELL, MAPS, clear, grid } from './map.mjs'
import { clamp, random, turn } from './math.mjs'
import { foes, wants } from './world.mjs'

// Rivals differ in what they want, not only in how well they shoot. Each one can be learned and punished.
export const RIVALS = {
  rivet: { name: 'Rivet', line: 'Runs straight at you', range: 0.45, brave: 0.95, dash: 0.9, bomb: 0.3, greed: 0.3, guns: ['bellows', 'rattler'] },
  dot: { name: 'Dot', line: 'Waits, then one shot', range: 1.5, brave: 0.35, dash: 0.4, bomb: 0.2, greed: 0.4, guns: ['longneck', 'magpie'] },
  gasket: { name: 'Gasket', line: 'Bombs first, looks later', range: 0.85, brave: 0.7, dash: 0.4, bomb: 1, greed: 0.4, guns: ['kettle', 'bellows'] },
  pip: { name: 'Pip', line: 'Steals your scrap', range: 0.9, brave: 0.4, dash: 0.8, bomb: 0.3, greed: 1, guns: ['rattler', 'magpie'] },
  klaxon: { name: 'Klaxon', line: 'Hunts whoever is winning', range: 0.75, brave: 0.85, dash: 0.6, bomb: 0.6, greed: 0.3, guns: ['rattler', 'kettle'], hunts: true },
  moth: { name: 'Moth', line: 'Never touches the ground', range: 1, brave: 0.55, dash: 0.7, bomb: 0.4, greed: 0.5, guns: ['magpie', 'longneck'], floats: true },
}
export const RIVAL_IDS = Object.keys(RIVALS)
export const LEVELS = {
  easy: { react: 0.6, miss: 0.46, hold: 0.4, pause: 0.75, dodge: 0.1, turn: 5 },
  fair: { react: 0.38, miss: 0.27, hold: 0.65, pause: 0.45, dodge: 0.4, turn: 8 },
  mean: { react: 0.22, miss: 0.13, hold: 0.95, pause: 0.22, dodge: 0.8, turn: 12 },
}

// Heat 1 to 10 runs smoothly from easy to mean.
export function heatLevel(heat) {
  const t = (Math.max(1, Math.min(10, heat)) - 1) / 9, k = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55, a = t < 0.45 ? LEVELS.easy : LEVELS.fair, b = t < 0.45 ? LEVELS.fair : LEVELS.mean
  return Object.fromEntries(Object.keys(a).map((n) => [n, a[n] + (b[n] - a[n]) * k]))
}

// `minds` holds what each bot is thinking. It stays outside the world so it never has to be sent anywhere.
export function createMinds(world, level = 'fair', seed = 7) {
  const minds = new Map()
  for (const f of world.fighters) if (f.bot) minds.set(f.id, {
    who: RIVALS[f.bot], level: typeof level === 'number' ? heatLevel(level) : LEVELS[level], seed: (seed * 977 + f.id.length * 31 + minds.size * 7919) | 0,
    think: 0, target: null, seen: 0, goal: null, way: null, aim: f.aim, wob: 0, burst: 0, hush: 0, side: 1, sideFor: 0, stuck: 0, lx: f.x, ly: f.y, burning: true, dashed: 0, vx: 0, vy: 0, shot: -99,
  })
  return minds
}

export function think(world, minds, dt) {
  const out = {}
  for (const f of world.fighters) {
    const m = minds.get(f.id)
    if (m && f.dead <= 0) out[f.id] = decide(world, f, m, minds, dt)
    else if (m) { m.target = null; m.way = null; m.think = 0 }
  }
  return out
}

// Against a person: nobody shoots from outside their picture, and only two rivals shoot at them at a time.
const VIEW = [500, 235], AT_ONCE = 2
function fair(world, minds, f, foe) {
  if (foe.bot) return true
  if (Math.abs(foe.x - f.x) > VIEW[0] || Math.abs(foe.y - f.y) > VIEW[1]) return false
  let n = 0
  for (const [id, o] of minds) if (id !== f.id && o.target === foe.id && world.tick - o.shot < 40) n++
  return n < AT_ONCE
}

function decide(world, f, m, minds, dt) {
  const map = MAPS[world.map], who = m.who, lv = m.level, gun = gunStats(f.gun, tierOf(f.scrap))
  m.think -= dt; m.hush -= dt; m.sideFor -= dt; m.dashed -= dt
  const fresh = m.think <= 0; if (fresh) { m.think = 0.22 + random(m) * 0.16; plan(world, f, m, map, gun) }
  const input = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, bomb: false, take: false }
  const foe = world.fighters.find((e) => e.id === m.target && e.dead <= 0)
  const dist = foe ? Math.hypot(foe.x - f.x, foe.y - f.y) : 1e9
  const sees = foe && dist < 1250 && clear(map, f.x, f.y - 6, foe.x, foe.y - 4)
  m.seen = sees ? m.seen + dt : Math.max(0, m.seen - dt * 2)

  // A rival leads by where you were going at its last thought, so a sudden turn or dash makes it miss.
  if (foe && fresh) { m.vx = foe.vx; m.vy = foe.vy }

  // Feet: follow the way, or circle once in range.
  // Never stand further off than the gun can reach.
  const want = clamp(gun.reach * Math.min(who.range * 0.7, 0.72), 150, 600)
  const close = sees && dist < want && !m.chore
  if (m.sideFor <= 0) { m.sideFor = 0.5 + random(m) * 0.9; m.side = random(m) < 0.5 ? -1 : 1 }
  let tx, ty
  if (close) {
    const away = dist < want * 0.55 ? -1 : 1
    tx = f.x + (away < 0 ? Math.sign(f.x - foe.x || 1) * 160 : m.side * 160)
    ty = who.floats || random(m) < 0.02 ? f.y - 60 : foe.y - 40 - (m.side > 0 ? 70 : 0)
  } else if (m.way?.length) {
    while (m.way.length > 1 && (Math.hypot(m.way[0][0] - f.x, m.way[0][1] - f.y) < 40 || clear(map, f.x, f.y, m.way[1][0], m.way[1][1], 20))) m.way.shift()
    ;[tx, ty] = m.way[0]
    if (m.way.length === 1 && Math.hypot(tx - f.x, ty - f.y) < 26) m.way = null
  } else { tx = f.x + m.side * 120; ty = f.y }
  const gx = tx - f.x, gy = ty - f.y
  if (Math.abs(gx) > 9) input.mx = clamp(gx / 45, -1, 1)
  // Thrust in bursts so the tank lasts, and rest it on the ground when it runs dry.
  if (f.fuel < 0.06) m.burning = false
  else if (f.fuel > (f.ground ? 0.55 : 0.3)) m.burning = true
  const rise = gy < -26 || (gy < 30 && f.vy > 260 && !f.ground)
  if (rise && m.burning && f.vy > -430) input.my = -1
  if (gy > 60 && Math.abs(gx) < 130) input.my = 1
  if (Math.abs(f.x - m.lx) + Math.abs(f.y - m.ly) < 40 * dt) m.stuck += dt
  else m.stuck = Math.max(0, m.stuck - dt * 2)
  m.lx = f.x; m.ly = f.y
  if (m.stuck > 0.5 && !close) { m.side *= -1; m.sideFor = 0.6; m.stuck = 0; m.way = null; m.think = 0; input.mx = m.side; input.my = -1 }

  // Hands: turn towards where the foe will be, with a wobble that settles the longer it is in sight.
  if (sees) {
    const t = Math.min(0.55, dist / gun.speed), drop = gun.gravity ? 0.5 * gun.gravity * t * t : 0
    m.wob += (random(m) - 0.5) * dt * 22 * lv.miss
    m.wob *= 1 - dt * 1.5
    const settle = 1 + 1.4 * Math.exp(-m.seen * 1.6)
    const goal = Math.atan2(foe.y + m.vy * t * 0.8 - drop - f.y, foe.x + m.vx * t * 0.8 - f.x) + m.wob * settle + Math.sin(world.tick * 0.05 + m.side) * lv.miss * settle * 0.7 + (foe.bot ? 0 : 0.2 * m.side * clamp(1 - (m.seen - lv.react) / 0.4, 0, 1)) // the first shots at a person go wide, as a warning
    m.aim += clamp(turn(m.aim, goal), -lv.turn * dt, lv.turn * dt)
    const off = Math.abs(turn(m.aim, goal))
    if (m.seen > lv.react && m.hush <= 0 && off < 0.16 && dist < Math.min(gun.reach * 1.1, 760) && fair(world, minds, f, foe)) {
      input.fire = true; m.shot = world.tick
      m.burst += dt
      if (m.burst > lv.hold) { m.burst = 0; m.hush = lv.pause * (0.6 + random(m)) }
    }
    if (f.bombs > 0 && m.seen > lv.react * 1.5 && dist > 150 && dist < 520 && random(m) < who.bomb * dt * 0.7) input.bomb = true
    if (foe.mirror > 0) input.fire = false
  } else {
    const goal = Math.abs(gx) > 20 || Math.abs(gy) > 60 ? Math.atan2(gy * 0.5, gx) : m.aim
    m.aim += clamp(turn(m.aim, goal), -5 * dt, 5 * dt)
  }
  input.ax = Math.cos(m.aim); input.ay = Math.sin(m.aim)

  // Dodge what is about to land, and dash to close or break a fight.
  if (f.dashWait <= 0 && m.dashed <= 0) {
    const threat = world.shots.some((s) => s.team !== f.team && Math.hypot(s.x - f.x, s.y - f.y) < 170 && s.vx * (f.x - s.x) + s.vy * (f.y - s.y) > 0)
    if (threat && random(m) < lv.dodge * who.dash * dt * 9) { input.dash = true; input.mx = m.side; input.my = random(m) < 0.4 ? -0.7 : 0 }
    else if (sees && who.range < 0.6 && dist > 200 && dist < 420 && random(m) < who.dash * dt * 2) { input.dash = true; input.mx = (foe.x - f.x) / dist; input.my = (foe.y - f.y) / dist }
    if (input.dash) m.dashed = 0.4
  }
  const spare = world.items.find((i) => i.kind === 'gun' && Math.abs(i.x - f.x) < 40 && Math.abs(i.y - f.y) < 46 && !wants(f, i))
  if (spare && who.guns.includes(spare.type) && !who.guns.includes(f.gun)) input.take = true
  return input
}

// Seconds since a robot was last in a fight, past the first two (a person: past the first). Rivals go and find whoever has been left alone.
const lonely = (world, f) => clamp((world.tick - (f.met || 0)) / 60 - (f.bot ? 2 : 1), 0, 8)

function plan(world, f, m, map, gun) {
  const who = m.who
  let best = null, top = -1e9
  for (const e of world.fighters) {
    if (!foes(e, f) || e.dead > 0) continue
    const d = Math.hypot(e.x - f.x, e.y - f.y), sees = clear(map, f.x, f.y - 6, e.x, e.y - 4)
    let v = -d / 5 + (sees ? 110 : 0) + (100 - e.hp) * 0.7 + (m.target === e.id ? 45 : 0)
    if (e.safe > 0) v -= 120
    if (who.hunts && world.bounty === e.id) v += 160
    if (who.hunts) v += e.points * 8
    if (f.nemesis === e.id) v += 40
    v += lonely(world, e) * (e.bot ? 16 : 55)
    // Do not let a crowd gang up on one person.
    v -= world.fighters.filter((o) => o.bot && o !== f && o.crowd === e.id).length * 85
    if (v > top) { top = v; best = e }
  }
  if (best?.id !== m.target) m.seen = 0
  m.target = best?.id ?? null
  f.crowd = m.target

  // What to walk to: worth against distance.
  let goal = best && [best.x, best.y], worth = best ? 60 + who.brave * 40 + (lonely(world, best) + lonely(world, f)) * 14 + (clear(map, f.x, f.y - 6, best.x, best.y - 4) ? 35 : 0) : 0
  m.chore = false
  const weigh = (x, y, value) => {
    const v = value - Math.hypot(x - f.x, y - f.y) / 9
    if (v > worth) { worth = v; goal = [x, y]; m.chore = true }
  }
  for (const i of world.items) {
    if (i.kind === 'oil') weigh(i.x, i.y, f.hp < 60 ? 190 - f.hp : 0)
    else if (i.kind === 'power') weigh(i.x, i.y, 165)
    else if (wants(f, i)) weigh(i.x, i.y, (f.gun === 'popper' ? 135 : 60) + (who.guns.includes(i.type) ? 45 : 0))
  }
  if (f.scrap < SCRAP.max) for (const s of world.scraps) if (s.age > 0.4) weigh(s.x, s.y, 95 + who.greed * 70)
  if (f.hp < 34 * (1.5 - who.brave) && best && f.shell <= 0) {
    // Break off: head for the open cell that is far from the threat.
    let far = 0, spot = null
    for (const p of map.spawns) { const d = Math.hypot(p[0] - best.x, p[1] - best.y) - Math.hypot(p[0] - f.x, p[1] - f.y) * 0.6; if (d > far) { far = d; spot = p } }
    if (spot && f.hurt < 3) { goal = spot; m.chore = true }
  }
  m.way = goal && route(map, f.x, f.y, goal[0], goal[1])
}

// Shortest way over the grid. Climbing costs more than walking, falling costs less.
const work = new Map()
export function route(map, x0, y0, x1, y1) {
  const g = grid(map), n = g.cols * g.rows
  if (!work.has(n)) work.set(n, { cost: new Float32Array(n), from: new Int32Array(n) })
  const { cost, from } = work.get(n), a = cell(g, x0, y0), b = cell(g, x1, y1)
  if (a < 0 || b < 0) return null
  if (a === b) return [[x1, y1]]
  cost.fill(1e9)
  const buckets = [[a]]
  cost[a] = 0; from[a] = -1
  for (let d = 0; d < buckets.length; d++) for (let q = 0; buckets[d] && q < buckets[d].length; q++) {
    const c = buckets[d][q]
    if (cost[c] < d) continue
    if (c === b) { d = buckets.length; break }
    for (const [step, price] of [[1, 2], [-1, 2], [g.cols, 1], [-g.cols, 4]]) {
      const to = c + step
      if (!g.open[to]) continue
      const next = d + price + (Math.abs(step) === 1 && !g.floor[to] ? 1 : 0)
      if (next < cost[to]) { cost[to] = next; from[to] = c; (buckets[next] ??= []).push(to) }
    }
  }
  if (cost[b] >= 1e9) return null
  const way = [[x1, y1]]
  for (let c = from[b]; c !== a && c >= 0; c = from[c]) way.push([((c % g.cols) + 0.5) * CELL, (Math.floor(c / g.cols) + 0.5) * CELL])
  return way.reverse()
}
function cell(g, x, y) {
  const c = clamp(Math.floor(x / CELL), 0, g.cols - 1), r = clamp(Math.floor(y / CELL), 0, g.rows - 1)
  for (let ring = 0; ring < 4; ring++) {
    let best = -1, near = 1e9
    for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
      const i = (r + dr) * g.cols + c + dc
      if (r + dr < 0 || r + dr >= g.rows || c + dc < 0 || c + dc >= g.cols || !g.open[i]) continue
      const d = Math.hypot((c + dc + 0.5) * CELL - x, (r + dr + 0.5) * CELL - y)
      if (d < near) { near = d; best = i }
    }
    if (best >= 0) return best
  }
  return -1
}
