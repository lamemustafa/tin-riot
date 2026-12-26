// Where the picture looks. The camera leans towards the nearest rival, and pulls back a little when that brings them in.
import { clamp, lerp } from '../sim/math.mjs'
export const PULL = 1.18
export function lean(vw, vh, x, y, rivals) {
  let best = 1.6, dx = 0, dy = 0
  for (const o of rivals) { const n = Math.max(Math.abs(o.x - x) / (vw / 2), Math.abs(o.y - y) / (vh / 2)); if (n < best) { best = n; dx = o.x - x; dy = o.y - y } }
  const lx = clamp(dx * 0.2, -0.1 * vw, 0.1 * vw), ly = clamp(dy * 0.3, -0.17 * vh, 0.17 * vh)
  const need = Math.max((Math.abs(dx - lx) + 50) / (vw / 2), (Math.abs(dy - ly) + 50) / (vh / 2))
  return { x: lx, y: ly, pull: need > 1 && need < PULL + 0.12 ? Math.min(need, PULL) : 1 }
}

const STILL = { x: 0, y: 0, pull: 1 }
// Moves the camera one step. `cam` has x, y, vw, vh (what it shows), pull and set; x, y is where the followed robot is drawn. The game and tools/pace.mjs both use this.
export function follow(cam, f, x, y, rivals, map, dt) {
  const wide = cam.vw > cam.vh, reach = f.gun === 'longneck' ? 0.24 : 0.13
  const g = f.dead > 0 ? STILL : lean(cam.vw / cam.pull, cam.vh / cam.pull, x, y, rivals)
  if (wide) cam.pull = lerp(cam.pull, g.pull, 1 - Math.exp(-dt * 2.6)); else cam.pull = 1
  let tx = x + g.x + Math.cos(f.aim) * cam.vw * reach + f.vx * 0.1, ty = y + g.y + Math.sin(f.aim) * Math.min(cam.vh, cam.vw) * reach + f.vy * 0.07 + (wide ? 0 : cam.vh * 0.06)
  if (f.dead > 0) { tx = f.x; ty = f.y }
  tx = clamp(tx, cam.vw / 2, map.w - cam.vw / 2); ty = clamp(ty, cam.vh / 2 - (wide ? 0 : 60), map.h - cam.vh / 2 + (wide ? 0 : cam.vh * 0.27)) // held upright, the floor stays above the thumbs
  if (cam.vw > map.w) tx = map.w / 2
  if (cam.vh > map.h + (wide ? 190 : 400)) ty = map.h / 2
  if (!cam.set) { cam.x = tx; cam.y = ty; cam.set = true }
  const k = 1 - Math.exp(-dt * 6.5); cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, k)
  // never let the followed robot leave the middle of the picture
  cam.x = clamp(cam.x, x - cam.vw * 0.34, x + cam.vw * 0.34); cam.y = clamp(cam.y, y - cam.vh * 0.27, y + cam.vh * 0.27)
}
