import { BODY, kit } from './config.mjs'
import { approach, clamp } from './math.mjs'
// One body, one step. It touches only `f`, so a guest's phone can replay its own moves.
const over = (f, b) => f.x + BODY.w > b.x && f.x - BODY.w < b.x + b.w && f.y + BODY.h > b.y && f.y - BODY.h < b.y + b.h

// `near(x, y, r)` gives the solids around a point; plates are among them.
export function move(f, input, map, near, dt) {
  const k = kit(f), mx = clamp(input.mx || 0, -1, 1), my = clamp(input.my || 0, -1, 1), up = !!input.up, down = my > 0.62
  if (f.dashes < k.dashes && (f.dashWait -= dt) <= 0) { f.dashes++; f.dashWait = f.dashes < k.dashes ? BODY.dashWait * k.dashRest : 0 }
  f.stun = Math.max(0, f.stun - dt)
  // Holding up after a landing hops again after a breath, so a thumb never has to let go and push anew.
  f.stood = f.ground ? f.stood + dt : 0
  f.early = up && (!f.upHeld || f.stood > 0.2) ? BODY.early : Math.max(0, f.early - dt)
  f.coyote = f.ground ? BODY.coyote : Math.max(0, f.coyote - dt)

  if (input.dash && !f.dashHeld && f.dashes > 0 && f.dash <= 0) {
    let dx = mx, dy = my
    if (Math.hypot(dx, dy) < 0.25) { dx = f.face; dy = 0 }
    if (f.ground && dy > 0) dy = 0
    const n = Math.hypot(dx, dy) || 1
    f.dash = BODY.dashTime; if (f.dashes === k.dashes) f.dashWait = BODY.dashWait * k.dashRest
    f.dashes--; f.dx = dx / n || f.face; f.dy = dy / n; f.did |= 1; f.rammed = 0
  }
  f.dashHeld = !!input.dash
  f.jet = false
  if (f.dash > 0) {
    f.dash -= dt
    f.vx = f.dx * BODY.dashSpeed; f.vy = f.dy * BODY.dashSpeed
    if (f.dash <= 0) { f.dash = 0; f.vx *= BODY.dashExit; f.vy *= BODY.dashExit }
  } else {
    // A hard knock keeps its speed. Control comes back as the stun runs out.
    const grip = f.stun > 0 ? 0.22 : 1
    if (Math.abs(mx) > 0.1) {
      const goal = mx * BODY.run, fast = Math.abs(f.vx) > BODY.run && Math.sign(f.vx) === Math.sign(goal)
      f.vx = approach(f.vx, goal, (fast ? BODY.airBrake : f.ground ? BODY.groundAccel : BODY.airAccel) * grip * dt)
    } else f.vx = approach(f.vx, 0, (f.ground ? BODY.groundBrake : BODY.airBrake) * grip * dt)

    if (f.early > 0 && f.coyote > 0) { f.vy = -k.jump; f.ground = false; f.early = f.coyote = 0; f.rising = true; f.did |= 2 }
    if (f.rising && (f.vy >= 0 || !up)) { if (!up && f.vy < 0) f.vy *= BODY.cut; f.rising = false }
    // Flight takes over near the top of the jump, so one held thumb is one long smooth climb.
    if (up && f.fuel > 0 && !f.ground && f.vy > -BODY.climb) {
      f.vy = Math.max(-BODY.climb, f.vy - BODY.thrust * dt); f.fuel = Math.max(0, f.fuel - dt / k.tank); f.jet = true
    } else f.vy += (down ? BODY.gravity + BODY.drop : BODY.gravity) * dt
    const top = down ? BODY.dive : BODY.fall
    if (f.vy > top) f.vy = approach(f.vy, top, 3000 * dt)
  }
  if (f.ground) f.fuel = Math.min(1, f.fuel + BODY.refuel * dt); else if (k.airfuel && !f.jet) f.fuel = Math.min(1, f.fuel + k.airfuel * dt)
  f.upHeld = up

  const solids = near(f.x, f.y, 120)
  f.x += f.vx * dt
  for (const b of solids) if (over(f, b)) {
    const lip = f.y + BODY.h - b.y
    if (lip > 0 && lip <= BODY.step && f.vy >= -60 && f.dash <= 0 && !solids.some((q) => q !== b && over({ x: f.x, y: f.y - lip - 0.01 }, q))) { f.y -= lip + 0.01; continue }
    const l = f.x + BODY.w - b.x, r = b.x + b.w - f.x + BODY.w, far = Math.abs(f.vx * dt) + 1
    f.x = (f.vx > 0 && l <= far) || (!(f.vx < 0 && r <= far) && l < r) ? b.x - BODY.w : b.x + b.w + BODY.w
    f.vx = 0
  }
  const foot = f.y + BODY.h, fell = f.vy, was = f.ground
  f.y += f.vy * dt
  f.ground = false; f.on = null
  for (const b of solids) if (over(f, b)) {
    const deep = f.y + BODY.h - b.y
    if (fell >= 0 ? deep <= fell * dt + 20 || deep < b.y + b.h - f.y + BODY.h && !solids.some((q) => q !== b && over({ x: f.x, y: b.y - BODY.h }, q)) : false) { f.y = b.y - BODY.h; f.ground = true }
    else if (b.y + b.h - f.y + BODY.h > Math.abs(fell * dt) + 2) continue // already deep inside: x sorts it out
    else {
      // A head that only clips a corner slides round it instead of stopping dead.
      const left = f.x + BODY.w - b.x, right = b.x + b.w - (f.x - BODY.w)
      if (left < 13) { f.x -= left + 0.01; continue }
      if (right < 13) { f.x += right + 0.01; continue }
      f.y = b.y + b.h + BODY.h
    }
    f.vy = 0
  }
  if (f.vy >= 0 && !down) for (const l of map.ledges)
    if (f.x + BODY.w > l.x && f.x - BODY.w < l.x + l.w && foot <= l.y + 0.6 && f.y + BODY.h >= l.y) { f.y = l.y - BODY.h; f.vy = 0; f.ground = true; f.on = l }
  for (const p of map.pads)
    if (f.vy >= 0 && f.x > p.x - 6 && f.x < p.x + p.w + 6 && f.y + BODY.h >= p.y - 2 && f.y + BODY.h < p.y + 30) {
      f.vy = -p.lift; f.ground = false; f.fuel = 1; f.dash = 0; f.rising = false; f.did |= 4; f.y = Math.min(f.y, p.y - BODY.h)
    }
  if (f.x < map.left + BODY.w) { f.x = map.left + BODY.w; f.vx = Math.max(0, f.vx) }
  if (f.x > map.right - BODY.w) { f.x = map.right - BODY.w; f.vx = Math.min(0, f.vx) }
  if (f.y < map.top) { f.y = map.top; f.vy = Math.max(0, f.vy) }
  if (f.ground && !was && fell > 300) { f.did |= 8; f.fell = fell }
}
