// Being hit, being beaten, and what the winner gets.
import { BODY, POWERS, RULES, SCRAP } from './config.mjs'
import { random } from './math.mjs'
import { say, fighter, foes } from './rules.mjs'

export function damage(world, e, by, amount, px, py, gun, quiet, x = e.x, y = e.y) {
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
    if (by.dead <= 0) { by.hp = Math.min(BODY.hp, by.hp + BODY.prize); by.fuel = 1; by.dashWait = 0 }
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
