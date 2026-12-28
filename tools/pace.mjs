// How busy a match is for one player: what is on their screen, how long the quiet parts last. No screen needed, so it is not a claim about fun.
// node tools/pace.mjs [matches] [heat] [seconds]
import { createWorld, step, foes } from '../src/sim/world.mjs'
import { RIVAL_IDS, createMinds, think } from '../src/sim/bots.mjs'
import { STEP } from '../src/sim/config.mjs'
import { MAPS } from '../src/sim/map.mjs'
import { follow } from '../src/render/view.mjs'
const inside = (c, o) => Math.abs(o.x - c.x) < c.vw / 2 && Math.abs(o.y - c.y) < c.vh / 2
const n = Number(process.argv[2] || 6), heat = Number(process.argv[3] || 3), time = Number(process.argv[4] || 180)
let frames = 0, first = [], quiet = [], beats = 0, downs = 0, dead = 0, on = 0, two = 0, pain = 0, unseen = 0, mobbed = 0, shooters = 0
for (let m = 0; m < n; m++) {
  const w = createWorld({ seed: 300 + m, time, players: RIVAL_IDS.map((b) => ({ id: b, name: b, bot: b })) }), minds = createMinds(w, heat, m + 1), me = w.fighters[m % 6]
  me.bot = null // stands in for a person, so the rules that are fair to people hold
  let last = 0, met = false; const cam = { x: 0, y: 0, vw: 1147, vh: 530, pull: 1, set: false }, busy = new Map()
  while (w.phase !== 'over') {
    step(w, think(w, minds, STEP)); if (w.phase !== 'play') continue
    const now = time - w.left, rivals = w.fighters.filter((o) => foes(o, me) && o.dead <= 0)
    cam.vw = 1147 * cam.pull; cam.vh = 530 * cam.pull; follow(cam, me, me.x, me.y, rivals, MAPS[w.map], STEP)
    for (const e of w.events) if (e.k === 'hit' && (e.id === me.id || e.by === me.id)) {
      if (!met) { met = true; first.push(now) } else quiet.push(now - last); last = now
      const by = e.id === me.id && e.by !== me.id && w.fighters.find((o) => o.id === e.by); if (by) { pain += e.n; if (!inside(cam, by)) unseen += e.n; busy.set(e.by, now) }
    } else if (e.k === 'beat') { if (e.by === me.id) beats++; if (e.id === me.id) downs++ }
    frames++; if (me.dead > 0) { dead++; last = now; continue }
    const c = rivals.filter((o) => inside(cam, o)).length; if (c) on++; if (c > 1) two++
    const at = [...busy.values()].filter((t) => now - t < 1.5).length; if (at) shooters++; if (at > 2) mobbed++
  }
}
const q = (l, p) => +[...l].sort((a, b) => a - b)[Math.floor(l.length * p)]?.toFixed(1), pct = (v, of = frames - dead) => Math.round((100 * v) / of) + '%'
console.log(JSON.stringify({ heat, matches: n, rivalOnScreen: pct(on), twoOrMore: pct(two), hurtByUnseen: pct(unseen, pain), hurtByThreeAtOnce: pct(mobbed, shooters), firstHitAfter: [q(first, .5), q(first, .99)], quietOver5s: +(quiet.filter((s) => s > 5).length / n).toFixed(1), longestQuiet: q(quiet, .9999), wins: +(beats / n).toFixed(1), losses: +(downs / n).toFixed(1), waiting: pct(dead, frames) }))
