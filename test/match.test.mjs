import test from 'node:test'
import assert from 'node:assert/strict'
import { BODY, RULES, TWIST_IDS } from '../src/sim/config.mjs'
import { buildHeap, floorY, heap, meltAfter, route } from '../src/sim/heap.mjs'
import { createWorld, step, up } from '../src/sim/world.mjs'
import { createMinds, think } from '../src/sim/bots.mjs'
import { lineup } from '../src/game/lineup.mjs'
const play = (seed, heat = 5, crews = false, each = () => {}) => { const w = createWorld({ seed, crews, players: lineup([], { crews }) }), m = createMinds(w, heat, seed); while (w.phase !== 'over' && w.tick < 60 * 260) { step(w, think(w, m, 1 / 60)); each(w) } return w }

test('two hundred towers: from every place to stand there is a way to the roof', () => {
  for (let s = 1; s <= 200; s++) { const m = buildHeap(s), roof = m.nav.nodes.find((n) => n.tier === RULES.tiers - 1); for (const n of m.nav.nodes.filter((_, i) => i % 9 === 0)) assert.ok(route(m, n, roof, 1e9), `tower ${s} at ${n.x},${n.y}`); assert.equal(m.starts.length, RULES.robots); assert.ok(m.guns.length >= 8 && m.crates.length >= 6) }
})
test('nobody starts or lies inside a wall', () => { for (let s = 1; s < 60; s++) { const m = heap(s); for (const [x, y] of [...m.starts, ...m.guns, ...m.crates]) assert.ok(!m.solids.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h), `${s}`) } })
test('the same seed plays the same match', () => { const a = play(11), b = play(11); assert.equal(a.tick, b.tick); assert.deepEqual(a.fighters.map((f) => [f.kos, f.place, f.x]), b.fighters.map((f) => [f.kos, f.place, f.x])) })
test('every match ends with one robot standing, every place is given once, and nobody leaves the world', () => {
  for (const seed of [21, 22, 23, 24]) {
    const w = play(seed, 3 + seed % 5, false, (w) => { for (const f of w.fighters) if (up(f)) assert.ok(Number.isFinite(f.x + f.y) && f.x >= 0 && f.x <= 4600 && f.y < 400 && f.parts.length <= 6) })
    assert.equal(w.phase, 'over'); assert.ok(w.time < 190); assert.ok(w.fighters.filter((f) => !f.out).length <= 1); assert.deepEqual(w.fighters.map((f) => f.place).sort((a, b) => a - b).slice(1), [2, 3, 4, 5, 6, 7, 8, 9, 10])
  }
})
test('three crews of three; one crew is left', () => { const w = play(31, 5, true); assert.equal(w.fighters.length, 9); assert.ok(new Set(w.fighters.filter((f) => !f.out).map((f) => f.team)).size <= 1) })
test('beaten robots come back until the fourth siren; after that only with a spare they earned', () => {
  let late = 0, early = 0; const spent = new Map(), paid = new Map(), earned = new Set(), count = (map, id) => map.set(id, (map.get(id) || 0) + 1)
  play(41, 6, false, (w) => { for (const e of w.events) { if (e.k === 'crowned') count(paid, e.id); if (e.k === 'spare') { count(paid, e.id); assert.ok(!earned.has(e.id)); earned.add(e.id); assert.ok(w.fighters.find((f) => f.id === e.id).kos >= RULES.spare) } if (e.k === 'beat') { if (w.surge >= RULES.rebuilt) { late++; assert.equal(e.back, e.spent); if (e.spent) { count(spent, e.id); assert.ok(spent.get(e.id) <= (paid.get(e.id) || 0)) } } else { early++; assert.equal(e.back, true) } } } })
  assert.ok(early > 0 && late > 0 && spent.size > 0)
})
test('the melt covers one storey a surge, leaves the next dry, and in the end takes everything', () => {
  for (let n = 1; n <= RULES.surges; n++) { assert.ok(meltAfter(n) < floorY(n - 1)); assert.ok(meltAfter(n) > floorY(n) + 40) }
  const w = createWorld({ seed: 5, players: [{ id: 'a' }, { id: 'b' }] }); while (w.phase !== 'over' && w.tick < 60 * 260) step(w, {}); assert.equal(w.phase, 'over'); assert.ok(w.time < 175, `${w.time}`)
})
test('the melt hurts and throws a robot out again', () => {
  const w = createWorld({ seed: 5, count: 0.01, players: [{ id: 'a' }, { id: 'b' }] }); step(w); const a = w.fighters[0]; a.x = 20; a.y = 66; a.safe = 0; step(w); step(w); assert.ok(a.hp < BODY.hp && a.vy < -500)
})
test('the first match is gentler than heat 1, and heat 10 is sharper than both', () => { const m = (h) => [...createMinds(createWorld({ seed: 1, players: lineup([]) }), h).values()][0].level; assert.ok(m(0).miss > m(1).miss && m(1).miss > m(10).miss && m(1).react > m(10).react) })
test('the crown goes to the first to beat two, then to whoever beats its owner, and pays one spare body at the 4th siren', () => {
  let king = null, moves = 0, paid = 0
  play(43, 6, false, (w) => { for (const e of w.events) { if (e.k === 'crown') { if (king) assert.equal(e.from, king); else assert.ok(w.fighters.find((f) => f.id === e.id).kos >= 2); king = e.id; moves++ } if (e.k === 'crowned') { paid++; assert.equal(e.id, king); assert.ok(w.fighters.find((f) => f.id === e.id).spare >= 1) } } king = w.crown })
  assert.ok(moves > 1 && paid <= 1)
})
test('every odd rule plays through to one winner', () => { for (const twist of TWIST_IDS) { const w = createWorld({ seed: 12, twist, players: lineup([]) }), minds = createMinds(w, 6, 3); while (w.phase !== 'over' && w.tick < 60 * 200) step(w, think(w, minds, 1 / 60)); assert.equal(w.phase, 'over', twist); assert.equal(w.fighters.filter((f) => f.place === 1).length, 1) } })
test('crates and oil stay where the builder put them', () => { let stay = 0, all = 0; for (let s = 1; s <= 60; s++) { const w = createWorld({ seed: s, players: [{ id: 'a' }, { id: 'b' }], count: 0.01 }); for (const f of w.fighters) { f.x = 30; f.y = -9000 } const things = [...w.crates, ...w.items.filter((i) => i.kind === 'oil')], was = things.map((c) => c.y); for (let i = 0; i < 90; i++) step(w, {}); things.forEach((c, i) => { all++; if (Math.abs(c.y - was[i]) < 6) stay++ }) } assert.ok(stay / all > 0.95, `${stay} of ${all}`) })
