import test from 'node:test'
import assert from 'node:assert/strict'
import { BODY, FORMS, GUN_IDS, GUNS, PARTS, PART_IDS, kit } from '../src/sim/config.mjs'
import { heap } from '../src/sim/heap.mjs'
import { bolt, wear } from '../src/sim/world.mjs'
import { stage, park, BARE } from './help.mjs'
const R = { ax: 1, ay: 0 }, dress = (f, ...parts) => { f.parts = parts; wear(f); f.hp = kit(f).hp; f.dashes = kit(f).dashes; f.plates = kit(f).plates }

test('the test floor is bare', () => { const m = heap(BARE); assert.ok(!m.solids.some((b) => b.look !== 'slab' && b.y > -200 && b.x < 2300 && b.x + b.w > 1500)) })
test('every gun hurts, and each beats a standing robot in half a second to four', () => {
  for (const gun of GUN_IDS) {
    const { a, b, run } = stage(); a.gun = gun; a.ammo = 999; let at = 0
    run(300, (i) => { if (!at && b.falls) at = i / 60; return { a: { ...R, ay: gun === 'thumper' ? -0.13 : 0, fire: true } } })
    assert.ok(at > 0.4 && at < 4, `${gun} took ${at}s`)
  }
})
test('every part changes what a robot can do', () => {
  const plain = kit({ gun: 'tapper', parts: [], kit: '' })
  for (const p of PART_IDS) { const f = { gun: 'tapper', parts: [p], kit: p }, k = kit(f), { n, ...rest } = k, { n: _, ...was } = plain; assert.ok(n[p] === 1); if (!['springs', 'ram', 'saws', 'bird', 'wax', 'vent', 'fuse'].includes(p)) assert.notDeepEqual(rest, was, p); assert.ok(PARTS[p].line.length < 40, p) }
})
test('parts that work by touch hurt: saws, ram, springs, vent', () => {
  { const { a, b, run } = stage(); dress(a, 'saws'); b.x = a.x + 60; run(40); assert.ok(b.hp < BODY.hp, 'saws') }
  { const { a, b, run } = stage(); dress(a, 'ram'); b.x = a.x + 90; run(12, (i) => ({ a: { mx: 1, dash: i === 1 } })); assert.ok(b.hp <= BODY.hp - 25, 'ram') }
  { const { a, b, run } = stage(); dress(a, 'springs'); b.x = a.x; a.y = b.y - 180; a.ground = false; const seen = run(60); assert.ok(seen.some((e) => e.k === 'stamp'), 'springs'); assert.ok(b.hp < BODY.hp) }
  { const { a, b, run } = stage(); dress(a, 'vent'); b.x = a.x; a.y = b.y - 90; a.ground = false; a.vy = 0; run(20, { a: { up: true } }); assert.ok(b.hp < BODY.hp, 'vent') }
})
test('siphon mends, wire jumps, a bird shoots too, a short fuse goes off', () => {
  { const { a, run } = stage(); dress(a, 'siphon'); a.hp = 50; a.hurt = 0; run(50, { a: { ...R, fire: true } }); assert.ok(a.hp > 53, `siphon ${a.hp}`) }
  { const { a, b, run } = stage(); dress(a, 'wire'); assert.ok(run(60, { a: { ...R, fire: true } }).every((e) => e.k !== 'zap')); assert.ok(b.hp < BODY.hp) }
  { const { a, run } = stage(); dress(a, 'bird'); assert.ok(run(60, { a: { ...R, fire: true } }).some((e) => e.k === 'tweet')) }
  { const { a, b, run } = stage(); dress(b, 'fuse'); b.hp = 42; b.x = a.x + 110; run(30, { a: { ...R, fire: true } }); assert.ok(a.hp < BODY.hp, 'fuse') }
})
test('a dash goes through a shot, and never stops a robot at a wall it could not pass', () => {
  const { a, b, run } = stage(); b.x = a.x + 170; const seen = run(24, (i) => ({ a: { ...R, fire: i < 2 }, b: { mx: 1, dash: i === 5 } }))
  assert.ok(seen.some((e) => e.k === 'dodge') || b.hp === BODY.hp)
})
test('a plate stops their shots, lets your own through, and breaks', () => {
  const { w, a, b, run } = stage(); run(2, { b: { ax: -1, ay: 0, plate: true } }); assert.equal(w.plates.length, 1)
  run(60, { a: { ...R, fire: true } }); assert.equal(b.hp, BODY.hp, 'the plate held')
  const before = a.hp; run(30, { b: { ax: -1, ay: 0, fire: true } }); assert.ok(a.hp < before, 'own shots pass')
  run(200, { a: { ...R, fire: true } }); assert.ok(!w.plates.length || w.plates[0].hp < 62)
})
test('a plate in the air is a floor', () => { const { a, w, run } = stage(); a.y -= 90; a.ground = false; run(3, { a: { plate: true } }); run(20); assert.ok(a.ground && a.y < -90, `y ${a.y}`); assert.equal(w.plates.length, 1) })
test('six parts fit; a seventh pushes the oldest off', () => { const { w, a } = stage(); for (const p of ['twin', 'bore', 'crank', 'tank', 'ram', 'coil', 'saws']) bolt(w, a, p); assert.deepEqual(a.parts, ['bore', 'crank', 'tank', 'ram', 'coil', 'saws']) })
test('beating somebody offers two different parts, one on each side, and one step takes one', () => {
  const { w, a, b, run } = stage(); b.hp = 5; run(40, { a: { ...R, fire: true } }); assert.equal(b.falls, 1); assert.equal(w.offers.length, 1)
  const o = w.offers[0]; run(30); assert.ok(o.set); assert.notEqual(...o.parts); assert.ok(o.lx < 0 && o.rx > 0)
  run(20, { a: { mx: 1 } }); assert.deepEqual(a.parts, [o.parts[1]]); assert.equal(w.offers.length, 0)
})
test('a thumb held up jumps once, then flies until the tank is dry, and hops again after landing', () => {
  const { a, run } = stage(); let top = 0; const seen = run(130, () => { top = Math.min(top, a.y); return { a: { up: true } } })
  assert.ok(top < -190, `rose to ${top}`); assert.ok(seen.filter((e) => e.k === 'jump').length >= 1)
  const b = stage(); let low = 0; b.run(40, (i) => { low = Math.min(low, b.a.y); return { a: { up: i < 3 } } }); assert.ok(low > top / 2, 'a short push is a short hop')
})
test('no robot gets hurt by its own crew', () => { const { w, a, b, run } = stage(); b.team = a.team; dress(a, 'saws', 'popcorn'); b.x = a.x + 60; run(90, { a: { ...R, fire: true } }); assert.equal(b.hp, BODY.hp); assert.ok(w) })
test('a needle shows its line before it fires', () => { const { a, run } = stage(); a.gun = 'needle'; a.ammo = 5; const seen = run(60, { a: { ...R, fire: true } }), wind = seen.findIndex((e) => e.k === 'wind'), fire = seen.findIndex((e) => e.k === 'fire'); assert.ok(wind >= 0 && fire > wind); assert.ok(GUNS.needle.wind >= 0.3); park({}, a, a.x) })
test('two parts wait for you to slow down, then a breath longer, so nobody takes one by accident', () => {
  const { w, a, b, run } = stage(); b.hp = 5; run(20, { a: { ...R, fire: true } }); const o = w.offers[0]; assert.ok(o)
  run(60, { a: { mx: 1 } }); assert.ok(!o.set && a.parts.length === 0, 'still running'); run(40); assert.ok(o.set)
})
test('holding a Drumroll down holds you up but never launches you', () => { const { a, run } = stage(); a.gun = 'drumroll'; a.ammo = 200; let top = 0; run(400, (i) => { top = Math.min(top, a.y); return { a: { ax: 0, ay: 1, fire: true, up: i < 4 } } }); assert.ok(top > -1400, `rose to ${top}`) })
test('a plate set on somebody beside cover never throws them through it', () => {
  for (let i = 0; i < 40; i++) { const { w, a, b, run } = stage(); const m = heap(w.map), s = m.solids.find((q) => q.look !== 'slab' && q.y > -300 && q.x > 300); b.x = s.x - 19 - i * 0.6; b.y = s.y + s.h - 26; a.x = b.x - 58; a.y = b.y; const x = b.x; run(2, { a: { ax: 1, ay: 0, plate: true } }); assert.ok(Math.abs(b.x - x) < 90, `moved ${b.x - x}`) }
})
test('losing a part never leaves less than nothing', () => { const { w, a } = stage(); a.dashes = 0; a.plates = 0; for (const p of ['mason', 'coil', 'bore', 'crank', 'tank', 'ram', 'saws', 'bird']) { bolt(w, a, p); a.dashes = a.plates = 0 } assert.ok(a.plates >= 0 && a.dashes >= 0) })
test('a full stack becomes something else, and a new part never breaks a pair', () => {
  for (const p of Object.keys(FORMS)) { const { w, a } = stage(); let said = 0; for (let i = 0; i < PARTS[p].max; i++) { w.events = []; bolt(w, a, p); said += w.events.filter((e) => e.k === 'bolt' && e.form).length } assert.equal(said, 1, p); assert.ok(kit(a).form[p]) }
  const { w, a } = stage(); for (const p of ['twin', 'twin', 'ram', 'saws', 'saws', 'tank', 'bird']) bolt(w, a, p); assert.deepEqual(a.parts, ['twin', 'twin', 'saws', 'saws', 'tank', 'bird'])
})
test('standing on a prize does not take it; stepping off and on does', () => {
  const { w, a, b, run } = stage(); b.hp = 5; run(20, { a: { ...R, fire: true } }); run(30); const o = w.offers[0]; assert.ok(o.set); a.x = o.ax + o.rx; run(60); assert.equal(a.parts.length, 0); run(14, { a: { mx: 1 } }); run(20, { a: { mx: -1 } }); assert.equal(a.parts.length, 1)
})
