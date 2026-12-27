import { RIVALS, RIVAL_IDS } from '../sim/bots.mjs'
import { RULES } from '../sim/config.mjs'
import { CREWS, LOOKS } from '../render/art.mjs'
export const CREW = 3, SEATS = 'abcdefghij'
// Who turns up. `people` = [{ name, look, color }]. Every rival is a robot of its own; one that a player has taken stays home.
export function lineup(people, { crews = false } = {}) {
  const taken = new Set(), players = [], many = crews ? CREW * 3 : RULES.robots
  people.forEach((p, i) => { let look = p.look; while (taken.has(look)) look = (look + 1) % LOOKS.length; taken.add(look); players.push({ id: SEATS[i], name: p.name || LOOKS[look].name, look, color: p.color || null, bot: null, team: crews ? 0 : i }) })
  const free = RIVAL_IDS.map((id, look) => ({ id, look })).filter((r) => !taken.has(r.look)).slice(0, many - players.length)
  free.forEach((r, i) => players.push({ id: SEATS[players.length], name: RIVALS[r.id].name, look: r.look, color: null, bot: r.id, team: 0 }))
  if (crews) { let next = players.filter((p) => !p.bot).length; players.forEach((p) => { if (p.bot) p.team = Math.floor(next++ / CREW) }) } else players.forEach((p, i) => { p.team = i })
  if (crews) for (const p of players) p.color = CREWS[p.team % 3].color // a crew is one colour, whatever paint you own
  return players
}
