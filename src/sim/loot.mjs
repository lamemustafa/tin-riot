// Things to pick up: scrap, guns, powers and oil.
import { BODY, FOUND_GUNS, GUNS, OIL, POWERS, POWER_IDS, RULES, SCRAP } from './config.mjs'
import { rayMap } from './map.mjs'
import { random } from './math.mjs'
import { say, power } from './rules.mjs'

export function moveScraps(world, map, dt) {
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

export function drop(s, map, dt, gravity, bounce) {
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

export function placeGun(world, spot, [x, y]) {
  const held = world.items.filter((i) => i.kind === 'gun').map((i) => i.type), choice = FOUND_GUNS.filter((g) => !held.includes(g))
  const type = (choice.length ? choice : FOUND_GUNS)[Math.floor(random(world) * (choice.length || FOUND_GUNS.length))]
  world.items.push({ id: world.nextId++, kind: 'gun', type, ammo: GUNS[type].ammo, x, y, vy: 0, life: RULES.gunLife, spot })
  say(world, 'stock', { x, y, kind: 'gun', type })
}

export function stock(world, map, dt) {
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

export function pick(world, f, input) {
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
