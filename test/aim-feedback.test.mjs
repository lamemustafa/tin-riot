import test from 'node:test'
import assert from 'node:assert/strict'
import { GUNS } from '../src/sim/config.mjs'
import { shotFeedback } from '../src/render/feedback.mjs'

test('weapons only animate the robot, with gentler movement in Calm', () => {
  for (const gun of Object.keys(GUNS)) for (const level of [0, 1, 2]) {
    const feedback = shotFeedback(gun, level)
    assert.deepEqual(Object.keys(feedback).sort(), ['recoil', 'squash'])
    const quiet = shotFeedback(gun, level, true)
    assert.ok(quiet.recoil < feedback.recoil && quiet.squash < feedback.squash)
    assert.ok(feedback.recoil > 0 && feedback.squash > 0, `${gun} level ${level} local feedback`)
  }
})
