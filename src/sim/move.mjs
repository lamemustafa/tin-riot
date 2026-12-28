import { BODY, POWERS } from './config.mjs'
import { approach, clamp } from './math.mjs'
// One body, one step. Pure of everything except `f`, so a guest can replay its own moves.
const hits = (f, b) => f.x + BODY.w > b.x && f.x - BODY.w < b.x + b.w && f.y + BODY.h > b.y && f.y - BODY.h < b.y + b.h

export function move(f, input, map, dt) {
  const mx = clamp(input.mx || 0, -1, 1), my = clamp(input.my || 0, -1, 1)
  const run = BODY.run * (f.feather > 0 ? POWERS.feather.run : 1) * (f.overclock > 0 ? POWERS.overclock.run : 1)
  f.dashWait = Math.max(0, f.dashWait - dt)
  f.stun = Math.max(0, f.stun - dt)
  if (input.dash && !f.dashHeld && f.dashWait === 0) {
    let dx = mx, dy = my
    if (Math.hypot(dx, dy) < 0.25) { dx = f.face; dy = 0 }
    const n = Math.hypot(dx, dy)
    f.dash = BODY.dashTime; f.dashWait = BODY.dashWait
    f.dx = dx / n; f.dy = dy / n
    f.moved |= 1
  }
  f.dashHeld = !!input.dash

  if (f.dash > 0) {
    f.dash -= dt
    f.vx = f.dx * BODY.dashSpeed; f.vy = f.dy * BODY.dashSpeed
    if (f.dash <= 0) { f.dash = 0; f.vx *= BODY.dashExit; f.vy *= BODY.dashExit }
  } else {
    // Hard knocks keep their speed: control fades in as the stun runs out.
    const grip = f.stun > 0 ? 0.25 : 1
    if (Math.abs(mx) > 0.12) {
      const goal = mx * run, over = Math.abs(f.vx) > run && Math.sign(f.vx) === Math.sign(goal)
      f.vx = approach(f.vx, goal, (over ? BODY.airBrake : f.ground ? BODY.groundAccel : BODY.airAccel) * grip * dt)
    } else f.vx = approach(f.vx, 0, (f.ground ? BODY.groundBrake : BODY.airBrake) * grip * dt)

    f.vy += BODY.gravity * dt
    // On the floor a thumb held a little high still means run. It takes a clear push up to leave, and less of one to stay up.
    const up = my < -0.3 - (f.jet ? 0.32 : f.ground ? 0.42 : 0.36) * Math.abs(mx)
    f.jet = false
    if (up) {
      if (f.ground) { f.vy = -BODY.hop; f.ground = false; f.moved |= 2 }
      if (f.fuel > 0 || f.feather > 0) {
        // How far the thumb is up sets how fast to climb: a little holds the height, all the way goes flat out.
        const much = clamp((-my - 0.3) / 0.55, 0, 1), rise = BODY.sink - (BODY.sink + BODY.climb) * much
        if (f.vy > rise) f.vy = Math.max(rise, f.vy - BODY.thrust * dt)
        if (!(f.feather > 0)) f.fuel = Math.max(0, f.fuel - BODY.burn * (0.5 + 0.5 * much) * dt)
        f.jet = true
        f.rest = 0
      }
    }
    if (f.vy > BODY.fall) f.vy = approach(f.vy, BODY.fall, 2600 * dt)
  }
  if (!f.jet || f.dash > 0) {
    f.rest += dt
    if (f.ground ? f.rest > BODY.refuelWait : f.rest > BODY.refuelWaitAir) f.fuel = Math.min(1, f.fuel + (f.ground ? BODY.refuel : BODY.refuelAir) * dt)
  }

  // Sideways first, with a small step up over lips.
  f.x += f.vx * dt
  for (const b of map.solids) if (hits(f, b)) {
    const lip = f.y + BODY.h - b.y
    if (f.ground && lip > 0 && lip <= BODY.step) { f.y -= lip + 0.01; continue }
    f.x = f.vx > 0 || (f.vx === 0 && f.x < b.x + b.w / 2) ? b.x - BODY.w : b.x + b.w + BODY.w
    f.vx = 0
  }
  const foot = f.y + BODY.h, fell = f.vy
  f.y += f.vy * dt
  const was = f.ground
  f.ground = false
  for (const b of map.solids) if (hits(f, b)) {
    if (f.vy >= 0) { f.y = b.y - BODY.h; f.ground = true } else f.y = b.y + b.h + BODY.h
    f.vy = 0
  }
  const drop = my > 0.6
  if (f.vy >= 0 && !drop) for (const l of map.ledges)
    if (f.x + BODY.w > l.x && f.x - BODY.w < l.x + l.w && foot <= l.y + 0.5 && f.y + BODY.h >= l.y) {
      f.y = l.y - BODY.h; f.vy = 0; f.ground = true
    }
  for (const p of map.pads)
    if (f.vy >= 0 && f.x > p.x && f.x < p.x + p.w && f.y + BODY.h >= p.y) {
      f.vy = -p.lift; f.ground = false; f.fuel = Math.max(f.fuel, 0.6); f.dash = 0; f.moved |= 4
      f.y = Math.min(f.y, p.y - BODY.h)
    }
  if (f.ground && !was && fell > 260) { f.moved |= 8; f.fell = fell }
}
