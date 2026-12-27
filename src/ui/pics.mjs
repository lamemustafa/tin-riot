// Pictures for the page: the same art as in the match, as small images.
import { createRobots } from '../render/robot.mjs'
import { GUN_ART, LOOKS, PART_ART, canvas, face, paint, put } from '../render/art.mjs'
const kept = new Map(), url = (key, w, h, fn) => { if (!kept.has(key)) kept.set(key, paint(w, h, fn, w / 2, h / 2, Math.min(3, Math.max(2, Math.ceil(globalThis.devicePixelRatio || 2)))).c.toDataURL()); return kept.get(key) }
export const robot = (look, size = 48, color = null, mood = 0) => url(`r${look}${size}${color}${mood}`, size, size, (g) => { g.scale(size / 66, size / 66); g.translate(0, 10); LOOKS[look].draw(g, color || LOOKS[look].base); face(g, look, 0.6, 0, mood) })
export const gun = (id, w = 74, h = 36) => url(`g${id}${w}`, w, h, (g) => { const k = Math.min(w / 72, h / 34); g.scale(k, k); g.translate(-9, -1); GUN_ART[id](g) })
export const part = (id, size = 34) => url(`p${id}${size}`, size, size, (g) => { g.scale(size / 36, size / 36); PART_ART[id](g) })
// A robot as it stood at the end of a match, with everything it wore.
let robots = null
export const full = (look, color, parts, gunId, mood, size = 150) => url(`f${look}${color}${parts}${gunId}${mood}${size}`, size, size, (g) => {
  robots ||= createRobots(); const k = size / (parts.includes('saws') ? 176 : 124); g.scale(k, k)
  robots.draw(g, { x: -4, y: 10, vx: 0, vy: 0, face: 1, aim: -0.22, ground: true, dash: 0, dead: 0, wind: 0, spin: 0, look, color, parts, gun: gunId }, { stride: 0, squash: 0, kick: 0, flash: 0, wince: mood === 2 ? 1 : 0, happy: mood === 4 ? 1 : 0, blink: 0, cross: 0, crank: 0, odd: 0 }, 0.4)
})
