// Guns: firing, aim help, and everything that flies until it hits.
import { BODY, GUNS, POWERS, STEP, gunStats } from './config.mjs'
import { MAPS, clear, rayMap } from './map.mjs'
import { clamp, random, sweepBox, turn } from './math.mjs'
import { say, fighter, foes, power } from './rules.mjs'
import { damage } from './hurt.mjs'
import { drop } from './loot.mjs'

export function fire(world, f, input) {
  const g = gunStats(f.gun, power(f)), m = muzzle(world, f)
  const aim = f.aim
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

// Aim help. The rival nearest to the line of the gun is held: the gun turns to meet them, less and less towards the edge of the cone.
// The one already held is let go later than a new one is taken, so the gun does not flicker between two.
export function hold(world, f, input) {
  const help = input.assist || 0, was = f.mark; f.mark = null
  if (!help || f.dead > 0) return
  const g = gunStats(f.gun, power(f)), aim = f.aim; let best = 1, out = 0
  for (const e of world.fighters) {
    if (e === f || !foes(e, f) || e.dead > 0) continue
    const d = Math.hypot(e.x - f.x, e.y - f.y)
    if (d > g.reach * 1.15 || d < 30) continue
    const t = Math.min(0.5, d / g.speed), drop = g.gravity ? 0.5 * g.gravity * t * t : 0
    // Judged by the rival you can see, or the spot they are running to, whichever the thumb is nearer. The gun then goes to the spot.
    const seen = turn(aim, Math.atan2(e.y - f.y, e.x - f.x)), spot = turn(aim, Math.atan2(e.y + e.vy * t * LEAD - drop - f.y, e.x + e.vx * t * LEAD - f.x))
    const off = seen * spot < 0 ? 0 : Math.min(Math.abs(seen), Math.abs(spot))
    const cone = Math.min(0.42, CONE + 20 / d) * (e.id === was ? 1.35 : 1), part = off / cone
    if (part < best && clear(MAPS[world.map], f.x, f.y, e.x, e.y)) { best = part; out = spot; f.mark = e.id }
  }
  if (f.mark !== null) { f.aim += out * help * Math.min(1, (1 - best) / 0.4); f.face = Math.cos(f.aim) >= 0 ? 1 : -1 }
}
// Shooting by itself: only at a rival the gun is held on, never into a mirror or at someone still protected.
export function worth(world, f) { const e = f.mark !== null && fighter(world, f.mark); return !!e && !(e.mirror > 0) && !(e.safe > 0) }
const CONE = 0.2, LEAD = 0.9

export function shot(world, f, data) {
  world.shots.push({ id: world.nextId++, by: f.id, team: f.team, level: power(f), age: 0, struck: [], ...data })
}

export function moveShots(world, map, dt) {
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
