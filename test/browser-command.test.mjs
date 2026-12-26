import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

test('a misspelled phone size cannot pass without playing a match', () => {
  const script = fileURLToPath(new URL('../tools/play.mjs', import.meta.url))
  const r = spawnSync(process.execPath, [script, 'webkit', 'tall'], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /held, wide, small or upright/)
})
