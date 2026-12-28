import test from 'node:test'
import assert from 'node:assert/strict'
import { traceBank, step } from '../src/sim/world.mjs'
import { duel, hold } from './help.mjs'

// Compare the center line with live unassisted shots, including normal spread.
for (const gun of ['kettle', 'magpie']) test(gun + ' guide follows a real bank and the exit leg', () => {
  const { w, a, b } = duel()
  b.dead = 10
  Object.assign(a, { gun, ammo: 6, x: 1050, y: 980, ground: false })
  step(w, { a: hold({ fire: true, ax: 1, ay: .55 }) })
  const start = w.events.find(e => e.k === 'fire')
  const path = [], first = w.shots[0]
  traceBank(w.map, gun, a.x, a.y, start.a, (x, y, leg) => path.push({ x, y, leg }))
  const sampled = [{ x: first.x, y: first.y }], banks = []
  for (let i = 0; i < 46; i++) {
    step(w)
    if (!w.shots.length) break
    banks.push(...w.events.filter(e => e.k === 'bounce'))
    sampled.push({ x: w.shots[0].x, y: w.shots[0].y })
  }
  const marks = path.filter(p => p.leg === 'bank')
  assert.equal(marks.length, 1)
  assert.ok(banks.length && Math.hypot(banks[0].x - marks[0].x, banks[0].y - marks[0].y) < 9)
  for (const leg of ['aim', 'exit']) assert.ok(path.filter(p => p.leg === leg).length >= 2)
  for (const p of path.filter(p => p.leg !== 'bank'))
    assert.ok(sampled.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 9))
})
test('no bank guide for a straight shot or a barrel pressed against the wall', () => {
  for (const gun of ['popper', 'longneck', 'bellows', 'rattler', 'kettle', 'magpie'])
    traceBank('glasshouse', gun, 2172, 1100, 0, () => assert.fail(gun))
})
// Aim help may turn the gun to a rival in plain sight. The line is drawn from the turned gun, so it must be the way the shot leaves.
for (const gun of ['kettle', 'magpie']) test(gun + ' leaves along the line when aim help has turned the gun', () => {
  const { w, a, b } = duel({ apart: 320 }), thumb = .12
  Object.assign(a, { gun, ammo: 6 })
  step(w, { a: hold({ ax: Math.cos(thumb), ay: Math.sin(thumb), assist: 1 }) })
  assert.equal(a.mark, b.id)
  assert.ok(Math.abs(a.aim - thumb) > .02, 'the gun was turned')
  step(w, { a: hold({ ax: Math.cos(thumb), ay: Math.sin(thumb), assist: 1, fire: true }) })
  const shot = w.events.find(e => e.k === 'fire')
  assert.ok(Math.abs(shot.a - a.aim) < .02)
})
