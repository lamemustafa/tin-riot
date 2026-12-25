import { standings, fighter } from '../sim/world.mjs'
const times = (n) => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`
// Remembers what one match was like for me, and turns it into the last screen.
export function createTally(me) {
  const beat = {}, lost = {}
  return {
    beat, lost,
    events(world, list) { for (const e of list) if (e.k === 'beat' && e.by !== e.id) { if (e.by === me) beat[e.id] = (beat[e.id] || 0) + 1; if (e.id === me) lost[e.by] = (lost[e.by] || 0) + 1 } },
    byRival(world) { const turn = (o) => Object.fromEntries(Object.entries(o).map(([id, n]) => [fighter(world, id)?.bot, n]).filter(([k]) => k && k !== 'null')); return { beat: turn(beat), lost: turn(lost) } },
    result(world, history = {}) {
      const order = standings(world), mine = fighter(world, me), place = order.findIndex((t) => t.team === mine.team) + 1, team = order.some((t) => t.fighters.length > 1)
      const top = order[0], next = order[1], my = order[place - 1], draw = place <= 2 && top.points === next.points && top.deaths === next.deaths
      const by = (a, b) => a.points === b.points ? 'on fewer losses' : `by ${a.points - b.points} point${a.points - b.points === 1 ? '' : 's'}`
      const who = (t) => t.fighters.map((f) => f.name).join(' and ')
      const hit = mine.fired > 9 ? Math.min(99, Math.round(100 * mine.landed / mine.fired)) : 0
      const why = draw ? `Level with ${who(place === 1 ? next : top)}.` : place === 1 ? `Ahead of ${who(next)} ${by(top, next)}.` : `${who(top)} won ${by(top, my)}.`
      const rows = []; order.forEach((t, i) => t.fighters.slice().sort((a, b) => b.points - a.points).forEach((f, n) => rows.push({ name: f.name, look: f.look, kills: f.kills, deaths: f.deaths, points: f.points, me: f.id === me, gap: team && i > 0 && n === 0 })))
      // The rival with the most to do with my match, and how we stand over all matches
      let rival = null, most = 0
      for (const f of world.fighters) { const b = beat[f.id] || 0, l = lost[f.id] || 0; if (f.id !== me && b + l > most) { most = b + l; const all = f.bot && history[f.bot]; rival = { look: f.look, text: `${l > b ? `${f.name} beat you ${times(l)}. ${b ? `You answered ${times(b)}` : 'You still owe them one'}.` : `You beat ${f.name} ${times(b)}${l ? `, lost ${times(l)}` : ' and never lost'}.`}${all && all[0] + all[1] > b + l ? ` All matches: you ${all[0]}, ${f.name} ${all[1]}.` : ''}` } } }
      return { place, of: order.length, won: place === 1 && !draw, draw, team, why: `${why} ${mine.best > 1 ? `Best run ${mine.best}. ` : ''}${hit ? `${hit}% of shots landed.` : ''}`, rows, rival }
    },
  }
}
