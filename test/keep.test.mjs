import test from 'node:test'
import assert from 'node:assert/strict'
import { record, HEAT } from '../src/ui/save.mjs'
import { make, VOICES, PARTS, part, RATE, LOOP } from '../src/audio/voices.mjs'
const fresh = (more) => ({ heat: 3, bestHeat: 3, matches: 0, wins: 0, rivals: {}, ...more })
test('winning heats the bots up, a poor place cools them, a middling one leaves them', () => {
  assert.equal(record(fresh(), { place: 1, of: 6 }).heat, 4); assert.equal(record(fresh(), { place: 3, of: 6 }).heat, 3); assert.equal(record(fresh(), { place: 6, of: 6 }).heat, 2)
  assert.equal(record(fresh({ heat: 1 }), { place: 6, of: 6 }).heat, 1); assert.equal(record(fresh({ heat: HEAT }), { place: 1, of: 6 }).heat, HEAT)
})
test('the record with each rival adds up over matches', () => {
  const d = fresh(); record(d, { place: 1, of: 6, beat: { moth: 3 }, lost: { dot: 1 } }); record(d, { place: 2, of: 6, beat: { moth: 1 }, lost: { moth: 2 } })
  assert.deepEqual(d.rivals, { moth: [4, 2], dot: [0, 1] }); assert.equal(d.matches, 2); assert.equal(d.wins, 1)
})
test('every sound is real: finite, loud enough to hear, not clipped', () => {
  let n = 0
  for (const [name, voice] of Object.entries(VOICES)) { const s = typeof voice === 'function' ? voice() : voice; const d = s.data || s; assert.ok(d.length > RATE * 0.01, name); let top = 0; for (const v of d) { assert.ok(Number.isFinite(v), name); top = Math.max(top, Math.abs(v)) } assert.ok(top > 0.1 && top <= 1, `${name} ${top}`); n++ }
  assert.ok(n >= 40)
})
test('a runaway win raises the heat by two, a close one by one', () => {
  assert.equal(record(fresh(), { place: 1, of: 6, easy: true }).heat, 5); assert.equal(record(fresh({ heat: HEAT }), { place: 1, of: 6, easy: true }).heat, HEAT)
})
