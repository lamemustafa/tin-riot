// Teaches by doing: one short line at a time, gone the moment it was done. Only in the first matches.
import { up } from '../sim/world.mjs'
export function createCoach(level, touch) {
  const did = { run: 0, jump: 0, fire: 0, dash: 0, plate: 0, drop: 0 }
  const T = touch ? { run: '<b>Left thumb</b> runs. Push it <b>up</b> to jump, hold to fly', fire: '<b>Right thumb</b>: tap to shoot the nearest, push and hold to aim', dash: '<b>Round button</b>, or two quick taps on the left: dash right through shots', plate: 'The <b>square button</b> sets a plate: a wall, or a floor in the air', drop: 'Yellow bars are open. Pull <b>down</b> to drop through' }
    : { run: '<b>A D</b> run. <b>W</b> jumps, hold it to fly', fire: '<b>Mouse</b> aims and fires', dash: '<b>Shift</b> dashes. Shots pass right through you', plate: '<b>E</b> sets a plate: a wall, or a floor in the air', drop: 'Yellow bars are open. <b>S</b> drops through them' }
  let last = '', since = 0, wait = 0, offers = 0, taps = 0, was = false
  const spent = {} // seconds each line has been up; none of them nags
  return {
    // Returns the line to show now, or ''.
    read(w, f, o, dt) {
      if (!f || !up(f) || w.phase !== 'play') return w.phase === 'count' && level < 1 ? T.run : ''
      if (Math.abs(o.mx) > 0.4) did.run += dt; if (o.up) did.jump += dt; if (o.fire) did.fire += dt; if (f.dash > 0) did.dash += dt; if (o.plate && !was) taps++; was = !!o.plate; did.plate = taps; if (o.my > 0.62 && f.ground) did.drop += dt
      const offer = w.offers.find((q) => q.to === f.id && q.set)
      let line = ''
      if (offer && offers < 3) line = 'Your prize. Step <b>left</b> or <b>right</b> to bolt one on'
      else if (level < 2 && w.rising > 0 && w.rising < 5 && w.melt - f.y < 260) line = 'The melt is coming. <b>Go up!</b>'
      else {
        const worn = (l) => (spent[l] || 0) > (l === T.run || l === T.fire ? 14 : 6), next = [], add = (l, when) => { if (when && !worn(l)) next.push(l) }
        if (level < 1) { add(T.fire, did.fire < 0.8 && w.time > 4); add(T.run, did.run < 0.7 || did.jump < 0.3); add(T.dash, w.time > 16 && did.dash < 0.1) }
        else if (level < 2) { add(T.dash, w.time > 5 && did.dash < 0.1 && w.time < 20); add(T.plate, w.time > 20 && did.plate < 1 && w.time < 42); add(T.drop, w.time > 42 && did.drop < 0.1 && w.time < 60 && (f.on || last === T.drop)) }
        line = next[0] || ''
      }
      if (line) spent[line] = (spent[line] || 0) + dt
      if (line !== last) { if (last.startsWith('Your prize')) offers++; if (last && !line) wait = 0.8; last = line; since = 0 }
      since += dt; wait -= dt
      return line && (wait <= 0 || offer) ? line : ''
    },
    get done() { return did },
  }
}
