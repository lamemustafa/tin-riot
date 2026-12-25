import { RIVALS, RIVAL_IDS } from '../sim/bots.mjs'
// Which body each named rival wears.
export const RIVAL_LOOK = { rivet: 2, dot: 3, gasket: 4, pip: 5, klaxon: 6, moth: 7 }
const LOOK_COUNT = 8

// Who turns up. `people` = [{ name, look }], one or two of them; `rivals` = this phone's record, { id: [beat, lost] }.
// A rival who shares a player's body stays home. The rivals who beat you most are always there.
export function lineup(people, { sides = 'free', rivals = {}, seed = 1 } = {}) {
  const taken = new Set(), players = []
  people.forEach((p, i) => { let look = p.look; while (taken.has(look)) look = (look + 1) % LOOK_COUNT; taken.add(look); players.push({ id: 'ab'[i], name: p.name, look, bot: null, team: sides === 'team' ? 0 : i }) })
  const grudge = (id) => { const [beat, lost] = rivals[id] || [0, 0]; return lost - beat }
  const free = RIVAL_IDS.filter((id) => !taken.has(RIVAL_LOOK[id]))
  const luck = (id) => ((RIVAL_IDS.indexOf(id) + 1) * 7919 * (seed % 997 + 3)) % 101 / 100
  const come = free.sort((a, b) => Math.sign(grudge(b)) - Math.sign(grudge(a)) || luck(b) - luck(a)).slice(0, 6 - players.length)
  come.forEach((id, i) => players.push({ id: 'cdefg'[i], name: RIVALS[id].name, look: RIVAL_LOOK[id], bot: id, team: sides === 'team' ? 1 + (i >> 1) : 2 + i }))
  return players
}
