import test from 'node:test'
import assert from 'node:assert/strict'
import { match, still } from './help.mjs'
import { MAPS, grid, CELL } from '../src/sim/map.mjs'
import { lineup, RIVAL_LOOK } from '../src/game/lineup.mjs'
import { createTally } from '../src/game/tally.mjs'
import { standings, fighter } from '../src/sim/world.mjs'
import { RULES, BODY } from '../src/sim/config.mjs'
const six = (o) => lineup([{ name: 'You', look: 0 }], { seed: 5, ...o })

test('a full match ends on time, nobody leaves the glasshouse, and points add up', () => {
  const m = MAPS.glasshouse; let ko = 0, points = 0
  const w = match({ players: six().map((p) => ({ ...p, bot: p.bot || 'rivet' })), heat: 5, seed: 11, each: (w) => {
    for (const f of w.fighters) { assert.ok(Number.isFinite(f.x + f.y + f.vx + f.vy + f.hp)); if (f.dead <= 0) assert.ok(f.x > 0 && f.x < m.w && f.y > 0 && f.y < m.h) }
    for (const e of w.events) if (e.k === 'beat') { ko++; if (e.by !== e.id) points += e.points }
  } })
  assert.equal(w.phase, 'over'); assert.ok(Math.abs(w.tick / 60 - RULES.time - RULES.count) < 1); assert.ok(ko > 20, `${ko} knock-outs`)
  assert.equal(standings(w).reduce((n, t) => n + t.points, 0), points); assert.equal(w.fighters.reduce((n, f) => n + f.deaths, 0), ko)
})
test('doing nothing loses', () => {
  for (const seed of [1, 2, 3]) { const w = match({ players: six(), heat: 1, seed, over: { a: still } }), t = standings(w), me = fighter(w, 'a'); assert.notEqual(t[0].team, 0); assert.equal(me.points, 0); assert.ok(me.deaths >= 2) }
})
test('the same seed plays the same match; another seed does not', () => {
  const end = (seed) => JSON.stringify(match({ players: six().map((p) => ({ ...p, bot: p.bot || 'dot' })), seed, time: 40 }).fighters.map((f) => [f.x, f.y, f.points, f.hp]))
  assert.equal(end(8), end(8)); assert.notEqual(end(8), end(9))
})
test('hotter bots land more shots', () => {
  const rate = (heat) => { let l = 0, f = 0; for (const seed of [1, 2, 3]) for (const p of match({ players: six().map((p) => ({ ...p, bot: p.bot || 'pip' })), heat, seed }).fighters) { l += p.landed; f += p.fired } return l / f }
  const cool = rate(1), hot = rate(10); assert.ok(hot > cool * 1.15, `${cool} ${hot}`)
})
test('every open place in the arena can be reached', () => {
  const g = grid(MAPS.glasshouse), open = g.open || g.free || g.cells; assert.ok(open, Object.keys(g).join())
  const W = g.w || g.cols || Math.ceil(MAPS.glasshouse.w / CELL), all = [...open.keys()].filter((i) => open[i]), seen = new Set([all[0]]), q = [all[0]]
  while (q.length) { const i = q.pop(); for (const n of [i - W, i + W, i % W ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1]) if (n >= 0 && n < open.length && open[n] && !seen.has(n)) { seen.add(n); q.push(n) } }
  assert.equal(seen.size, all.length); assert.ok(all.length > 500)
})
test('nobody starts on top of a rival', () => {
  match({ players: six(), time: 1, each: (w) => { if (w.tick === 1) for (const a of w.fighters) for (const b of w.fighters) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > BODY.w * 6) } })
})
test('six turn up, all different, for one player, two players, and two on a team', () => {
  const two = [{ name: 'A', look: 3 }, { name: 'B', look: 3 }]
  for (const p of [six(), lineup(two, { seed: 2 }), lineup(two, { seed: 2, sides: 'team' })]) { assert.equal(p.length, 6); assert.equal(new Set(p.map((x) => x.look)).size, 6); assert.equal(new Set(p.map((x) => x.id)).size, 6); for (const b of p.filter((x) => x.bot)) assert.equal(b.look, RIVAL_LOOK[b.bot]) }
  const t = lineup(two, { seed: 2, sides: 'team' }); assert.equal(t[0].team, t[1].team); assert.equal(new Set(t.map((x) => x.team)).size, 3); assert.equal(new Set(lineup(two, { seed: 2 }).map((x) => x.team)).size, 6)
})
test('the rival who beats you most always comes back', () => {
  for (let seed = 1; seed < 30; seed++) assert.ok(six({ seed, rivals: { moth: [1, 9] } }).some((p) => p.bot === 'moth'))
})
test('the last screen tells the truth about the match', () => {
  const t = createTally('a'); const w = match({ players: six(), heat: 1, seed: 4, over: { a: still }, each: (w) => t.events(w, w.events) }), r = t.result(w), me = fighter(w, 'a')
  assert.equal(r.rows.length, 6); assert.equal(r.won, false); assert.equal(Object.values(t.lost).reduce((a, b) => a + b, 0) <= me.deaths, true); assert.deepEqual([...r.rows].map((x) => x.points), r.rows.map((x) => x.points).sort((a, b) => b - a)); assert.match(r.why, /won by|won on/)
})
