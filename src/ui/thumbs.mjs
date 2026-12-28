// Two thumbs on glass, turned into a direction to move and a direction to aim. Plain maths, no page, so tools/feel.mjs can put a shaky thumb through it.
import { clamp } from '../sim/math.mjs'
export const TRAVEL = [40, 52, 66]
const DEAD = 6, AIM_DEAD = 8, STRAY = 1.15 // a thumb this far past the edge takes the stick along
const FIRE = 0.66, HOLD = 0.54             // where firing starts and where it stops, so a thumb resting on the ring does not stutter
const CALM = 8, GAIN = 12, WOBBLE = 3, QUICK = 0.7 // how the wobble of a thumb is told from a swing
const LINGER = 0.7                         // seconds the gun keeps pointing where it was after the thumb lifts

export function createThumbs({ move: far = 52, aim: wide = 52 } = {}) {
  const stick = (reach) => ({ on: false, x: 0, y: 0, dx: 0, dy: 0, far: 0, reach, sx: 0, sy: 0, slip: 0 })
  const move = stick(far), aim = stick(wide), sticks = { move, aim }
  let angle = null, linger = 0, firing = false
  return {
    move, aim, get ring() { return aim.reach * FIRE }, get firing() { return firing },
    travel(m, a) { move.reach = m; aim.reach = a },
    down(name, x, y) { Object.assign(sticks[name], { on: true, x, y, dx: 0, dy: 0, far: 0, sx: 0, sy: 0, slip: 0 }) },
    drag(name, x, y) {
      const s = sticks[name]; s.dx = x - s.x; s.dy = y - s.y
      const n = Math.hypot(s.dx, s.dy), most = s.reach * STRAY; s.far = Math.max(s.far, n)
      if (n > most) { const k = (n - most) / n; s.x += s.dx * k; s.y += s.dy * k; s.dx = x - s.x; s.dy = y - s.y }
    },
    up(name) { Object.assign(sticks[name], { on: false, dx: 0, dy: 0, sx: 0, sy: 0, slip: 0 }); if (name === 'aim') { firing = false; if (angle !== null) linger = LINGER } },
    // Point the gun without a thumb on the stick: a quick tap does this.
    point(x, y) { angle = Math.atan2(y, x); linger = LINGER },
    read(dt) {
      const o = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, assist: 0 }
      for (const s of [move, aim]) if (s.on) steady(s, dt)
      const n = Math.hypot(move.sx, move.sy)
      if (move.on && n > DEAD) {
        // Starts from nothing at the edge of the dead zone. Sideways fills up early, so running is flat out even when climbing.
        const k = Math.min(1, (n - DEAD) / (move.reach * 0.9 - DEAD)) / n
        o.mx = clamp(move.sx * k * 1.4, -1, 1); o.my = move.sy * k
      }
      const a = Math.hypot(aim.sx, aim.sy)
      if (aim.on && a > AIM_DEAD) { angle = Math.atan2(aim.sy, aim.sx); linger = 0; firing = a > aim.reach * (firing ? HOLD : FIRE); o.fire = firing }
      else { firing = false; if (angle !== null && (linger -= dt) <= 0 && !aim.on) angle = null }
      if (angle !== null) { o.ax = Math.cos(angle); o.ay = Math.sin(angle); o.assist = 1 }
      return o
    },
  }
}
// The stick follows a shadow of the thumb. A wobble of a few pixels barely moves the shadow; a real push or swing brings it along at once.
function steady(s, dt) {
  const x = s.dx - s.sx, y = s.dy - s.sy
  s.slip += (Math.hypot(x, y) - s.slip) * QUICK
  const k = 1 - Math.exp(-dt * (CALM + GAIN * Math.max(0, s.slip - WOBBLE)))
  s.sx += x * k; s.sy += y * k
}
