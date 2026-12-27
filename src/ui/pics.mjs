// Pictures for the page: the same art as in the match, as small images.
import { GUN_ART, LOOKS, PART_ART, canvas, face, paint, put } from '../render/art.mjs'
const kept = new Map(), url = (key, w, h, fn) => { if (!kept.has(key)) kept.set(key, paint(w, h, fn, w / 2, h / 2, Math.min(3, Math.max(2, Math.ceil(globalThis.devicePixelRatio || 2)))).c.toDataURL()); return kept.get(key) }
export const robot = (look, size = 48, color = null, mood = 0) => url(`r${look}${size}${color}${mood}`, size, size, (g) => { g.scale(size / 66, size / 66); g.translate(0, 10); LOOKS[look].draw(g, color || LOOKS[look].base); face(g, look, 0.6, 0, mood) })
export const gun = (id, w = 74, h = 36) => url(`g${id}${w}`, w, h, (g) => { const k = Math.min(w / 72, h / 34); g.scale(k, k); g.translate(-9, -1); GUN_ART[id](g) })
export const part = (id, size = 34) => url(`p${id}${size}`, size, size, (g) => { g.scale(size / 36, size / 36); PART_ART[id](g) })
