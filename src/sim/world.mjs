import { BODY, CAN, FOUND_GUNS, FUSE, GUNS, MELT, OIL, PARTS, PART_IDS, PLATE, RAM, RULES, SAW, STAMP, STEP, TWISTS, kit } from './config.mjs'
import { clear, floorY, heap, meltAfter, ray } from './heap.mjs'
import { clamp, random, sweepBox, turn } from './math.mjs'
import { move } from './move.mjs'

// The whole match as plain data. Nothing here knows about screens, sound, clocks or the network.
// `players` = [{ id, name, team, bot, look }]. Robots with the same team cannot hurt each other.
export function createWorld({ seed = 1, map = seed, players, count = RULES.count, crews = false, twist = null }) {
  const m = heap(map), odd = TWISTS[twist] || {}
  const world = {
    map, seed: seed | 0, tick: 0, phase: 'count', clock: count, time: 0, nextId: 1, crews,
    melt: meltAfter(0), surge: 0, rising: 0, chuteAt: 0, beaten: false, crown: null, twist: TWISTS[twist] ? twist : null, surges: m.surges.map((s) => s * (odd.fast || 1)), last: Math.max(...m.surges) * (odd.fast || 1) + RULES.last,
    fighters: [], shots: [], plates: [], items: [], crates: [], offers: [], events: [],
  }
  const order = m.starts.map((p) => [random(world), p]).sort((a, b) => a[0] - b[0]).map((p) => p[1])
  players.forEach((p, i) => {
    world.fighters.push({
      id: p.id, name: p.name, team: p.team ?? i, bot: p.bot || null, look: p.look ?? i, color: p.color || null,
      parts: [], kit: '', out: false, place: 0, kos: 0, falls: 0, streak: 0, dealt: 0, taken: 0, fired: 0, landed: 0, dips: 0, dodges: 0, spare: 0, earned: false, nemesis: null, lastBy: null, lastAt: -999,
      ...body(order[i % order.length]),
    })
  })
  if (odd.part) for (const f of world.fighters) { f.parts.push(odd.part); wear(f); const k = kit(f); f.dashes = k.dashes; f.plates = k.plates; f.hp = k.hp }
  for (let i = 1; i < (odd.crates || 1); i++) for (const [x, y] of m.crates) world.crates.push({ id: world.nextId++, x, y: y + BODY.h - 21.5 - 43 * i, vy: 0, hp: CAN.crateHp, chute: false })
  for (const [x, y] of m.crates) world.crates.push({ id: world.nextId++, x, y: y + BODY.h - 21.5, vy: 0, hp: CAN.crateHp, chute: false })
  m.guns.forEach(([x, y], i) => world.items.push({ id: world.nextId++, kind: 'gun', type: odd.gun || FOUND_GUNS[(i + Math.floor(random(world) * 2)) % FOUND_GUNS.length], x, y, vx: 0, vy: 0, life: 999 }))
  for (const i of world.items) i.ammo = GUNS[i.type].ammo
  for (const [x, y] of m.oils) world.items.push({ id: world.nextId++, kind: 'oil', type: 'oil', ammo: 0, x, y: y + 7.5, vx: 0, vy: 0, life: 999 })
  return world
}
const foundGun = (world) => TWISTS[world.twist]?.gun || FOUND_GUNS[Math.floor(random(world) * FOUND_GUNS.length)]
function body([x, y]) {
  return {
    x, y, vx: 0, vy: 0, face: x < 2300 ? 1 : -1, aim: x < 2300 ? 0 : Math.PI, ground: false, jet: false, rising: false, fuel: 1, early: 0, coyote: 0, upHeld: false, on: null,
    dash: 0, dashes: 1, dashWait: 0, dashHeld: false, dx: 0, dy: 0, rammed: 0, stun: 0, stood: 0, did: 0, fell: 0,
    hp: BODY.hp, hurt: 9, dead: 0, safe: BODY.safe, gun: 'tapper', ammo: Infinity, cool: 0, wind: 0, spin: 0, plates: PLATE.max, plateWait: PLATE.wait, plateHeld: false,
    dip: 0, saw: 0, bird: 0, fuseWait: 0, ventWait: 0,
  }
}

export const say = (world, k, data) => world.events.push({ k, ...data })
export const fighter = (world, id) => world.fighters.find((f) => f.id === id)
export const foes = (a, b) => a.team !== b.team
export const up = (f) => !f.out && f.dead <= 0
export const left = (world) => world.fighters.filter((f) => !f.out).length
export const crews = (world) => new Set(world.fighters.filter((f) => !f.out).map((f) => f.team)).size
export const rebuilding = (world) => world.surge < RULES.rebuilt

// Advance one fixed step. `inputs` maps a robot's id to { mx, my, up, ax, ay, fire, dash, plate, take, assist }.
export function step(world, inputs = {}, dt = STEP) {
  world.events = []
  world.tick++
  if (world.phase === 'over') return world
  if (world.phase === 'count') {
    const was = world.tick === 1 ? 99 : Math.ceil(world.clock)
    world.clock -= dt
    if (world.clock <= 0) { world.phase = 'play'; say(world, 'go') } else if (Math.ceil(world.clock) !== was) say(world, 'count', { n: Math.ceil(world.clock) })
    for (const f of world.fighters) look(f, inputs[f.id] || {})
    return world
  }
  const map = heap(world.map)
  world.time += dt
  flood(world, map, dt)
  for (const f of world.fighters) {
    if (f.out) continue
    if (f.dead > 0) { f.dead -= dt; if (!f.spot && f.dead <= BODY.land) spot(world, f, map); if (f.dead <= 0) respawn(world, f, map); continue }
    act(world, f, inputs[f.id] || {}, map, dt)
  }
  moveShots(world, map, dt)
  for (const p of world.plates) { p.age += dt; if (p.age > PLATE.life || p.y > world.melt - 4) p.hp = 0; if (p.hp <= 0) unplate(world, p) }
  world.plates = world.plates.filter((p) => p.hp > 0)
  moveThings(world, map, dt)
  offer(world, map, dt)
  if (crews(world) <= 1) finish(world)
  return world
}
function finish(world) {
  world.phase = 'over'
  let alive = world.fighters.filter((f) => !f.out)
  if (!alive.length) { // the last two fell in the same step: whoever beat more stands
    const last = world.fighters.filter((f) => f.place <= 2).sort((a, b) => b.kos - a.kos || b.dealt - a.dealt)
    last.forEach((f, i) => { f.place = i + 1 }); last[0].out = false; last[0].dead = 0; last[0].hp = 1; alive = [last[0]]
  }
  for (const f of alive) f.place = 1
  say(world, 'over', { team: alive[0]?.team ?? null, id: alive.length === 1 ? alive[0].id : null })
}

// ---- the melt ----
function flood(world, map, dt) {
  const n = world.surge
  if (world.rising > 0) {
    world.rising -= dt
    const t = 1 - clamp(world.rising / RULES.rise, 0, 1), a = meltAfter(n - 1), b = meltAfter(n), was = world.melt
    world.melt = Math.min(world.melt, a + (b - a) * (t * t * (3 - 2 * t)))
    if (world.rising <= RULES.rise && world.rising + dt > RULES.rise) say(world, 'surge', { n })
    if (world.rising <= 0) { world.melt = b; world.chuteAt = world.time + RULES.chute; say(world, 'calm', { n }) }
  } else if (n < world.surges.length && world.time >= world.surges[n]) {
    world.surge++; world.rising = RULES.rise + RULES.siren
    say(world, 'siren', { n: world.surge, last: world.surge === world.surges.length })
    if (world.surge === RULES.rebuilt) { say(world, 'last'); for (const f of world.fighters) f.hp = f.dead > 0 ? f.hp : kit(f).hp; const king = fighter(world, world.crown); if (king && !king.out) { king.spare = Math.min(2, king.spare + 1); say(world, 'crowned', { id: king.id }) } } // the last body starts whole, and the crown buys one more
  } else if (world.time > world.last && n >= world.surges.length) {
    if (world.time - dt <= world.last) say(world, 'creep')
    world.melt -= RULES.creep * dt
  }
  if (world.chuteAt && world.time >= world.chuteAt) { world.chuteAt = 0; if (n < RULES.tiers - 1) supply(world, map, n) }
}
// Supplies come down on the storey that will drown next but one.
function supply(world, map, n) {
  const t = map.tiers[Math.min(RULES.tiers - 1, n + 1)], x = t.x + 140 + random(world) * (t.w - 280), y = floorY(Math.min(RULES.tiers - 1, n + 1)) - 520
  world.crates.push({ id: world.nextId++, x, y, vy: 130, hp: CAN.crateHp, chute: true })
  world.items.push({ id: world.nextId++, kind: 'gun', type: foundGun(world), ammo: 0, x: x - 90, y: y - 30, vx: 0, vy: 130, life: 999, chute: true })
  world.items.push({ id: world.nextId++, kind: 'oil', type: 'oil', ammo: 0, x: x + 90, y: y - 50, vx: 0, vy: 130, life: 999, chute: true })
  world.items[world.items.length - 2].ammo = GUNS[world.items[world.items.length - 2].type].ammo
  say(world, 'supply', { x, y })
}

function look(f, input) {
  const n = Math.hypot(input.ax || 0, input.ay || 0)
  if (n > 0.2) f.aim = Math.atan2(input.ay, input.ax)
  else if (Math.abs(input.mx || 0) > 0.3) f.aim = input.mx > 0 ? 0 : Math.PI
  f.face = Math.cos(f.aim) >= 0 ? 1 : -1
}

// ---- one robot, one step ----
export function act(world, f, input, map, dt) {
  const k = kit(f)
  look(f, input)
  f.did = 0
  const near = (x, y, r) => { const list = map.between(x - r, y - r, x + r, y + r); for (const p of world.plates) if (Math.abs(p.x + p.w / 2 - x) < 220 && Math.abs(p.y + p.h / 2 - y) < 220) list.push(p); return list }
  const vy = f.vy
  move(f, input, map, near, dt)
  if (f.did & 1) { say(world, 'dash', { id: f.id, x: f.x, y: f.y, dx: f.dx, dy: f.dy }); if (k.n.coil && f.ammo !== Infinity) f.ammo = Math.min(Math.ceil(GUNS[f.gun].ammo * 1.6), f.ammo + Math.ceil(GUNS[f.gun].ammo * 0.05 * k.n.coil)) }
  if (f.did & 2) say(world, 'jump', { id: f.id, x: f.x, y: f.y })
  if (f.did & 4) say(world, 'pad', { id: f.id, x: f.x, y: f.y })
  if (f.did & 8) say(world, 'land', { id: f.id, x: f.x, y: f.y, v: f.fell })

  f.safe = Math.max(0, f.safe - dt); f.cool = Math.max(0, f.cool - dt); f.hurt += dt; f.dip = Math.max(0, f.dip - dt); f.fuseWait = Math.max(0, f.fuseWait - dt)
  if (f.hurt > BODY.calm && f.hp < k.hp) f.hp = Math.min(k.hp, f.hp + BODY.heal * k.heal * dt)
  if (f.plates < k.plates && (f.plateWait -= dt) <= 0) { f.plates++; f.plateWait = PLATE.wait * k.plateRest; say(world, 'ready', { id: f.id }) }

  if (f.y + BODY.h > world.melt + 6 && f.dip <= 0) {
    f.dip = MELT.again; f.vy = -MELT.throw; f.ground = false; f.coyote = f.early = 0; f.rising = false; f.fuel = 1; f.dash = 0; f.dips++; f.safe = 0
    say(world, 'dip', { id: f.id, x: f.x, y: world.melt })
    damage(world, f, null, k.n.wax ? 7 : MELT.damage, 0, 0, 'melt', true)
    if (!up(f)) return
  }
  // Parts that work by touch
  if (k.n.ram && f.dash > 0) touch(world, f, BODY.w + 26, BODY.h + 16, (e) => { if (f.rammed & (1 << world.fighters.indexOf(e))) return; f.rammed |= 1 << world.fighters.indexOf(e); const had = e.hp; damage(world, e, f, RAM.damage * k.n.ram, f.dx * RAM.push, -260, 'ram'); if (k.form.ram && e.hp < had) f.dashes = Math.min(k.dashes, f.dashes + 1) })
  if (k.n.springs && vy > 220 && !f.ground) touch(world, f, 34, 60, (e) => { if (f.y > e.y - STAMP.above || f.vy < 200) return; f.vy = -620; f.fuel = 1; damage(world, e, f, STAMP.damage * k.n.springs * (k.form.springs ? 1.6 : 1), 0, 260, 'stamp'); say(world, 'stamp', { id: f.id, x: e.x, y: e.y }) })
  if (k.n.saws && (f.saw -= dt) <= 0) { let cut = false; touch(world, f, SAW.reach * (k.form.saws ? SAW.wide : 1) + BODY.w, SAW.reach * (k.form.saws ? SAW.wide : 1) + BODY.h * 0.6, (e) => { cut = true; damage(world, e, f, SAW.damage, (e.x - f.x) * 3, -60, 'saws') }); if (cut) f.saw = SAW.every / k.n.saws }
  if (k.n.vent && f.jet && (f.ventWait -= dt) <= 0) { f.ventWait = 0.12; for (const e of world.fighters) if (up(e) && foes(e, f) && Math.abs(e.x - f.x) < 58 && e.y > f.y + 20 && e.y < f.y + (k.form.vent ? 300 : 210) && clear(map, f.x, f.y, e.x, e.y)) damage(world, e, f, (k.form.vent ? 9 : 5) * k.n.vent, 0, 90, 'vent') }

  shoot(world, f, input, map, k, dt)
  if (input.plate && !f.plateHeld && f.plates > 0) plate(world, f, map, k)
  f.plateHeld = !!input.plate
  pick(world, f, input)
}
function touch(world, f, rx, ry, fn) { for (const e of world.fighters) if (e !== f && up(e) && foes(e, f) && Math.abs(e.x - f.x) < rx && Math.abs(e.y - f.y) < ry) fn(e) }

function plate(world, f, map, k) {
  const c = Math.cos(f.aim), s = Math.sin(f.aim), { long, thick, ahead } = PLATE
  let x, y, w, h
  if (f.ground) { // a wall, or a roof when you look straight up
    if (s < -0.8) { w = long; h = thick; x = f.x - w / 2; y = f.y - BODY.h - 34 } else { w = thick; h = long; x = f.x + f.face * ahead - w / 2; y = f.y + BODY.h - h }
  } else { w = long; h = thick; x = f.x + f.vx * 0.05 - w / 2; y = f.y + BODY.h + 3 }
  f.plates--; if (f.plates === k.plates - 1) f.plateWait = PLATE.wait * k.plateRest
  const p = { id: world.nextId++, by: f.id, team: f.team, x, y, w, h, hp: k.plateHp, full: k.plateHp, age: 0 }
  world.plates.push(p)
  const mine = world.plates.filter((q) => q.by === f.id && q.hp > 0); if (mine.length > k.plates + 1) mine[0].hp = 0
  if (!f.ground) { f.y = Math.min(f.y, y - BODY.h); f.vy = Math.min(f.vy, 0) }
  say(world, 'plate', { id: f.id, x: x + w / 2, y: y + h / 2, wall: h > w })
  for (const e of world.fighters) if (up(e) && foes(e, f) && e.x + BODY.w > x && e.x - BODY.w < x + w && e.y + BODY.h > y && e.y - BODY.h < y + h) { const d = Math.sign(e.x - f.x) || f.face; damage(world, e, f, 12, h > w ? d * 520 : 0, h > w ? -160 : 300, 'plate'); if (h > w) { const nx = d > 0 ? x + w + BODY.w + 1 : x - BODY.w - 1; if (!map.between(nx - 18, e.y - 25, nx + 18, e.y + 25).some((b) => nx + BODY.w > b.x && nx - BODY.w < b.x + b.w && e.y + 25 > b.y && e.y - 25 < b.y + b.h)) e.x = nx } }
}
function unplate(world, p) { say(world, 'unplate', { x: p.x + p.w / 2, y: p.y + p.h / 2, wall: p.h > p.w, worn: p.age > PLATE.life }) }

function shoot(world, f, input, map, k, dt) {
  const wants = !!input.fire
  if (k.spin) f.spin = clamp(f.spin + (wants ? dt : -dt * 1.6) / k.spin, 0, 1); else f.spin = 0
  if (k.wind) {
    if (f.wind > 0) { f.wind -= dt; f.safe = 0; if (f.wind <= 0) { f.wind = 0; fire(world, f, input, map, k) } } else if (wants && f.cool <= 0) { f.wind = k.wind; say(world, 'wind', { id: f.id }) }
    return
  }
  f.wind = 0
  if (wants && f.cool <= 0 && (!k.spin || f.spin > 0.55)) fire(world, f, input, map, k)
}
function fire(world, f, input, map, k) {
  let aim = f.aim
  if (input.assist) aim += bend(world, f, k, aim, map) * input.assist
  f.cool = 1 / k.rate; f.safe = 0; f.fired++
  const c = Math.cos(aim), s = Math.sin(aim), hit = ray(map, f.x, f.y - 2, c * 34, s * 34, 3), t = hit ? Math.max(0, hit.t - 0.1) : 1, x = f.x + c * 34 * t, y = f.y - 2 + s * 34 * t, volley = {}
  volleyOf(world, f, k, aim, x, y, volley)
  if (k.tail) volleyOf(world, f, { ...k, barrels: 1, pellets: Math.max(1, Math.round(k.pellets * 0.6)), damage: k.damage * k.barrels * 0.6 / (1 + 0.28 * (k.barrels - 1)) }, aim + Math.PI, f.x - c * 26, f.y - 2 - s * 26, volley)
  if (k.n.bird && world.time - f.bird > 0.42) { f.bird = world.time; for (let i = 0; i < k.n.bird; i++) shot(world, f, { kind: 'bird', x: f.x - f.face * (26 + i * 16), y: f.y - 44 - i * 14, vx: c * 1200, vy: s * 1200, life: 0.5, radius: 4, damage: k.form.bird ? 12 : 8, push: 40, volley: {} }); say(world, 'tweet', { id: f.id, x: f.x, y: f.y }) }
  const down = s > 0.5 && !(f.ground && k.kick < 200), soft = f.ground && !down ? 0.3 : 1
  f.vx -= c * k.kick * soft
  if (down) { const lift = k.lift || k.kick; f.vy = f.vy > 0 && k.kick > 150 ? f.vy * 0.25 - s * lift : f.vy - s * (k.spin ? 122 : lift); if (k.kick > 150) f.ground = false } else f.vy -= s * k.kick * soft
  if (down && k.spin) f.vy = Math.max(f.vy, -240) // a stream of recoil holds you up; it does not launch you
  say(world, 'fire', { id: f.id, gun: f.gun, x, y, a: aim, n: k.barrels })
  if (f.ammo !== Infinity && --f.ammo <= 0) { say(world, 'empty', { id: f.id, gun: f.gun }); f.gun = 'tapper'; f.ammo = Infinity; f.cool = 0.25 }
}
function volleyOf(world, f, k, aim, x, y, volley) {
  const nx = -Math.sin(aim), ny = Math.cos(aim)
  for (let b = 0; b < k.barrels; b++) {
    const side = b - (k.barrels - 1) / 2
    for (let i = 0; i < k.pellets; i++) {
      const a = aim + side * 0.045 + (i - (k.pellets - 1) / 2) * (k.fan || 0) + (random(world) - 0.5) * 2 * k.spread, v = k.speed * (k.pellets > 3 ? 0.88 + random(world) * 0.24 : 1)
      shot(world, f, { kind: f.gun, x: x + nx * side * 11, y: y + ny * side * 11, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: k.life, radius: k.radius, damage: k.damage, push: k.push / Math.sqrt(k.barrels), gravity: k.gravity || 0, bounces: k.bounces, bounce: k.bounce, burst: k.burst, pierce: k.pierce || 0, ripen: k.ripen, arcs: k.arcs, wire: k.wire, siphon: k.siphon, volley })
    }
  }
}
// How far to turn a thumb's aim so that a near miss becomes a fair shot. A few degrees, never through a wall.
function bend(world, f, k, aim, map) {
  let best = 0.2, out = 0
  for (const e of world.fighters) {
    if (e === f || !foes(e, f) || !up(e)) continue
    const d = Math.hypot(e.x - f.x, e.y - f.y); if (d > k.reach * 1.1 || d < 24) continue
    const off = turn(aim, lead(f, e, k)), room = Math.min(0.2, 0.07 + 26 / d)
    if (Math.abs(off) < Math.min(best, room) && clear(map, f.x, f.y, e.x, e.y)) { best = Math.abs(off); out = off }
  }
  return out
}
export function lead(f, e, k, how = 0.75) {
  const d = Math.hypot(e.x - f.x, e.y - f.y), t = Math.min(0.7, d / k.speed), drop = k.gravity ? 0.5 * k.gravity * t * t : 0
  return Math.atan2(e.y + e.vy * t * how * (e.ground ? 0 : 0.8) - drop - f.y, e.x + e.vx * t * how - f.x)
}

// ---- shots ----
function shot(world, f, data) { world.shots.push({ id: world.nextId++, by: f.id, team: f.team, age: 0, struck: [], gravity: 0, bounces: 0, bounce: 1, pierce: 0, ...data }) }
function moveShots(world, map, dt) {
  const list = world.shots
  world.shots = []
  for (const s of list) {
    s.age += dt; s.life -= dt; s.vy += s.gravity * dt
    if (fly(world, s, map, dt) && s.life > 0) world.shots.push(s)
    else if (!s.done) { if (s.life <= 0 && s.burst && s.gravity) burst(world, s, s.x, s.y); else say(world, 'fade', { x: s.x, y: s.y, gun: s.kind }) }
  }
}
// Returns false once the shot is used up.
function fly(world, s, map, dt) {
  let rest = 1
  for (let n = 0; n < 4 && rest > 0.001; n++) {
    const dx = s.vx * dt * rest, dy = s.vy * dt * rest, wall = ray(map, s.x, s.y, dx, dy, Math.min(s.radius, 6), world.plates, s.team)
    let t = wall ? wall.t : 1, who = null, box = null
    for (const e of world.fighters) {
      if (e.team === s.team || !up(e) || s.struck.includes(e.id)) continue
      if (Math.abs(e.x - s.x) > 120 || Math.abs(e.y - s.y) > 130) continue
      const hit = sweepBox(s.x, s.y, dx, dy, e.x - BODY.w, e.y - BODY.h, BODY.w * 2, BODY.h * 2, s.radius + 2)
      if (hit && hit.t <= t) {
        if (e.dash > 0) { if (!s.struck.includes(e.id)) { s.struck.push(e.id); e.dodges++; say(world, 'dodge', { id: e.id, x: e.x, y: e.y }) } continue }
        t = hit.t; who = e
      }
    }
    for (const c of world.crates) if (!s.struck.includes(c.id) && Math.abs(c.x - s.x) < 120) { const hit = sweepBox(s.x, s.y, dx, dy, c.x - 23, c.y - 21, 46, 42, s.radius); if (hit && hit.t < t) { t = hit.t; box = c; who = null } }
    s.x += dx * t; s.y += dy * t
    if (s.y > world.melt + 6) { s.done = true; say(world, 'plop', { x: s.x, y: world.melt }); return false }
    if (box) { box.hp -= Math.max(6, s.damage); s.struck.push(box.id); say(world, 'chip', { x: s.x, y: s.y }); if (s.burst) burst(world, s, s.x, s.y); if (!s.pierce || s.burst) { s.done = true; return false } rest *= 1 - t; continue }
    if (who) { if (!strike(world, s, who, map)) { s.done = true; return false } rest *= 1 - t; continue }
    if (!wall) return true
    if (wall.b.team !== undefined) { // a plate: it soaks the hit
      wall.b.hp -= Math.max(4, s.damage + (s.burst && s.gravity ? s.burst.damage : 0)); s.done = true
      say(world, 'clang', { x: s.x, y: s.y, nx: wall.nx, ny: wall.ny }); if (s.burst) burst(world, s, s.x + wall.nx * 4, s.y + wall.ny * 4)
      return false
    }
    if (s.bounces > 0 && !wall.inside) {
      s.bounces--; if (s.ripen > 1) s.damage = Math.max(s.damage, Math.min(95, s.damage * s.ripen))
      if (wall.nx) s.vx = Math.abs(s.vx) * wall.nx * s.bounce; else { s.vy = Math.abs(s.vy) * wall.ny * s.bounce; if (s.gravity) s.vx *= 0.85 }
      s.x += wall.nx * 0.5; s.y += wall.ny * 0.5; s.struck = []
      say(world, 'bounce', { x: s.x, y: s.y, gun: s.kind, nx: wall.nx, ny: wall.ny }); rest *= 1 - t
      continue
    }
    s.done = true
    if (s.burst) burst(world, s, s.x + wall.nx * 3, s.y + wall.ny * 3); else say(world, 'wall', { x: s.x, y: s.y, gun: s.kind, nx: wall.nx, ny: wall.ny })
    return false
  }
  return true
}
function strike(world, s, e, map) {
  s.struck.push(e.id)
  if (e.safe > 0) { say(world, 'ping', { id: e.id, x: s.x, y: s.y }); return false }
  const by = fighter(world, s.by), v = Math.hypot(s.vx, s.vy) || 1
  if (by && s.volley && !s.volley.hit) { s.volley.hit = true; by.landed++ }
  damage(world, e, by, s.damage, s.vx / v * s.push, s.vy / v * s.push - s.push * 0.14, s.kind, false, s.x, s.y)
  if (by && up(by)) {
    if (s.siphon) by.hp = Math.min(kit(by).hp, by.hp + s.damage * s.siphon)
    if (s.wire) {
      const done = [e]
      for (let i = 0; i < (s.arcs || 1); i++) {
      let to = null, far = 250
      for (const o of world.fighters) if (!done.includes(o) && up(o) && foes(o, s) && o.safe <= 0) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < far && clear(map, e.x, e.y, o.x, o.y)) { far = d; to = o } }
      if (to) { say(world, 'zap', { x: e.x, y: e.y, x2: to.x, y2: to.y }); done.push(to); damage(world, to, by, s.damage * s.wire, 0, -20, 'wire') }
      }
    }
  }
  if (s.burst) { burst(world, s, s.x, s.y, e.id); return false }
  return !!s.pierce
}
function burst(world, s, x, y, struck = null) {
  const b = s.burst, by = fighter(world, s.by), map = heap(world.map)
  s.done = true
  say(world, 'burst', { x, y, r: b.radius, gun: s.kind, id: s.by })
  for (const p of world.plates) if (p.team !== s.team && Math.abs(p.x + p.w / 2 - x) < b.radius + p.w / 2 && Math.abs(p.y + p.h / 2 - y) < b.radius + p.h / 2) p.hp -= b.damage * 0.8
  for (const c of world.crates) if (Math.hypot(c.x - x, c.y - y) < b.radius + 16) c.hp -= b.damage
  for (const e of world.fighters) {
    if (!up(e) || e.dash > 0) continue
    const own = e.id === s.by; if (!own && e.team === s.team) continue
    if (own && b.quiet) continue
    const dx = e.x - x, dy = e.y - y, d = Math.max(0, Math.hypot(dx, dy) - 18)
    if (d > b.radius || !clear(map, x, y - 2, e.x, e.y)) continue
    const near = 1 - 0.6 * (d / b.radius), n = Math.hypot(dx, dy) || 1, px = dx / n * b.push * near, py = dy / n * b.push * near - b.push * 0.25
    if (own) { e.vx += px; e.vy += py; if (b.radius > 90) { e.ground = false; hurtSelf(world, e, b.damage * near * 0.2) } }
    else if (e.safe <= 0) damage(world, e, by, b.damage * near * (struck === e.id ? 0.6 : 1), px, py, s.kind, false, x, y)
  }
}
const hurtSelf = (world, e, n) => { e.hp = Math.max(1, e.hp - n); say(world, 'hit', { id: e.id, by: e.id, n, x: e.x, y: e.y, px: 0, py: 0, gun: 'self' }) }

// ---- hurting ----
export function damage(world, e, by, amount, px, py, gun, quiet, x = e.x, y = e.y) {
  if (!up(e) || world.phase !== 'play' || (e.safe > 0 && gun !== 'melt')) return
  if (e.dash > 0 && gun !== 'melt') return
  e.vx += px; e.vy += py
  if (Math.hypot(px, py) > 190) { e.stun = Math.max(e.stun, 0.15); if (py < -40) e.ground = false }
  e.hp -= amount; e.hurt = 0; e.taken += amount
  if (by && by !== e) { by.dealt += amount; e.lastBy = by.id; e.lastAt = world.tick }
  if (!quiet) say(world, 'hit', { id: e.id, by: by?.id, n: amount, x, y, px, py, gun }); else say(world, 'hit', { id: e.id, by: null, n: amount, x, y, px: 0, py: -1, gun })
  if (e.hp <= 0) return beat(world, e, by && by !== e ? by : world.tick - e.lastAt < 300 ? fighter(world, e.lastBy) : null, gun, px, py)
  const n = kit(e).n.fuse, big = kit(e).form.fuse
  if (n && e.hp < FUSE.at && e.fuseWait <= 0) { e.fuseWait = FUSE.wait * (big ? 0.5 : 1); burst(world, { by: e.id, team: e.team, kind: 'fuse', burst: { radius: FUSE.radius * (big ? 1.3 : 1), damage: FUSE.damage * n, push: FUSE.push, quiet: true } }, e.x, e.y) }
}
function beat(world, e, by, gun, px, py) {
  const streak = e.streak
  e.hp = 0; e.falls++; e.streak = 0; e.wind = 0
  if (by && by.out) by = null
  let revenge = false
  if (by) {
    revenge = by.nemesis === e.id; if (revenge) by.nemesis = null
    by.kos++; by.streak++; e.nemesis = by.id
    if (by.kos >= RULES.spare && !by.earned && !by.out) { by.earned = true; by.spare = Math.min(2, by.spare + 1); say(world, 'spare', { id: by.id, x: by.x, y: by.y }) }
    if (up(by)) by.hp = Math.min(kit(by).hp, by.hp + BODY.mend)
    world.offers.push({ id: world.nextId++, to: by.id, parts: choice(world, by, e), x: e.x, y: e.y, age: 0, set: false, arm: CAN.arm, ax: e.x, ay: e.y, lx: 0, rx: 0 })
  }
  // The crown goes to the first robot to beat two, and then to whoever beats its owner. It mends you, and at the 4th siren it buys a spare body.
  if (world.crown === e.id || !world.crown) {
    const was = world.crown; world.crown = by && !by.out && (was || by.kos >= 2) ? by.id : null
    if (world.crown) { if (up(by)) by.hp = Math.min(kit(by).hp, by.hp + 60); say(world, 'crown', { id: by.id, from: was, x: by.x, y: by.y }) }
  }
  if (e.gun !== 'tapper' && e.ammo > 0) world.items.push({ id: world.nextId++, kind: 'gun', type: e.gun, ammo: e.ammo, x: e.x, y: e.y, vx: px * 0.2, vy: -260, life: 14 })
  const back = rebuilding(world) || e.spare > 0, spent = back && !rebuilding(world)
  if (spent) e.spare--
  if (back) { e.dead = BODY.respawn; e.spot = null } else { e.out = true; e.dead = 1; e.place = left(world) + 1 }
  say(world, 'beat', { id: e.id, by: by?.id ?? null, gun, revenge, streak: by?.streak || 0, ended: streak, back, spent, left: left(world), x: e.x, y: e.y, px, py })
  if (!back && !world.crews && left(world) === 2) duel(world)
}

// The last two get a breath: both mended to at least 60%, and a crate comes down between them.
function duel(world) {
  const two = world.fighters.filter((f) => !f.out)
  for (const f of two) if (up(f)) f.hp = Math.max(f.hp, kit(f).hp * 0.6)
  const x = (two[0].x + two[1].x) / 2, y = Math.min(two[0].y, two[1].y) - 420
  world.crates.push({ id: world.nextId++, x, y, vy: 130, hp: CAN.crateHp, chute: true }); say(world, 'duel', { ids: two.map((f) => f.id), x, y })
}

// ---- parts ----
export const wear = (f) => { f.kit = [...f.parts].sort().join() }
export const room = (f, p) => f.parts.filter((q) => q === p).length < PARTS[p].max
function choice(world, f, from) {
  const can = PART_IDS.filter((p) => room(f, p) && !(p === 'wax' && world.surge > 6)), worn = (from?.parts || []).filter((p) => can.includes(p))
  const a = worn.length ? worn[Math.floor(random(world) * worn.length)] : can[Math.floor(random(world) * can.length)]
  const twin = can.filter((p) => p !== a), odd = twin.filter((p) => PARTS[p].side !== PARTS[a].side), other = odd.length ? odd : twin, mine = twin.filter((p) => f.parts.includes(p)), lean = mine.length && random(world) < 0.55 ? mine : other, b = lean[Math.floor(random(world) * lean.length)] // often something you already wear, so a build can grow
  return random(world) < 0.5 ? [a, b] : [b, a]
}
export function bolt(world, f, part, x = f.x, y = f.y) {
  if (!room(f, part)) { f.hp = Math.min(kit(f).hp, f.hp + 20); return }
  const was = kit(f)
  f.parts.push(part)
  if (f.parts.length > CAN.slots) { // the oldest part you have only one of makes room; pairs stay together
    const i = f.parts.slice(0, -1).findIndex((p) => f.parts.filter((q) => q === p).length === 1), [gone] = f.parts.splice(Math.max(0, i), 1); say(world, 'shed', { id: f.id, part: gone, x: f.x, y: f.y })
  }
  wear(f)
  const now = kit(f)
  f.hp = Math.min(now.hp, f.hp + (part === 'boiler' ? 45 : 0)); f.dashes = Math.max(0, f.dashes + now.dashes - was.dashes); f.plates = Math.max(0, f.plates + now.plates - was.plates)
  say(world, 'bolt', { id: f.id, part, n: now.n[part], x, y, form: !!now.form[part] && !was.form[part] })
}
// Two parts hang beside whoever won them. They float along until you slow down, settle, and arm a moment later.
// Then they wait for your feet: step left or step right.
const SIDE = 88
function offer(world, map, dt) {
  const busy = new Set()
  world.offers = world.offers.filter((o) => {
    const f = fighter(world, o.to)
    if (!f || f.out) return false
    if (f.dead > 0) { o.set = false; o.age = 0; return true }
    if (busy.has(o.to)) { o.wait = true; return true }
    busy.add(o.to); o.wait = false; o.age += dt
    if (o.set && (Math.abs(f.x - o.ax) > 330 || Math.abs(f.y - o.ay) > 190 || o.ay > world.melt - 40)) o.set = false
    if (!o.set) {
      const reach = (d) => { const h = ray(map, f.x, f.y, d * SIDE, 0, 15); return d * Math.max(44, SIDE * (h ? h.t : 1)) }
      o.ax = f.x; o.ay = f.y; o.lx = reach(-1); o.rx = reach(1)
      if (o.age > 0.35 && (f.ground && Math.abs(f.vx) < 150 || o.age > 2.6)) { o.set = true; o.arm = CAN.arm }
      return true
    }
    const l = Math.abs(f.x - o.ax - o.lx) < BODY.w + 17 && Math.abs(f.y - o.ay) < 56, r = Math.abs(f.x - o.ax - o.rx) < BODY.w + 17 && Math.abs(f.y - o.ay) < 56
    // Whoever already stands on one has to step off it first, so no part is ever taken by accident.
    if ((o.arm = Math.max(0, o.arm - dt)) > 0) { o.on = l || r; return true }
    if (o.on && !l && !r) o.on = false
    if ((!l && !r || o.on) && o.age < CAN.choose) return true
    const n = l && r ? (Math.abs(f.x - o.ax - o.lx) < Math.abs(f.x - o.ax - o.rx) ? 0 : 1) : l ? 0 : r ? 1 : f.x < o.ax ? 0 : 1
    bolt(world, f, o.parts[n], o.ax + (n ? o.rx : o.lx), o.ay)
    return false
  })
}

// ---- things lying about ----
export const wants = (f, item) => f.gun === 'tapper' || f.gun === item.type || f.ammo <= GUNS[f.gun].ammo * 0.2
export const nearGun = (world, f) => world.items.find((i) => i.kind === 'gun' && !wants(f, i) && Math.abs(i.x - f.x) < 48 && Math.abs(i.y - f.y) < 52)
function pick(world, f, input) {
  for (const c of world.crates) if (c.hp > 0 && Math.abs(c.x - f.x) < 42 && Math.abs(c.y - f.y) < 46) c.hp = 0 // walk into a crate and it bursts open
  for (const i of world.items) {
    if (i.gone || Math.abs(i.x - f.x) > 40 || Math.abs(i.y - f.y) > 48 || (i.not === f.id && i.life > 7.4)) continue
    if (i.kind === 'oil') { const max = kit(f).hp; if (f.hp > max - 8) continue; f.hp = Math.min(max, f.hp + OIL) }
    else if (i.kind === 'part') { if (!room(f, i.type)) continue; bolt(world, f, i.type, i.x, i.y) }
    else {
      const want = wants(f, i)
      if (!want && !input.take) continue
      if (f.gun === i.type) f.ammo = Math.min(Math.ceil(GUNS[i.type].ammo * 1.6), f.ammo + i.ammo)
      else {
        if (f.gun !== 'tapper' && f.ammo > 0) world.items.push({ id: world.nextId++, kind: 'gun', type: f.gun, ammo: f.ammo, x: f.x, y: f.y, vx: -f.face * 160, vy: -220, life: 8, not: f.id })
        f.gun = i.type; f.ammo = i.ammo; f.cool = 0.1; f.wind = 0; f.spin = 0
      }
    }
    i.gone = true
    say(world, 'take', { id: f.id, kind: i.kind, type: i.type, x: i.x, y: i.y })
  }
}
function moveThings(world, map, dt) {
  for (const c of world.crates) {
    if (c.hp <= 0) {
      say(world, 'crack', { x: c.x, y: c.y })
      const lucky = random(world) < 0.78
      world.items.push(lucky ? { id: world.nextId++, kind: 'part', type: PART_IDS[Math.floor(random(world) * PART_IDS.length)], ammo: 0, x: c.x, y: c.y, vx: 0, vy: -300, life: 40 } : { id: world.nextId++, kind: 'gun', type: 'x', ammo: 0, x: c.x, y: c.y, vx: 0, vy: -300, life: 40 })
      const i = world.items[world.items.length - 1]; if (i.type === 'x') { i.type = foundGun(world); i.ammo = GUNS[i.type].ammo }
    } else fall(c, map, dt, 21, c.chute)
  }
  world.crates = world.crates.filter((c) => c.hp > 0 && c.y < world.melt + 30)
  world.items = world.items.filter((i) => {
    if (i.gone) return false
    i.life -= dt; if (i.life <= 0 || i.y > world.melt + 20) return false
    fall(i, map, dt, 18, i.chute)
    return true
  })
}
function fall(o, map, dt, r, chute) {
  if (o.still && !o.vx) return
  o.vy = chute ? 130 : Math.min(700, o.vy + 1300 * dt)
  const dx = (o.vx || 0) * dt, dy = o.vy * dt, hit = ray(map, o.x, o.y, dx, dy, r)
  if (hit && !hit.inside) { o.x += dx * hit.t + hit.nx * 0.2; o.y += dy * hit.t + hit.ny * 0.2; if (hit.nx) o.vx *= -0.4; if (hit.ny < 0) land(o); else if (hit.ny) o.vy = 0 } else { o.x += dx; o.y += dy }
  if (o.vy > 0) for (const l of map.ledges) if (o.x > l.x && o.x < l.x + l.w && o.y + r >= l.y && o.y + r - dy <= l.y + 3) { o.y = l.y - r; land(o) }
}
const land = (o) => { if (o.vy > 200 && !o.chute) { o.vy *= -0.3; o.vx *= 0.5 } else { o.vy = 0; o.vx = 0; o.still = true; o.chute = false } }

// The next body's place is picked a moment early, so the eye can travel there first.
function spot(world, f, map) {
  let best = null, score = -1e9
  const low = Math.min(RULES.tiers - 1, world.surge + (world.rising > 0 ? 1 : 0))
  for (const n of map.nav.nodes) {
    if (n.tier < low || n.tier > low + 2 || n.y + BODY.h > world.melt - 60) continue
    let near = 1500
    for (const e of world.fighters) if (e !== f && up(e) && foes(e, f)) near = Math.min(near, Math.hypot(e.x - n.x, e.y - n.y) + (clear(map, e.x, e.y, n.x, n.y) ? 0 : 200))
    const s = -Math.abs(Math.min(near, 1100) - 820) * (near < 820 ? 1.6 : 1) + random(world) * 140
    if (s > score) { score = s; best = n }
  }
  best ||= map.nav.nodes.reduce((a, b) => b.y < a.y ? b : a) // everything else is under melt
  f.spot = [best.x, best.y]; f.x = best.x; f.y = best.y; f.vx = f.vy = 0
  say(world, 'drop', { id: f.id, x: f.x, y: f.y })
}
function respawn(world, f, map) {
  if (!f.spot) spot(world, f, map)
  const gun = foundGun(world)
  Object.assign(f, body(f.spot), { gun, ammo: Math.ceil(GUNS[gun].ammo * 0.6) }) // rebuilt robots land armed
  const k = kit(f); f.hp = k.hp; f.dashes = k.dashes; f.plates = k.plates
  say(world, 'spawn', { id: f.id, x: f.x, y: f.y })
  // Whoever is behind comes back with something new, so a bad start is not a lost match.
  if (f.parts.length <= Math.min(3, world.surge)) { const can = PART_IDS.filter((p) => room(f, p)); bolt(world, f, can[Math.floor(random(world) * can.length)]) }
}

export function standings(world) {
  return [...world.fighters].sort((a, b) => (a.out ? a.place : 0) - (b.out ? b.place : 0) || b.kos - a.kos || b.dealt - a.dealt)
}
export { floorY, clear, heap }
