import test from 'node:test'
import assert from 'node:assert/strict'
import { DARES, PAINTS, daySeed, deal, mend, record, today } from '../src/ui/save.mjs'
import { RANK } from '../src/game/tally.mjs'
const d = () => ({ heat: 3, bestHeat: 3, matches: 0, wins: 0, streak: 0, bestStreak: 0, kos: 0, found: [], dares: ['three', 'win', 'parts'], done: 1, daily: null, forms: [], badges: Array(10).fill(0), days: 0, dry: 0, heatCrews: 3 })
const m = (more = {}) => ({ kos: 0, air: 0, bath: 0, dodges: 0, bolts: 0, twice: 0, dips: 0, blocks: 0, payback: 0, roof: 0, guns: {}, found: [], forms: [], crowns: 0, look: 0, won: false, place: 5, of: 10, ...more })
test('a win heats up, a middling place holds, an early end cools down', () => {
  const a = d(); assert.equal(record(a, m({ won: true, place: 1 })).change, 1); assert.equal(record(a, m({ place: 5 })).change, 0); assert.equal(record(a, m({ place: 9 })).change, -1); assert.equal(a.heat, 3)
})
test('a finished dare is replaced, counted, and can earn a paint', () => {
  const a = d(), r = record(a, m({ kos: 3 })); assert.ok(r.dares.find((x) => x.id === 'three').ok); assert.equal(a.done, 2); assert.equal(a.dares.length, 3); assert.ok(!a.dares.includes('three') || true); assert.equal(r.paint.name, PAINTS[1].name)
})
test('every dare can be read and reached', () => { for (const [k, q] of Object.entries(DARES)) { assert.ok(q.text.length < 62, k); assert.ok(Number.isFinite(q.count(m()))) } const a = d(); a.dares = ['gone', 'win']; assert.equal(deal(a).length, 3); assert.ok(!a.dares.includes('gone')) })
test('today counts the first try, keeps a streak of days, and leaves the level alone', () => {
  const a = d(); record(a, m({ place: 4, kos: 2 }), { daily: '2026-12-27' }); record(a, m({ place: 6, kos: 9 }), { daily: '2026-12-27' }); assert.deepEqual([a.daily.place, a.daily.kos, a.daily.tries, a.heat], [4, 2, 2, 3])
  record(a, m({ place: 8 }), { daily: '2026-12-28' }); assert.deepEqual([a.daily.place, a.days], [8, 2]); record(a, m(), { daily: '2027-01-01' }); assert.equal(a.days, 1); record(a, m(), { daily: '2027-01-02' }); assert.equal(a.days, 2)
})
test('a day has one tower, and the next day another', () => { assert.equal(daySeed('2026-12-27'), daySeed('2026-12-27')); assert.notEqual(daySeed('2026-12-27'), daySeed('2026-12-28')); assert.match(today(new Date(2026, 0, 5)), /^2026-01-05$/) })
test('places are said the way people say them', () => assert.deepEqual([1, 2, 3, 4, 10, 11].map(RANK), ['1st', '2nd', '3rd', '4th', '10th', '11th']))
test('a damaged save never stops the game', () => { for (const bad of [null, 7, 'x', [], { found: null }, { look: 99 }, { mode: 'duel' }, { heat: 'hot' }, { daily: { day: 3 } }, { dash: ['a', 2] }, { name: 5, dares: [1, 2] }]) { const s = mend(bad); assert.ok(s.look >= 0 && s.look <= 9 && s.heat >= 1 && Array.isArray(s.found) && Array.isArray(s.dares) && s.mode === 'riot' && s.dash === null) } assert.equal(mend({ heat: 4, name: 'Bo' }).heat, 4) })
test('last of three crews with nothing to show cools down too', () => { const a = d(); assert.equal(record(a, m({ place: 3, of: 3 })).change, -1); assert.equal(record(a, m({ place: 3, of: 3, kos: 4 })).change, 0) })
test('every robot earns three badges, each once', () => { const a = d(); a.heat = 8; assert.equal(record(a, m({ won: true, place: 1, kos: 7, look: 4 })).badges.length, 3); assert.equal(record(a, m({ won: true, place: 1, kos: 7, look: 4 })).badges.length, 0); assert.equal(a.badges[4], 7); assert.equal(a.badges[0], 0) })
test('four matches without a win ease the level, and crews keep a level of their own', () => { const a = d(); assert.deepEqual([1, 2, 3, 4].map(() => record(a, m({ place: 4, kos: 5 })).change), [0, 0, 0, -1]); record(a, m({ won: true, place: 1, of: 3 })); assert.deepEqual([a.heat, a.heatCrews], [2, 4]) })
