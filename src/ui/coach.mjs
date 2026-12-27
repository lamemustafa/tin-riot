// Teaches by doing: one short line at a time, gone the moment it was done. Only in the first matches.
import { kit } from '../sim/config.mjs'
import { up } from '../sim/world.mjs'
export function createCoach(level, touch) {
  const did = { run: 0, jump: 0, fire: 0, dash: 0, plate: 0 }
  const T = touch ? { run: '<b>Left thumb</b> runs. Push <b>up</b> to jump, hold to fly', fire: '<b>Right thumb</b> aims. Push further to fire', dash: 'Two quick taps on the left <b>dash</b> right through shots', plate: 'The square button sets a <b>plate</b>: a wall, or a floor in the air' }
    : { run: '<b>A D</b> run. <b>W</b> jumps, hold it to fly', fire: '<b>Mouse</b> aims and fires', dash: '<b>Shift</b> dashes right through shots', plate: '<b>E</b> sets a plate: a wall, or a floor in the air' }
  let last = '', since = 0, wait = 0, offers = 0
  return {
    // Returns the line to show now, or ''.
    read(w, f, o, dt) {
      if (!f || !up(f) || w.phase === 'over') return ''
      if (Math.abs(o.mx) > 0.4) did.run += dt; if (o.up) did.jump += dt; if (o.fire) did.fire += dt; if (f.dash > 0) did.dash += dt; if (o.plate) did.plate += dt
      const offer = w.offers.find((q) => q.to === f.id && q.set)
      let line = ''
      if (offer && offers < 3) line = 'You won a part. Step <b>left</b> or <b>right</b> to bolt it on'
      else if (level < 2 && w.rising > 0 && w.melt - f.y < 330) line = 'The melt is coming. <b>Go up!</b>'
      else if (level < 1) line = did.run < 0.7 || did.jump < 0.35 ? T.run : did.fire < 0.8 ? T.fire : w.time > 16 && did.dash < 0.1 ? T.dash : ''
      else if (level < 2) line = w.time > 5 && did.dash < 0.1 && w.time < 24 ? T.dash : w.time > 24 && did.plate < 0.02 && w.time < 50 ? T.plate : ''
      if (line !== last) { if (last.startsWith('You won')) offers++; if (last && !line) wait = 0.8; last = line; since = 0 }
      since += dt; wait -= dt
      return line && (wait <= 0 || offer) ? line : ''
    },
    get done() { return did }, kit,
  }
}
