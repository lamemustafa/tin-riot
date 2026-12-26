// The whole match as plain data. Nothing here knows about screens, sound or the network.
import { BODY, BOMB, RULES, STEP } from './config.mjs'
import { MAPS, clear } from './map.mjs'
import { random } from './math.mjs'
import { move } from './move.mjs'
import { say, fighter, foes, winner } from './rules.mjs'
import { fire, hold, worth, shot, moveShots } from './guns.mjs'
import { damage } from './hurt.mjs'
import { moveScraps, stock, pick, placeGun } from './loot.mjs'
export { fighter, foes, power, standings } from './rules.mjs'
export { hold, traceBank } from './guns.mjs'
export { wants, nearGun } from './loot.mjs'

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
  hold(world, f, input)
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
  if ((input.fire || input.auto && worth(world, f)) && f.cool <= 0) fire(world, f, input)
  if (input.bomb && !f.bombHeld && f.bombs > 0) {
    f.bombs--; f.safe = 0
    const c = Math.cos(f.aim), s = Math.sin(f.aim)
    shot(world, f, { kind: 'bomb', x: f.x + c * 14, y: f.y - 4 + s * 14, vx: c * BOMB.throw + f.vx * 0.4, vy: s * BOMB.throw - 120 + f.vy * 0.25, life: BOMB.fuse, radius: 9, damage: 0, gravity: BOMB.gravity, bounces: 9, bounce: BOMB.bounce, burst: BOMB, push: 0 })
    say(world, 'throw', { id: f.id, x: f.x, y: f.y })
  }
  f.bombHeld = !!input.bomb
  pick(world, f, input)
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
