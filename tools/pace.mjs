// How busy a match is for one player: what is on their screen, how long the quiet parts last. No screen needed, so it is not a claim about fun.
// node tools/pace.mjs [matches] [heat] [seconds]
import { createWorld, step, foes } from '../src/sim/world.mjs'
import { RIVAL_IDS, createMinds, think } from '../src/sim/bots.mjs'
import { STEP } from '../src/sim/config.mjs'
const n = Number(process.argv[2] || 6), heat = Number(process.argv[3] || 3), time = Number(process.argv[4] || 180)
const views = { sideways: [1147, 530], upright: [545, 1180] }, seen = { sideways: 0, upright: 0 }
let frames = 0, first = [], quiet = [], beats = 0, downs = 0, dead = 0, crowd = 0, sight = 0
for (let m = 0; m < n; m++) {
  const w = createWorld({ seed: 300 + m, time, players: RIVAL_IDS.map((b) => ({ id: b, name: b, bot: b })) }), minds = createMinds(w, heat, m + 1), me = w.fighters[m % 6]
  let last = 0, met = false
  while (w.phase !== 'over') {
    step(w, think(w, minds, STEP)); if (w.phase !== 'play') continue
    const now = time - w.left
    for (const e of w.events) if ((e.k === 'hit' && (e.id === me.id || e.by === me.id))) { if (!met) { met = true; first.push(now) } else quiet.push(now - last); last = now } else if (e.k === 'beat') { if (e.by === me.id) beats++; if (e.id === me.id) downs++ }
    frames++; if (me.dead > 0) { dead++; last = now; continue }
    for (const v in views) { const c = w.fighters.filter((o) => foes(o, me) && o.dead <= 0 && Math.abs(o.x - me.x) < views[v][0] / 2 && Math.abs(o.y - me.y) < views[v][1] / 2).length; if (c) seen[v]++; if (v === 'sideways' && c > 1) crowd++ }
  }
}
const q = (l, p) => +[...l].sort((a, b) => a - b)[Math.floor(l.length * p)]?.toFixed(1), pct = (v) => Math.round((100 * v) / (frames - dead)) + '%'
console.log({ matches: n, heat, rivalOnScreen: { sideways: pct(seen.sideways), upright: pct(seen.upright) }, twoOrMore: pct(crowd), firstHitAfter: { middle: q(first, .5), worst: q(first, .99) }, quietOver5sPerMatch: +(quiet.filter((s) => s > 5).length / n).toFixed(1), longestQuiet: q(quiet, .9999), winsPerMatch: +(beats / n).toFixed(1), lossesPerMatch: +(downs / n).toFixed(1), waiting: Math.round((100 * dead) / frames) + '%' })
