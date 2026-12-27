// A stand-in for a casual person with two thumbs: slow to react, shaky aim, the same aim help a thumb gets.
// Shows how each heat treats somebody like that. It cannot show fun.
// node tools/player.mjs [matches] [casual|good]
import { createWorld, fighter, step, up } from '../src/sim/world.mjs'
import { createMinds, mind, think } from '../src/sim/bots.mjs'
import { lineup } from '../src/game/lineup.mjs'
import { STEP } from '../src/sim/config.mjs'
const n = Number(process.argv[2] || 20), kind = process.argv[3] || 'casual', crews = process.argv[4] === 'crews'
const HANDS = { casual: { react: 0.55, miss: 0.6, settle: 1, hold: 0.9, pause: 0.55, dodge: 0.04, turn: 6, think: 0.55 }, good: { react: 0.32, miss: 0.3, settle: 0.7, hold: 1.1, pause: 0.35, dodge: 0.35, turn: 10, think: 0.35 } }
for (const heat of (process.argv[5] || '1,2,3,5,7,10').split(',').map(Number)) {
  let place = 0, wins = 0, top3 = 0, kos = 0, falls = 0, first = [], out = [], parts = 0, hits = 0, shots = 0, zero = 0
  for (let m = 0; m < n; m++) {
    const w = createWorld({ seed: 5000 + m, players: lineup([{ name: 'You', look: m % 10 }], { crews }), crews }), minds = createMinds(w, heat, m), me = fighter(w, 'a')
    minds.set('a', mind({ ...me, bot: 'fidget' }, HANDS[kind], m)); let hurt = 0
    while (w.phase !== 'over' && w.tick < 15000 && !me.out) {
      const o = think(w, minds, STEP); if (o.a) o.a.assist = 1
      step(w, o); if (!hurt && me.falls) hurt = w.time
    }
    const p = me.out ? me.place : 1; place += p; wins += p === 1; top3 += p <= 3; kos += me.kos; zero += !me.kos; falls += me.falls; if (hurt) first.push(hurt); out.push(w.time); parts += me.parts.length; hits += me.landed; shots += me.fired
  }
  const mid = (l) => +l.sort((a, b) => a - b)[l.length >> 1]?.toFixed(0)
  console.log(`heat ${heat}: place ${(place / n).toFixed(1)}  wins ${Math.round(wins / n * 100)}%  first three ${Math.round(top3 / n * 100)}%  beaten ${(kos / n).toFixed(1)} (none in ${Math.round(zero / n * 100)}%)  lost bodies ${(falls / n).toFixed(1)}  first loss at ${mid(first)}s  match lasts ${mid(out)}s  parts ${(parts / n).toFixed(1)}  shots that hit ${Math.round(hits / shots * 100)}%`)
}
