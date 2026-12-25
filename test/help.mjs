import { createWorld, step, fighter } from '../src/sim/world.mjs'
import { createMinds, think } from '../src/sim/bots.mjs'
import { STEP } from '../src/sim/config.mjs'
export const still = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: false, bomb: false, take: false, assist: 0 }
export const hold = (more) => ({ ...still, ...more })
// Two robots in an open spot, play already started, nothing else going on.
export function duel({ apart = 200, seed = 3, ...more } = {}) {
  const w = createWorld({ seed, count: 0, players: [{ id: 'a', name: 'A', team: 0, look: 0 }, { id: 'b', name: 'B', team: 1, look: 1 }], ...more })
  step(w, {}, STEP); w.items.length = 0
  const a = fighter(w, 'a'), b = fighter(w, 'b')
  for (const f of [a, b]) { f.safe = 0; f.dead = 0; f.vx = f.vy = 0; f.y = 1270 }
  a.x = 900; b.x = 900 + apart; a.aim = 0; a.face = 1
  return { w, a, b }
}
export function run(w, seconds, inputs = {}, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(w, typeof inputs === 'function' ? inputs(i) : inputs, STEP); if (each(w.events, i) === false) return i * STEP }
  return seconds
}
export function match({ players, heat = 4, seed = 1, time, each = () => {}, over = {} }) {
  const w = createWorld({ players, seed, time }), minds = createMinds(w, heat, seed); let n = 0
  while (w.phase !== 'over' && n++ < 60 * 260) { step(w, { ...think(w, minds, STEP), ...over }, STEP); each(w) }
  return w
}
