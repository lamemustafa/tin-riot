import { GUNS } from '../sim/config.mjs'

// Only the pose changes. Physical recoil stays in the match simulation.
export function shotFeedback(gun, level = 0, calm = false) {
  const force = GUNS[gun].shake * (1 + level * 0.25)
  const scale = calm ? 0.45 : 1
  return { recoil: Math.min(1.6, 0.45 + force * 0.15) * scale, squash: force * 3 * scale }
}
