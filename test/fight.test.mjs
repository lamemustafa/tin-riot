import test from 'node:test'
import assert from 'node:assert/strict'
import { duel, run, hold } from './help.mjs'
import { GUNS, FOUND_GUNS, GUN_IDS, BODY, SCRAP, POWERS, RULES, gunStats, tierOf } from '../src/sim/config.mjs'
import { MAPS, clear } from '../src/sim/map.mjs'
import { step } from '../src/sim/world.mjs'

const lane = () => { const m = MAPS.glasshouse; for (let x = 200; x < 1700; x += 20) if (clear(m, x, 1270, x + 420, 1270, 24)) return x; throw new Error('no open floor') }
const facing = (apart, more) => { const d = duel({ apart, ...more }), x = lane(); d.a.x = x; d.b.x = x + apart; return d }

for (const id of GUN_IDS) test(`${GUNS[id].name} hurts what it is pointed at`, () => {
  const { w, a, b } = facing(130); a.gun = id; a.ammo = 99; const before = b.hp; let least = before
  run(w, 2.5, { a: hold({ ax: 1, fire: true }) }, () => { least = Math.min(least, b.dead > 0 ? 0 : b.hp) })
  assert.ok(least < before - 15, `only ${before - least}`)
})
test('no gun knocks out a fresh robot in one shot at first power', () => {
  for (const id of GUN_IDS) { const g = gunStats(id, 0); assert.ok(g.damage * (g.pellets || 1) < BODY.hp, id) }
})
test('every gun gains something at each power step', () => {
  for (const id of GUN_IDS) for (const t of [1, 2]) assert.notDeepEqual(gunStats(id, t), gunStats(id, t - 1), `${id} ${t}`)
})
test('an empty found gun turns back into the popper, which never runs out', () => {
  const { w, a } = facing(400); a.gun = 'rattler'; a.ammo = 2; run(w, 1, { a: hold({ ax: 1, fire: true }) })
  assert.equal(a.gun, 'popper'); assert.equal(a.ammo, Infinity)
})
test('shots do not pass through the floor', () => {
  const { w, a, b } = facing(200); b.y = 1270; a.gun = 'longneck'; a.ammo = 9; const hp = b.hp
  run(w, 1, { a: hold({ ay: 1, fire: true }) }); assert.equal(b.hp, hp)
})
test('a hit pushes the target away', () => {
  const { w, a, b } = facing(120); a.gun = 'bellows'; a.ammo = 9; let v = 0
  run(w, 0.4, { a: hold({ ax: 1, fire: true }) }, () => { v = Math.max(v, b.vx) }); assert.ok(v > 60, `speed ${v}`)
})
test('bellows fired down lifts you', () => {
  const { w, a } = facing(400); a.gun = 'bellows'; a.ammo = 9; const y = a.y; let top = y
  run(w, 0.6, { a: hold({ ay: 1, fire: true }) }, () => { top = Math.min(top, a.y) }); assert.ok(y - top > 40, `rose ${y - top}`)
})
test('dash is one move for one press, and passes on time', () => {
  const { w, a } = facing(400); let n = 0
  run(w, 1.4, { a: hold({ mx: 1, dash: true }) }, (l) => { n += l.filter((e) => e.k === 'dash' && e.id === 'a').length }); assert.equal(n, 1)
})
test('a thrown bomb goes off and hurts', () => {
  const { w, a, b } = facing(260); const hp = b.hp; let boom = false; assert.ok(a.bombs > 0)
  run(w, 2, (i) => ({ a: hold({ ax: 1, bomb: i < 3 }) }), (l) => { boom ||= l.some((e) => e.k === 'burst') }); assert.ok(boom); assert.ok(b.hp < hp || a.hp < BODY.hp)
})
test('shell plates soak hits before health does', () => {
  const { w, a, b } = facing(130); b.shell = POWERS.shell.plates * POWERS.shell.plate; const hp = b.hp; run(w, 0.5, { a: hold({ ax: 1, fire: true }) })
  assert.equal(b.hp, hp); assert.ok(b.shell < POWERS.shell.plates * POWERS.shell.plate)
})
test('mirror sends shots back to the shooter', () => {
  const { w, a, b } = facing(150); b.mirror = 5; const mine = a.hp, theirs = b.hp; let least = mine
  run(w, 1.5, { a: hold({ ax: 1, fire: true }) }, () => { least = Math.min(least, a.hp) }); assert.equal(b.hp, theirs); assert.ok(least < mine)
})
test('overclock fires faster', () => {
  const shots = (on) => { const { w, a } = facing(400); if (on) a.overclock = 8; run(w, 2, { a: hold({ ax: 1, fire: true }) }); return a.fired }
  assert.ok(shots(true) > shots(false) * 1.4)
})
test('feather keeps the tank full; without it the tank runs dry', () => {
  const left = (on) => { const { w, a } = facing(400); if (on) a.feather = 10; let low = 1; run(w, 2.5, { a: hold({ my: -1 }) }, () => { low = Math.min(low, a.fuel) }); return low }
  assert.ok(left(true) > 0.95); assert.ok(left(false) < 0.05)
})
test('a knock-out scores, drops scrap, keeps half, and the robot comes back', () => {
  const { w, a, b } = facing(130); b.hp = 5; b.scrap = 8; const back = run(w, 6, (i) => ({ a: hold({ ax: 1, fire: i < 20 }) }), () => !(b.deaths === 1 && b.dead <= 0))
  assert.equal(a.points, 1); assert.equal(b.deaths, 1); assert.equal(b.scrap, 8 * SCRAP.keep); assert.ok(back < BODY.respawn + 1.5); assert.equal(b.nemesis, 'a'); assert.ok(b.hp > 5)
})
test('scrap makes the gun stronger at the stated amounts', () => {
  assert.deepEqual([0, SCRAP.tiers[1] - 1, SCRAP.tiers[1], SCRAP.tiers[2] - 1, SCRAP.tiers[2], SCRAP.max].map(tierOf), [0, 0, 1, 1, 2, 2])
})
test('a clear leader carries the bounty, and it pays extra', () => {
  const { w, a, b } = facing(130); b.points = RULES.bounty - 1; a.hp = 5; run(w, 0.5, { b: hold({ ax: -1, fire: true }) }, () => a.deaths === 0)
  assert.equal(w.bounty, 'b'); const from = b.points
  run(w, 4, {}, () => a.dead > 0); a.safe = 0; a.x = b.x - 130; a.y = b.y; b.hp = 5; b.safe = 0
  run(w, 1, { a: hold({ ax: 1, fire: true }) }, () => b.deaths === 0); assert.equal(from, RULES.bounty); assert.equal(a.points, 2); assert.equal(w.bounty, null)
})
test('the last half minute pays double', () => {
  const { w, a, b } = facing(130, { time: RULES.overdrive - 1 }); b.hp = 5; run(w, 1, { a: hold({ ax: 1, fire: true }) }); assert.equal(a.points, 2)
})
test('team mates cannot hurt each other', () => {
  const { w, a, b } = facing(130); b.team = a.team; const hp = b.hp; run(w, 2, { a: hold({ ax: 1, fire: true }) }); assert.equal(b.hp, hp)
})
test('health comes back after a rest', () => {
  const { w, a } = facing(400); a.hp = 40; a.hurt = 0; run(w, BODY.regenAfter - 0.5); assert.ok(a.hp < 45); run(w, 4); assert.ok(a.hp > 60)
})
test('found guns are all different in how they shoot', () => {
  const kinds = FOUND_GUNS.map((id) => { const g = GUNS[id]; return [g.rate, g.speed, g.damage, g.pellets || 1].join() }); assert.equal(new Set(kinds).size, FOUND_GUNS.length)
})
test('running with the thumb a little high stays on the floor; a clear push up leaves it', () => {
  const up = (deg) => { const { w, a } = facing(300), k = deg * Math.PI / 180; run(w, 0.5, { a: hold({ mx: Math.cos(k), my: -Math.sin(k) }) }); return !a.ground }
  assert.equal(up(10), false); assert.equal(up(25), false); assert.equal(up(60), true)
})
test('half a push climbs slower than a full one', () => {
  const rise = (my) => { const { w, a } = facing(300), y = a.y; run(w, 0.6, { a: hold({ my }) }); return y - a.y }
  assert.ok(rise(-1) > rise(-0.6) * 1.4 && rise(-0.6) > 0)
})
test('the gun is drawn onto a rival near the aim, and not onto one far off it', () => {
  const at = (deg) => { const { w, a } = facing(300); run(w, 0.3, { a: hold({ ax: Math.cos(deg * Math.PI / 180), ay: -Math.sin(deg * Math.PI / 180), assist: 1 }) }); return a.mark }
  assert.equal(at(5), 'b'); assert.equal(at(50), null)
})
test('shooting by itself waits for a rival, and never shoots a mirror or a protected robot', () => {
  const fired = (more) => { const { w, a, b } = facing(300, {}); Object.assign(b, more); run(w, 0.5, { a: hold({ ax: 1, assist: 1, auto: true }) }); return a.fired }
  assert.ok(fired({}) > 0); assert.equal(fired({ mirror: 9 }), 0); assert.equal(fired({ safe: 9 }), 0)
})
test('beating a rival gives health, a full pack and a ready dash', () => {
  const { w, a, b } = facing(130); a.hp = 50; a.fuel = 0.1; a.dashWait = 1.4; b.hp = 5
  run(w, 1, { a: hold({ ax: 1, fire: true }) }, () => !(b.dead > 0) || false)
  assert.ok(b.dead > 0); assert.ok(Math.abs(a.hp - 50 - BODY.prize) < 3, String(a.hp)); assert.equal(a.fuel, 1); assert.equal(a.dashWait, 0)
})
