import { BODY, BOMB, FOUND_GUNS, GUNS, OIL, POWERS, POWER_IDS, RULES, SCRAP, STEP, gunStats, tierOf } from './config.mjs'
import { MAPS, clear, rayMap } from './map.mjs'
import { clamp, random, sweepBox, turn } from './math.mjs'
import { move } from './move.mjs'

// The whole match as plain data. Nothing here knows about screens, sound or the network.
// `players` = [{ id, name, team, bot, look }]. Everyone on the same team is safe from each other.
export function createWorld({ map = 'glasshouse', seed = 1, players, time = RULES.time, count = RULES.count }) {
  const world = {
    map, seed: seed | 0, tick: 0, phase: 'count', clock: count, time, left: time, nextId: 1,
    fighters: [], shots: [], scraps: [], items: [], events: [], bounty: null,
    gunClock: 0, powerClock: RULES.powerFirst, oilClock: 6,
  }
  players.forEach((p, i) => {
    const spot = MAPS[map].spawns[i % MAPS[map].spawns.length]
    world.fighters.push({
      id: p.id, name: p.name, team: p.team ?? i, bot: p.bot || null, look: p.look ?? i,
      points: 0, kills: 0, deaths: 0, streak: 0, best: 0, scrap: 0, dealt: 0, fired: 0, landed: 0, gathered: 0, nemesis: null,
      ...body(spot),
    })
  })
  for (const [i, spot] of MAPS[map].guns.entries()) if (i % 2 === 0) placeGun(world, i, spot)
  return world
}

function body([x, y]) {
  return {
    x, y, vx: 0, vy: 0, face: x < 1100 ? 1 : -1, aim: x < 1100 ? 0 : Math.PI, ground: false, jet: false, fuel: 1, rest: 1,
    dash: 0, dashWait: 0, dashHeld: false, dx: 0, dy: 0, stun: 0, moved: 0, fell: 0,
    hp: BODY.hp, hurt: 9, dead: 0, safe: BODY.safe, gun: 'popper', ammo: Infinity, cool: 0, bombs: 1, bombWait: BOMB.wait, bombHeld: false,
    overclock: 0, feather: 0, mirror: 0, shell: 0, burn: 0, burnBy: null, lastBy: null,
  }
}

const say = (world, k, data) => world.events.push({ k, ...data })
export const fighter = (world, id) => world.fighters.find((f) => f.id === id)
export const foes = (a, b) => a.team !== b.team
export const power = (f) => tierOf(f.scrap)

// Advance one fixed step. `inputs` maps fighter id to an input object. Events are for ears and eyes only.
export function step(world, inputs = {}, dt = STEP) {
  world.events = []
  world.tick++
  if (world.phase === 'over') return world
  if (world.phase === 'count') {
    const before = Math.ceil(world.clock)
    world.clock -= dt
    if (world.clock <= 0) { world.phase = 'play'; say(world, 'go') }
    else if (Math.ceil(world.clock) !== before) say(world, 'count', { n: Math.ceil(world.clock) })
    for (const f of world.fighters) look(f, inputs[f.id] || {})
    return world
  }
  const map = MAPS[world.map]
  const before = world.left
  world.left = Math.max(0, world.left - dt)
  if (before > RULES.overdrive && world.left <= RULES.overdrive) say(world, 'overdrive')
  if (world.left < 6 && Math.ceil(before) !== Math.ceil(world.left) && world.left > 0) say(world, 'last', { n: Math.ceil(world.left) })

  for (const f of world.fighters) {
    if (f.dead > 0) {
      f.dead -= dt
      if (f.dead <= 0) respawn(world, f, map)
      continue
    }
    act(world, f, inputs[f.id] || {}, map, dt)
  }
  moveShots(world, map, dt)
  moveScraps(world, map, dt)
  stock(world, map, dt)
  if (world.left <= 0) { world.phase = 'over'; say(world, 'over', { won: winner(world) }) }
  return world
}

function look(f, input) {
  const n = Math.hypot(input.ax || 0, input.ay || 0)
  if (n > 0.2) f.aim = Math.atan2(input.ay, input.ax)
  else if (Math.abs(input.mx || 0) > 0.3) f.aim = input.mx > 0 ? 0 : Math.PI
  f.face = Math.cos(f.aim) >= 0 ? 1 : -1
}

export function act(world, f, input, map, dt) {
  look(f, input)
  f.moved = 0
  move(f, input, map, dt)
  if (f.moved & 1) say(world, 'dash', { id: f.id, x: f.x, y: f.y, dx: f.dx, dy: f.dy })
  if (f.moved & 2) say(world, 'hop', { id: f.id, x: f.x, y: f.y })
  if (f.moved & 4) say(world, 'pad', { id: f.id, x: f.x, y: f.y })
  if (f.moved & 8) say(world, 'land', { id: f.id, x: f.x, y: f.y, v: f.fell })

  f.safe = Math.max(0, f.safe - dt); f.cool = Math.max(0, f.cool - dt); f.hurt += dt
  for (const k of ['overclock', 'feather', 'mirror']) if (f[k] > 0 && (f[k] -= dt) <= 0) { f[k] = 0; say(world, 'spent', { id: f.id, power: k }) }
  if (f.hurt > BODY.regenAfter && f.hp < BODY.hp) f.hp = Math.min(BODY.hp, f.hp + BODY.regen * dt)
  if (f.bombs < BOMB.max && (f.bombWait -= dt) <= 0) { f.bombs++; f.bombWait = BOMB.wait; say(world, 'rearm', { id: f.id }) }
  if (f.burn > 0) {
    f.burn = Math.max(0, f.burn - dt)
    damage(world, f, fighter(world, f.burnBy), 9 * dt, 0, 0, 'bellows', true)
    if (f.dead > 0) return
  }
  if (input.fire && f.cool <= 0) fire(world, f, input)
  if (input.bomb && !f.bombHeld && f.bombs > 0) {
    f.bombs--; f.safe = 0
    const c = Math.cos(f.aim), s = Math.sin(f.aim)
    shot(world, f, { kind: 'bomb', x: f.x + c * 14, y: f.y - 4 + s * 14, vx: c * BOMB.throw + f.vx * 0.4, vy: s * BOMB.throw - 120 + f.vy * 0.25, life: BOMB.fuse, radius: 9, damage: 0, gravity: BOMB.gravity, bounces: 9, bounce: BOMB.bounce, burst: BOMB, push: 0 })
    say(world, 'throw', { id: f.id, x: f.x, y: f.y })
  }
  f.bombHeld = !!input.bomb
  pick(world, f, input)
}

function fire(world, f, input) {
  const g = gunStats(f.gun, power(f)), m = muzzle(world, f)
  let aim = f.aim
  if (input.assist) aim += bend(world, f, g, aim) * input.assist
  f.cool = 1 / (g.rate * (f.overclock > 0 ? POWERS.overclock.rate : 1))
  f.safe = 0
  f.fired++
  const volley = {}
  for (let i = 0; i < g.pellets; i++) {
    const a = aim + (i - (g.pellets - 1) / 2) * (g.fan || 0) + (random(world) - 0.5) * 2 * g.spread
    const v = g.speed * (g.pellets > 3 ? 0.88 + random(world) * 0.24 : 1)
    shot(world, f, { kind: f.gun, x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: g.life, radius: g.radius, damage: g.damage, push: g.push, gravity: g.gravity || 0, bounces: g.bounces || 0, bounce: g.bounce || 0, burst: g.burst, seek: g.seek || 0, pierce: g.pierce || 0, split: g.split || 0, burn: g.burn || 0, volley })
  }
  const c = Math.cos(aim), s = Math.sin(aim), soft = f.ground && s > -0.2 && s < 0.5 ? 0.35 : 1
  f.vx -= c * g.kick * soft
  f.vy -= s * g.kick * (s > 0 && g.kick > 200 && f.vy > 0 ? 1.35 : 1)
  if (s > 0.5 && g.kick > 200) f.ground = false
  say(world, 'fire', { id: f.id, gun: f.gun, level: g.level, x: m.x, y: m.y, a: aim })
  if (f.ammo !== Infinity && --f.ammo <= 0) {
    say(world, 'empty', { id: f.id, gun: f.gun })
    f.gun = 'popper'; f.ammo = Infinity
  }
}

// The barrel end, pulled back if a wall is in the way.
function muzzle(world, f) {
  const dx = Math.cos(f.aim) * 30, dy = Math.sin(f.aim) * 30, hit = rayMap(MAPS[world.map], f.x, f.y, dx, dy, 3), t = hit ? Math.max(0, hit.t - 0.08) : 1
  return { x: f.x + dx * t, y: f.y + dy * t }
}

// How far to turn a thumb's aim so a near miss becomes a fair shot. Never more than a few degrees.
function bend(world, f, g, aim) {
  let best = 0.17, out = 0
  for (const e of world.fighters) {
    if (e === f || !foes(e, f) || e.dead > 0) continue
    const d = Math.hypot(e.x - f.x, e.y - f.y)
    if (d > g.reach * 1.15 || d < 30) continue
    const t = Math.min(0.5, d / g.speed), drop = g.gravity ? 0.5 * g.gravity * t * t : 0
    const off = turn(aim, Math.atan2(e.y + e.vy * t * 0.7 - drop - f.y, e.x + e.vx * t * 0.7 - f.x))
    if (Math.abs(off) < best && clear(MAPS[world.map], f.x, f.y, e.x, e.y)) { best = Math.abs(off); out = off }
  }
  return out
}

function shot(world, f, data) {
  world.shots.push({ id: world.nextId++, by: f.id, team: f.team, level: power(f), age: 0, struck: [], ...data })
}

function moveShots(world, map, dt) {
  const list = world.shots
  world.shots = []
  for (const s of list) {
    s.age += dt; s.life -= dt
    if (s.seek) steer(world, s, map, dt)
    s.vy += s.gravity * dt
    if (fly(world, s, map, dt) && s.life > 0) world.shots.push(s)
    else if (s.life <= 0 && s.burst && !s.done) burst(world, s, s.x, s.y)
    else if (!s.done) say(world, 'fade', { x: s.x, y: s.y, gun: s.kind, by: s.by })
  }
}

function steer(world, s, map, dt) {
  const a = Math.atan2(s.vy, s.vx)
  let best = 380, to = null, dodged = false
  for (const e of world.fighters) {
    if (e.team === s.team || e.dead > 0) continue
    const d = Math.hypot(e.x - s.x, e.y - s.y), off = turn(a, Math.atan2(e.y - s.y, e.x - s.x))
    if (d < best && Math.abs(off) < 0.9 && clear(map, s.x, s.y, e.x, e.y)) { best = d; to = off; dodged = e.dash > 0 }
  }
  if (to === null) return
  if (dodged) { s.seek = 0; return } // a dash shakes it off for good
  const v = Math.hypot(s.vx, s.vy), n = a + clamp(to, -s.seek * dt, s.seek * dt)
  s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v
}

// The center of a bank shot against terrain only. No aim assist, random
// spread, seeking or fighter prediction. Trace at most one bank and one
// short exit leg. Reuse the actual muzzle, fixed step and collision solver.
export function traceBank(mapId, gun, x, y, aim, visit) {
  const g = GUNS[gun]
  if (!g?.bounces) return
  const world = { map: mapId, fighters: [], events: [] }
  const shot = {
    ...muzzle(world, { x, y, aim }), kind: gun, radius: g.radius,
    vx: Math.cos(aim) * g.speed, vy: Math.sin(aim) * g.speed,
    gravity: g.gravity || 0, bounce: g.bounce, bounces: 1, damage: g.damage,
  }
  let next = 29, length = 0, stop = 490
  for (let tick = 0; tick < 48 && length < stop; tick++) {
    const ox = shot.x, oy = shot.y
    shot.vy += shot.gravity * STEP
    const flying = fly(world, shot, MAPS[mapId], STEP)
    const contact = world.events[0]
    if (contact?.k === 'bounce') {
      world.events.length = 0
      if (tick < 2) return // muzzle against a solid
      visit(contact.x, contact.y, 'bank')
      stop = Math.min(stop, length + 146)
      next = length + 32
    }
    if (!flying) return
    const segment = Math.hypot(shot.x - ox, shot.y - oy)
    if (length + segment >= next && next <= stop && segment) {
      const t = (next - length) / segment
      visit(ox + (shot.x - ox) * t, oy + (shot.y - oy) * t, shot.bounces ? 'aim' : 'exit')
      next += 25
    }
    length += segment
  }
}

// Returns false once the shot is used up.
function fly(world, s, map, dt) {
  let rest = 1
  for (let turnCount = 0; turnCount < 4 && rest > 0.001; turnCount++) {
    const dx = s.vx * dt * rest, dy = s.vy * dt * rest
    const wall = rayMap(map, s.x, s.y, dx, dy, Math.min(s.radius, 6))
    let t = wall ? wall.t : 1, who = null
    if (!(s.kind === 'bomb' && s.age < 0.08)) for (const e of world.fighters) {
      if (e.dead > 0 || e.team === s.team || s.struck.includes(e.id)) continue
      const hit = sweepBox(s.x, s.y, dx, dy, e.x - BODY.w, e.y - BODY.h, BODY.w * 2, BODY.h * 2, s.radius + 2)
      if (hit && hit.t <= t) { t = hit.t; who = e }
    }
    s.x += dx * t; s.y += dy * t
    if (who) {
      const going = strike(world, s, who)
      if (!going) { s.done = true; return false }
      rest *= 1 - t
      continue
    }
    if (!wall) return true
    if (s.bounces > 0) {
      s.bounces--
      if (wall.inside) { s.vy = -Math.abs(s.vy) } else if (wall.nx) s.vx = Math.abs(s.vx) * wall.nx * s.bounce
      else { s.vy = Math.abs(s.vy) * wall.ny * s.bounce; if (s.gravity) s.vx *= 0.82 }
      s.x += wall.nx * 0.5; s.y += wall.ny * 0.5
      if (Math.hypot(s.vx, s.vy) > 90) say(world, 'bounce', { x: s.x, y: s.y, gun: s.kind, nx: wall.nx, ny: wall.ny })
      if (s.kind === 'magpie') s.damage = Math.min(40, s.damage + 4)
      rest *= 1 - t
      continue
    }
    s.done = true
    if (s.burst) burst(world, s, s.x, s.y)
    else say(world, 'wall', { x: s.x, y: s.y, gun: s.kind, by: s.by, nx: wall.nx, ny: wall.ny })
    return false
  }
  return true
}

function strike(world, s, e) {
  s.struck.push(e.id)
  if (e.safe > 0) { say(world, 'ping', { id: e.id, x: s.x, y: s.y }); return false }
  if (e.mirror > 0) {
    const home = fighter(world, s.by), v = Math.hypot(s.vx, s.vy), a = home && home.dead <= 0 ? Math.atan2(home.y - s.y, home.x - s.x) : Math.atan2(-s.vy, -s.vx)
    s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.by = e.id; s.team = e.team; s.struck = []; s.life = Math.max(s.life, 0.6)
    say(world, 'mirror', { id: e.id, x: s.x, y: s.y, a })
    return true
  }
  const by = fighter(world, s.by)
  if (by && s.volley && !s.volley.hit) { s.volley.hit = true; by.landed++ }
  if (s.burst) { burst(world, s, s.x, s.y); if (!s.damage) return false }
  if (e.dead > 0) return !!s.pierce
  const v = Math.hypot(s.vx, s.vy) || 1
  if (s.burn) { e.burn = 2; e.burnBy = s.by }
  damage(world, e, by, s.damage, (s.vx / v) * s.push, (s.vy / v) * s.push - s.push * 0.12, s.kind, false, s.x, s.y)
  return !!s.pierce
}

function burst(world, s, x, y) {
  const b = s.burst, by = fighter(world, s.by), map = MAPS[world.map]
  s.done = true
  say(world, 'burst', { x, y, r: b.radius, gun: s.kind, id: s.by })
  for (const e of world.fighters) {
    if (e.dead > 0) continue
    const own = e.id === s.by
    if (!own && e.team === s.team) continue
    const dx = e.x - x, dy = e.y - y, d = Math.max(0, Math.hypot(dx, dy) - 16)
    if (d > b.radius || !clear(map, x, y - 1, e.x, e.y)) continue
    const near = 1 - 0.65 * (d / b.radius), n = Math.hypot(dx, dy) || 1
    const px = (dx / n) * b.push * near, py = (dy / n) * b.push * near - b.push * 0.22
    if (own) { if (e.safe <= 0 && e.mirror <= 0) damage(world, e, e, b.damage * near * 0.3, px, py, s.kind, false, x, y) }
    else if (e.safe <= 0 && e.mirror <= 0) damage(world, e, by, b.damage * near, px, py, s.kind, false, x, y)
  }
  for (let i = 0; i < (s.split || 0); i++) {
    const a = -Math.PI / 2 + (i - (s.split - 1) / 2) * 0.55
    shot(world, by || { id: s.by, team: s.team, scrap: 0 }, { kind: 'drip', x, y: y - 6, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: 0.8, radius: 6, damage: 0, push: 0, gravity: 1200, bounces: 0, bounce: 0, burst: { radius: 62, damage: 22, push: 260 } })
  }
}

function damage(world, e, by, amount, px, py, gun, quiet, x = e.x, y = e.y) {
  if (e.dead > 0 || world.phase !== 'play') return
  e.vx += px; e.vy += py
  const force = Math.hypot(px, py)
  if (force > 180) { e.stun = Math.max(e.stun, 0.16); if (py < -40) e.ground = false }
  let took = amount
  if (e.shell > 0) {
    const soak = Math.min(e.shell, took), was = Math.ceil(e.shell / POWERS.shell.plate)
    e.shell -= soak; took -= soak
    if (Math.ceil(e.shell / POWERS.shell.plate) < was) say(world, 'plate', { id: e.id, x, y, left: Math.ceil(e.shell / POWERS.shell.plate) })
  }
  e.hp -= took; e.hurt = 0
  const other = by && by !== e
  if (other) { by.met = e.met = world.tick; by.dealt += amount; e.lastBy = by.id; e.lastAt = world.tick }
  if (!quiet) say(world, 'hit', { id: e.id, by: by?.id, n: Math.round(amount), x, y, px, py, gun })
  if (e.hp <= 0) beat(world, e, other ? by : e.lastBy && world.tick - e.lastAt < 240 ? fighter(world, e.lastBy) : null, gun, px, py)
}

function beat(world, e, by, gun, px, py) {
  const over = world.left <= RULES.overdrive, marked = world.bounty === e.id, lost = Math.floor(e.scrap * (1 - SCRAP.keep)), streak = e.streak
  e.hp = 0; e.dead = BODY.respawn; e.deaths++; e.streak = 0; e.scrap -= lost; e.burn = 0
  let points = 0, revenge = false
  if (by) {
    points = (1 + (marked ? 1 : 0)) * (over ? 2 : 1)
    revenge = by.nemesis === e.id
    if (revenge) by.nemesis = null
    by.points += points; by.kills++; by.streak++; by.best = Math.max(by.best, by.streak)
    e.nemesis = by.id
  }
  say(world, 'beat', { id: e.id, by: by?.id ?? null, gun, points, marked, revenge, streak: by?.streak || 0, ended: streak, x: e.x, y: e.y, px, py })
  for (let i = 0; i < SCRAP.drop + lost; i++) {
    const a = -Math.PI * random(world), v = 160 + random(world) * 260
    world.scraps.push({ id: world.nextId++, x: e.x, y: e.y, vx: Math.cos(a) * v + px * 0.3, vy: Math.sin(a) * v + py * 0.2, life: SCRAP.life, age: 0 })
  }
  if (e.gun !== 'popper' && e.ammo > 0) world.items.push({ id: world.nextId++, kind: 'gun', type: e.gun, ammo: e.ammo, x: e.x, y: e.y, vy: -200, life: 9, spot: -1 })
  mark(world)
}

// The front runner is worth more once the lead is clear.
function mark(world) {
  const order = [...world.fighters].sort((a, b) => b.points - a.points), first = order[0], second = order.find((f) => foes(f, first))
  const next = second && first.points - second.points >= RULES.bounty ? first.id : null
  if (next !== world.bounty) { world.bounty = next; say(world, 'bounty', { id: next }) }
}

const ROOM = 820
function respawn(world, f, map) {
  let best = null, score = -1
  for (const spot of map.spawns) {
    let near = 1e9
    for (const e of world.fighters) if (e !== f && e.dead <= 0) {
      const d = Math.hypot(e.x - spot[0], e.y - spot[1]) + (clear(map, e.x, e.y, spot[0], spot[1]) ? 0 : 320)
      if (foes(e, f)) near = Math.min(near, d)
    }
    // Safe, but not at the far end of the map: a long walk back is not a fight.
    near = (near > ROOM ? ROOM - (near - ROOM) * 0.6 : near) + random(world) * 160
    if (near > score) { score = near; best = spot }
  }
  Object.assign(f, body(best))
  say(world, 'spawn', { id: f.id, x: f.x, y: f.y })
}

function moveScraps(world, map, dt) {
  world.scraps = world.scraps.filter((s) => {
    s.life -= dt; s.age += dt
    if (s.life <= 0) return false
    let pull = null, near = SCRAP.pull
    if (s.age > 0.35) for (const f of world.fighters) if (f.dead <= 0 && f.scrap < SCRAP.max) {
      const d = Math.hypot(f.x - s.x, f.y - s.y)
      if (d < near) { near = d; pull = f }
    }
    if (pull && near < 30) {
      const was = power(pull)
      pull.scrap++; pull.gathered++
      say(world, 'scrap', { id: pull.id, n: pull.scrap, x: s.x, y: s.y })
      if (power(pull) > was) say(world, 'grow', { id: pull.id, level: power(pull), x: pull.x, y: pull.y })
      return false
    }
    if (pull) {
      const v = 260 + (SCRAP.pull - near) * 4
      s.vx = ((pull.x - s.x) / near) * v; s.vy = ((pull.y - s.y) / near) * v
      s.x += s.vx * dt; s.y += s.vy * dt
      return true
    }
    drop(s, map, dt, 900, 0.45)
    return true
  })
}

function drop(s, map, dt, gravity, bounce) {
  s.vy += gravity * dt
  const dx = s.vx * dt, dy = s.vy * dt, hit = rayMap(map, s.x, s.y, dx, dy, 7)
  if (!hit || hit.inside) { s.x += dx; s.y += dy }
  else {
    s.x += dx * hit.t + hit.nx * 0.2; s.y += dy * hit.t + hit.ny * 0.2
    if (hit.nx) s.vx *= -bounce
    if (hit.ny) { s.vy = Math.abs(s.vy) < 60 ? 0 : -s.vy * bounce; s.vx *= 0.7 }
  }
  if (s.vy > 0) for (const l of map.ledges) if (s.x > l.x && s.x < l.x + l.w && s.y + 7 >= l.y && s.y + 7 - s.vy * dt <= l.y + 4) { s.y = l.y - 7; s.vy = 0; s.vx *= 0.7 }
}

function placeGun(world, spot, [x, y]) {
  const held = world.items.filter((i) => i.kind === 'gun').map((i) => i.type), choice = FOUND_GUNS.filter((g) => !held.includes(g))
  const type = (choice.length ? choice : FOUND_GUNS)[Math.floor(random(world) * (choice.length || FOUND_GUNS.length))]
  world.items.push({ id: world.nextId++, kind: 'gun', type, ammo: GUNS[type].ammo, x, y, vy: 0, life: RULES.gunLife, spot })
  say(world, 'stock', { x, y, kind: 'gun', type })
}

function stock(world, map, dt) {
  const quick = world.left <= RULES.overdrive ? 1.8 : 1
  world.items = world.items.filter((i) => {
    i.life -= dt
    if (i.spot < 0) { i.vx ??= 0; drop(i, map, dt, 900, 0.2) }
    return i.life > 0
  })
  const free = (list, kind) => list.map((p, i) => [p, i]).filter(([, i]) => !world.items.some((it) => it.kind === kind && it.spot === i))
  world.gunClock -= dt * quick
  if (world.gunClock <= 0) {
    world.gunClock = RULES.gunEvery * 0.6
    const open = free(map.guns, 'gun')
    if (open.length > 3) { const [p, i] = open[Math.floor(random(world) * open.length)]; placeGun(world, i, p) }
  }
  world.powerClock -= dt * quick
  if (world.powerClock <= 0) {
    world.powerClock = RULES.powerEvery
    const open = free(map.powers, 'power')
    if (open.length) {
      const [[x, y], spot] = open[Math.floor(random(world) * open.length)], type = POWER_IDS[Math.floor(random(world) * POWER_IDS.length)]
      world.items.push({ id: world.nextId++, kind: 'power', type, x, y, life: 18, spot })
      say(world, 'stock', { x, y, kind: 'power', type })
    }
  }
  world.oilClock -= dt * quick
  if (world.oilClock <= 0) {
    world.oilClock = RULES.oilEvery
    const open = free(map.oils, 'oil')
    if (open.length) { const [[x, y], spot] = open[Math.floor(random(world) * open.length)]; world.items.push({ id: world.nextId++, kind: 'oil', type: 'oil', x, y, life: 25, spot }) }
  }
}

// A gun is taken on touch when it is plainly better. Otherwise it waits for a tap on Swap.
export const wants = (f, item) => f.gun === 'popper' || f.gun === item.type || f.ammo <= GUNS[f.gun].ammo * 0.2
export const nearGun = (world, f) => world.items.find((i) => i.kind === 'gun' && !wants(f, i) && Math.abs(i.x - f.x) < 46 && Math.abs(i.y - f.y) < 50)

function pick(world, f, input) {
  world.items = world.items.filter((i) => {
    if (i.taken) return false
    if (Math.abs(i.x - f.x) > 40 || Math.abs(i.y - f.y) > 46) return true
    if (i.kind === 'oil') { if (f.hp > BODY.hp - 8) return true; f.hp = Math.min(BODY.hp, f.hp + OIL); f.burn = 0 }
    else if (i.kind === 'power') {
      if (i.type === 'shell') f.shell = POWERS.shell.plates * POWERS.shell.plate
      else f[i.type] = POWERS[i.type].time
    } else {
      const want = wants(f, i)
      if (!want && !input.take) return true
      if (f.gun === i.type) f.ammo = Math.min(Math.ceil(GUNS[i.type].ammo * 1.5), f.ammo + i.ammo)
      else {
        if (!want) world.left_ = { kind: 'gun', type: f.gun, ammo: f.ammo, x: f.x - f.face * 50, y: f.y, vy: -160, life: 8, spot: -1 }
        f.gun = i.type; f.ammo = i.ammo; f.cool = 0.12
      }
    }
    say(world, 'take', { id: f.id, kind: i.kind, type: i.type, x: i.x, y: i.y })
    return false
  })
  if (world.left_) { world.items.push({ id: world.nextId++, ...world.left_ }); delete world.left_ }
}

export function standings(world) {
  const teams = new Map()
  for (const f of world.fighters) {
    if (!teams.has(f.team)) teams.set(f.team, { team: f.team, points: 0, kills: 0, deaths: 0, fighters: [] })
    const t = teams.get(f.team)
    t.points += f.points; t.kills += f.kills; t.deaths += f.deaths; t.fighters.push(f)
  }
  return [...teams.values()].sort((a, b) => b.points - a.points || a.deaths - b.deaths)
}
function winner(world) {
  const [a, b] = standings(world)
  return b && a.points === b.points && a.deaths === b.deaths ? null : a.team
}
