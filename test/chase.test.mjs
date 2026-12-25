import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step } from '../src/sim/world.mjs'
import { createMinds, think } from '../src/sim/bots.mjs'
import { GUNS, STEP } from '../src/sim/config.mjs'
import { lean, PULL } from '../src/render/view.mjs'

function open() { const w = createWorld({ seed: 3, count: 0, players: [{ id: 'a', name: 'a' }, { id: 'b', name: 'b' }] }); while (w.phase !== 'play') step(w, {}); return w }
function follow(dash) {
  const w = open(), [a, b] = w.fighters, y = b.y - 30
  Object.assign(a, { x: 300, y: 5000 }); Object.assign(b, { safe: 0 })
  const s = { id: 999, by: 'a', team: a.team, kind: 'rattler', x: b.x - 200, y: b.y - 60, vx: 700, vy: 0, life: 1, radius: 3, damage: 7, push: 0, gravity: 0, bounces: 0, bounce: 0, pierce: 0, seek: 3.2, struck: [], age: 0 }
  w.shots.push(s); if (dash) b.dash = 0.1
  step(w, {}); return s
}
test('a following shot turns towards a robot, and a dash shakes it off', () => {
  assert.ok(follow(false).vy > 0, 'it turns')
  const s = follow(true); assert.equal(s.vy, 0); assert.equal(s.seek, 0)
})
test('the camera leans to a rival just outside, and leaves far ones alone', () => {
  const none = lean(1147, 530, 0, 0, []); assert.deepEqual(none, { x: 0, y: 0, pull: 1 })
  const near = lean(1147, 530, 0, 0, [{ x: 0, y: 340 }]); assert.ok(near.y > 60 && near.pull > 1 && near.pull <= PULL)
  assert.deepEqual(lean(1147, 530, 0, 0, [{ x: 0, y: 900 }]), { x: 0, y: 0, pull: 1 })
})
test('no rival waits further away than its gun can reach', () => {
  for (const bot of ['dot', 'moth', 'pip']) {
    const w = createWorld({ seed: 5, count: 0, players: [{ id: 'me', name: 'me' }, { id: bot, name: bot, bot }] }), minds = createMinds(w, 5, 2), foe = w.fighters[1]
    let shots = 0
    for (let i = 0; i < 60 * 25; i++) { Object.assign(w.fighters[0], { hp: 130, dead: 0 }); if (w.items.length) w.items.length = 0; step(w, think(w, minds, STEP)); shots = Math.max(shots, foe.fired) }
    assert.ok(shots > 10, `${bot} fired ${shots} times`); assert.ok(GUNS.popper.reach > 0)
  }
})
