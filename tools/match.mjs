// Plays whole matches without a screen and prints what happened. Used to tune, never to claim fun.
// node tools/match.mjs [matches] [heat]
import { createWorld, step, up } from '../src/sim/world.mjs'
import { RIVAL_IDS, createMinds, think } from '../src/sim/bots.mjs'
import { RULES, STEP } from '../src/sim/config.mjs'
const n = Number(process.argv[2] || 20), heat = Number(process.argv[3] || 5)
const bump = (o, k, v = 1) => { o[k] = (o[k] || 0) + v }, mid = (l, q = 0.5) => { l = [...l].sort((a, b) => a - b); return +(l[Math.floor(l.length * q)] ?? 0).toFixed(2) }
const kos = {}, wins = {}, taken = {}, fights = [], len = [], first = [], worn = [], byTier = {}, alive = {}, winParts = {}, allParts = {}, melts = [], koTimes = []
let air = 0, frames = 0, seen = 0, stuck = 0, falls = 0, fired = 0, landed = 0, dodges = 0, dips = 0, quiet = [], leaderKos = 0
const t0 = performance.now(); let slowest = 0
for (let m = 0; m < n; m++) {
  const players = Array.from({ length: RULES.robots }, (_, i) => ({ id: 'abcdefghijkl'[i], name: String(i), bot: RIVAL_IDS[(i + m) % RIVAL_IDS.length] }))
  const w = createWorld({ seed: 1000 + m, players }), minds = createMinds(w, heat, m + 1), begun = {}, calm = {}
  while (w.phase !== 'over' && w.tick < 60 * 260) {
    const a = performance.now(); step(w, think(w, minds, STEP)); slowest = Math.max(slowest, performance.now() - a)
    for (const e of w.events) {
      if (e.k === 'beat') { bump(kos, e.gun); if (begun[e.id]) fights.push((w.tick - begun[e.id]) / 60); begun[e.id] = 0; if (e.by === null || e.gun === 'melt') falls++; koTimes.push(w.time); if (!first[m]) first[m] = w.time }
      if (e.k === 'hit' && e.by && e.by !== e.id && !begun[e.id]) begun[e.id] = w.tick
      if (e.k === 'take' && e.kind === 'gun') bump(taken, e.type)
      if (e.k === 'spawn') begun[e.id] = 0
    }
    if (w.phase === 'play') for (const f of w.fighters) if (up(f)) {
      frames++; if (!f.ground) air++
      const near = w.fighters.some((e) => e !== f && up(e) && Math.abs(e.x - f.x) < 580 && Math.abs(e.y - f.y) < 270); if (near) seen++
      if (f.hurt < 0.1 || !near === false) { if (calm[f.id] > 0) quiet.push(calm[f.id] / 60); calm[f.id] = 0 } else calm[f.id] = (calm[f.id] || 0) + 1
    }
    for (const q of minds.values()) if (q.stuck > 0.45) stuck++
    if (w.tick % 60 === 0) bump(alive, Math.floor(w.time / 20) * 20, w.fighters.filter((f) => !f.out).length / 20)
  }
  len.push(w.time); melts.push(w.surge)
  for (const f of w.fighters) { fired += f.fired; landed += f.landed; dodges += f.dodges; dips += f.dips; worn.push(f.parts.length); for (const p of f.parts) bump(allParts, p); if (f.place === 1) { bump(wins, f.bot); leaderKos += f.kos; for (const p of f.parts) bump(winParts, p) } }
}
const ms = performance.now() - t0, round = (o, by = n) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / by).toFixed(2)]))
console.log({ matches: n, heat, msPerMatch: Math.round(ms / n), slowestStep: +slowest.toFixed(1), length: [mid(len, 0.1), mid(len), mid(len, 0.9)], storeysDrowned: [mid(melts, 0.1), mid(melts), mid(melts, 0.9)], firstKo: mid(first.filter(Boolean)), fight: [mid(fights), mid(fights, 0.8)], inAir: +(air / frames).toFixed(2), rivalOnScreen: +(seen / frames).toFixed(2), quietSpellsOver5s: +(quiet.filter((q) => q > 5).length / n / RULES.robots).toFixed(2), accuracy: +(landed / fired).toFixed(2), meltKos: +(falls / n).toFixed(1), dips: +(dips / n).toFixed(1), dodges: +(dodges / n).toFixed(1), winnerKos: +(leaderKos / n).toFixed(1), partsAtEnd: [mid(worn), mid(worn, 0.95)], stuckSeconds: +(stuck / 60 / n).toFixed(1) })
console.log('alive at', JSON.stringify(round(alive))); console.log('KOs by', JSON.stringify(round(kos))); console.log('taken', JSON.stringify(round(taken))); console.log('wins', JSON.stringify(wins))
if (process.argv[4]) { const r = Object.keys(allParts).map((p) => [p, allParts[p], +((winParts[p] || 0) / allParts[p]).toFixed(3)]).sort((a, b) => b[2] - a[2]); console.log('part, worn at end, share worn by winners'); for (const x of r) console.log(x.join('  ')) }
