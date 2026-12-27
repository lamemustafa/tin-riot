import { createWorld, fighter, step } from '../src/sim/world.mjs'
import { buildHeap } from '../src/sim/heap.mjs'
import { STEP } from '../src/sim/config.mjs'
// A quiet stage: two robots, `a` and `b`, on the floor of an early storey, nothing lying about, no countdown.
export function stage(more = {}, seed = BARE) {
  const w = createWorld({ seed, count: 0.001, players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], ...more })
  step(w); w.items = []; w.crates = []
  const [a, b, c] = 'abc'.split('').map((id) => fighter(w, id)); for (const f of [a, b, c]) { f.safe = 0; f.hurt = 0 }
  c.x = 200; c.y = -26; c.safe = 1e9; park(w, a, 1700); park(w, b, 1900)
  return { w, a, b, c, run: (n, inputs = {}) => { const seen = []; for (let i = 0; i < n; i++) { step(w, typeof inputs === 'function' ? inputs(i) : inputs, STEP); seen.push(...w.events); c.x = 200; c.y = -26; c.vy = 0; w.time = Math.min(w.time, 10); c.hp = 130 } return seen } }
}
// Clears the floor of storey 0 around x, so that nothing is in the way.
export function park(w, f, x) { f.x = x; f.y = -26; f.vx = f.vy = 0; f.ground = true }
// This tower has nothing on its lowest floor between 1500 and 2300. A change to the builder may need another number.
export const BARE = 2154
