import test from 'node:test'
import assert from 'node:assert/strict'
import { createThumbs, TRAVEL } from '../src/ui/thumbs.mjs'
import { follow } from '../src/render/view.mjs'
import { MAPS } from '../src/sim/map.mjs'
import { STEP } from '../src/sim/config.mjs'

const settle = (t, n = 30) => { let o; for (let i = 0; i < n; i++) o = t.read(STEP); return o }
const push = (name, x, y) => { const t = createThumbs(); t.down(name, 0, 0); t.drag(name, x, y); return settle(t) }

test('a resting thumb does nothing, and a small push moves slowly', () => {
  assert.equal(push('move', 4, 0).mx, 0)
  const small = push('move', 14, 0).mx, full = push('move', 46, 0).mx
  assert.ok(small > 0.05 && small < 0.5, String(small)); assert.equal(full, 1)
})
test('a small push aims, a bigger push shoots, and easing off a little keeps shooting', () => {
  const t = createThumbs(); t.down('aim', 0, 0); t.drag('aim', 22, 0)
  let o = settle(t); assert.ok(o.ax > 0.99 && !o.fire)
  t.drag('aim', 44, 0); assert.ok(settle(t).fire)
  t.drag('aim', 31, 0); assert.ok(settle(t).fire, 'let go too soon')
  t.drag('aim', 20, 0); assert.ok(!settle(t).fire)
})
test('a push reaches the game within a tenth of a second', () => {
  const t = createThumbs(); t.down('aim', 0, 0); t.drag('aim', 0, -50)
  let n = 0; while (!t.read(STEP).fire && n < 60) n++
  assert.ok(n * STEP < 0.1, String(n * STEP))
})
test('a thumb that slides far takes the stick along', () => {
  const t = createThumbs(); t.down('move', 100, 100); t.drag('move', 300, 100); t.drag('move', 240, 100)
  assert.ok(settle(t).mx < -0.5 || t.move.x > 180, 'the stick stayed behind'); assert.ok(t.move.x > 180)
})
test('steady sticks need more thumb than quick ones', () => {
  const at = (reach) => { const t = createThumbs(); t.travel(reach, reach); t.down('move', 0, 0); t.drag('move', 0, -28); return -settle(t).my }
  assert.ok(at(TRAVEL[0]) > at(TRAVEL[1]) && at(TRAVEL[1]) > at(TRAVEL[2]))
})
test('the gun stays pointed for a moment after the thumb lifts, without shooting', () => {
  const t = createThumbs(); t.down('aim', 0, 0); t.drag('aim', 50, 0); settle(t); t.up('aim')
  const o = t.read(STEP); assert.ok(o.ax > 0.99 && !o.fire); assert.equal(settle(t, 60).ax, 0)
})
test('the picture stays inside the arena and keeps the robot well inside the picture', () => {
  const map = MAPS.glasshouse
  for (const x of [40, 900, map.w - 40]) for (const y of [60, 700, map.h - 60]) {
    const cam = { x: 0, y: 0, vw: 1147, vh: 530, pull: 1, set: false }, f = { x, y, vx: 345, vy: 0, aim: 0, gun: 'longneck', dead: 0 }
    for (let i = 0; i < 90; i++) follow(cam, f, x, y, [{ x: x + 600, y }], map, STEP)
    assert.ok(Math.abs(x - cam.x) <= cam.vw * 0.35 || cam.x <= cam.vw / 2 + 1 || cam.x >= map.w - cam.vw / 2 - 1)
    assert.ok(Math.abs(y - cam.y) < cam.vh / 2, `robot out of the picture at ${x},${y}`)
  }
})
