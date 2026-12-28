// Small questions every part of a match asks: who is this, are they a rival, who is ahead.
import { tierOf } from './config.mjs'

export const say = (world, k, data) => world.events.push({ k, ...data })
export const fighter = (world, id) => world.fighters.find((f) => f.id === id)
export const foes = (a, b) => a.team !== b.team
export const power = (f) => tierOf(f.scrap)

export function standings(world) {
  const teams = new Map()
  for (const f of world.fighters) {
    if (!teams.has(f.team)) teams.set(f.team, { team: f.team, points: 0, kills: 0, deaths: 0, fighters: [] })
    const t = teams.get(f.team)
    t.points += f.points; t.kills += f.kills; t.deaths += f.deaths; t.fighters.push(f)
  }
  return [...teams.values()].sort((a, b) => b.points - a.points || a.deaths - b.deaths)
}
export function winner(world) {
  const [a, b] = standings(world)
  return b && a.points === b.points && a.deaths === b.deaths ? null : a.team
}
