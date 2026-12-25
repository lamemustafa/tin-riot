// Where the picture looks. The camera leans towards the nearest rival, and pulls back a little when that brings them in.
import { clamp } from '../sim/math.mjs'
export const PULL = 1.18
export function lean(vw, vh, x, y, rivals) {
  let best = 1.6, dx = 0, dy = 0
  for (const o of rivals) { const n = Math.max(Math.abs(o.x - x) / (vw / 2), Math.abs(o.y - y) / (vh / 2)); if (n < best) { best = n; dx = o.x - x; dy = o.y - y } }
  const lx = clamp(dx * 0.2, -0.1 * vw, 0.1 * vw), ly = clamp(dy * 0.3, -0.17 * vh, 0.17 * vh)
  const need = Math.max((Math.abs(dx - lx) + 50) / (vw / 2), (Math.abs(dy - ly) + 50) / (vh / 2))
  return { x: lx, y: ly, pull: need > 1 && need < PULL + 0.12 ? Math.min(need, PULL) : 1 }
}
