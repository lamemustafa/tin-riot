// Plays whole matches without a screen and prints what happened. Used to tune, never to claim fun.
import { createWorld, step, standings } from '../src/sim/world.mjs'
import { RIVAL_IDS, createMinds, think } from '../src/sim/bots.mjs'
import { STEP, tierOf } from '../src/sim/config.mjs'
const n = Number(process.argv[2] || 6), level = process.argv[3] || 'fair', idle = process.argv[4] === 'idle'
const guns = {}, takes = {}, times = [], points = {}, ttk = []
let beats = 0, land = 0, fired = 0, stuck = 0, high = 0, ground = 0, frames = 0, idlePoints = 0, idleDeaths = 0, tiers = [0, 0, 0]
const start = performance.now()
for (let m = 0; m < n; m++) {
  const players = RIVAL_IDS.map((b, i) => ({ id: b, name: b, bot: idle && i === 0 ? null : b }))
  const w = createWorld({ seed: 100 + m, players }), minds = createMinds(w, level, m + 1)
  const first = {}
  while (w.phase !== 'over') {
    step(w, think(w, minds, STEP))
    for (const e of w.events) {
      if (e.k === 'beat') { beats++; guns[e.gun] = (guns[e.gun] || 0) + 1; if (first[e.id]) ttk.push((w.tick - first[e.id]) / 60); first[e.id] = 0 }
      if (e.k === 'hit' && !first[e.id]) first[e.id] = w.tick
      if (e.k === 'take') takes[e.type] = (takes[e.type] || 0) + 1
    }
    if (w.phase === 'play') for (const f of w.fighters) if (f.dead <= 0) { frames++; ground += f.ground; tiers[tierOf(f.scrap)]++; if (f.y < 0 || f.y > 1400 || f.x < 0 || f.x > 2200 || !isFinite(f.x)) high++ }
    for (const mind of minds.values()) if (mind.stuck > 0.45) stuck++
  }
  for (const f of w.fighters) { points[f.id] = (points[f.id] || 0) + f.points; land += f.landed; fired += f.fired; if (idle && f.id === 'rivet') { idlePoints += f.points; idleDeaths += f.deaths } }
  times.push(standings(w).map((t) => t.points).join('/'))
}
ttk.sort((a, b) => a - b)
console.log({ matches: n, level, msPerMatch: Math.round((performance.now() - start) / n), beatsPerMatch: beats / n, accuracy: +(land / fired).toFixed(2), medianFight: ttk[ttk.length >> 1], onGround: +(ground / frames).toFixed(2), tiers: tiers.map((t) => +(t / frames).toFixed(2)), stuck, outside: high, guns, takes, points, times, ...(idle ? { idlePoints, idleDeaths } : {}) })
