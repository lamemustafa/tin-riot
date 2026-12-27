import { createWorld, step, fighter } from '../sim/world.mjs'
import { createMinds, mind, think } from '../sim/bots.mjs'
import { STEP } from '../sim/config.mjs'
// A match that runs on this phone. The phone that hosts a friend uses it too, with the friend's thumbs in `far`.
export function createLocal({ players, seed, heat, me = 'a', crews = false, twist = null }) {
  const world = createWorld({ players, seed, crews, twist }), minds = createMinds(world, heat, seed), far = {}
  return { world, me, solo: true, far, minds,
    // A bot looks after a friend's robot while they are away
    mind(id, on) { const f = fighter(world, id); if (on) { delete far[id]; minds.set(id, mind({ ...f, bot: 'fidget' }, heat, seed)) } else minds.delete(id) },
    tick(input) { const inputs = think(world, minds, STEP); if (input && me) inputs[me] = input; Object.assign(inputs, far); step(world, inputs, STEP); return world.events }, stop() {}, get mine() { return fighter(world, me) } }
}
