// One robot: feet, body, face, gun and everything it has won, bolted on where you can see it.
import { GUN_ART, LOOKS, PART_ART, THING_ART, face, flat, paint, put, saw } from './art.mjs'
import { SAW } from '../sim/config.mjs'

export function createRobots() {
  const bodies = new Map(), dressed = (look, color) => { const c = color || LOOKS[look].base, key = look + c; let s = bodies.get(key); if (!s) { s = paint(80, 74, (g) => LOOKS[look].draw(g, c), 40, 44); s.white = flat(s, '#ffffff'); s.ring = ring(s); bodies.set(key, s) } return s }
  const faces = LOOKS.map((_, i) => [0, 1, 2, 3, 4, 5].map((mood) => [-1, 0, 1].map((ly) => paint(44, 26, (g) => { const [x, y] = LOOKS[i].face; g.translate(-x, -y); face(g, i, 0.8, ly * 0.8, mood) }))))
  const boots = LOOKS.map((l) => paint(24, 20, (g) => { THING_ART.boot(g); g.fillStyle = l.base; g.fillRect(-3, -3.4, 7, 3) }))
  const spring = paint(24, 24, THING_ART.spring), hand = paint(16, 16, THING_ART.hand)
  const guns = Object.fromEntries(Object.entries(GUN_ART).map(([k, f]) => [k, paint(100, 50, f, 34, 25)]))
  const parts = Object.fromEntries(Object.entries(PART_ART).map(([k, f]) => [k, paint(36, 36, f)]))
  const at = (g, s, x, y, k = 1, turn = 0, flip = 1) => { g.save(); g.translate(x, y); if (turn) g.rotate(turn); g.scale(k * flip, k); put(g, s); g.restore() }

  // A cream line round your own body, so you never lose yourself in a crowd.
  function ring(s) { const f = flat(s, '#fff4d6'); return paint(92, 86, (g) => { for (let i = 0; i < 12; i++) { const q = i * Math.PI / 6; put(g, f, Math.cos(q) * 4.2, Math.sin(q) * 4.2) } }, 46, 50) }
  const pinkSaw = paint(36, 36, (g) => saw(g, 13, '#ff8fab'))
  // `a` holds what the eye remembers of this robot between frames: stride, squash, kick, blink.
  function draw(g, f, a, t, o = {}) {
    const n = {}; for (const p of f.parts) n[p] = (n[p] || 0) + 1
    const flip = f.face, air = !f.ground, run = Math.min(1, Math.abs(f.vx) / 380), swing = Math.sin(a.stride), dash = f.dash > 0
    const lean = dash ? 0.32 * Math.sign(f.vx || 1) : Math.max(-0.22, Math.min(0.22, f.vx / 1700)), bob = air ? 0 : Math.abs(Math.cos(a.stride)) * 3 * run + Math.sin(t * 3 + a.odd) * 0.7
    g.save(); g.translate(f.x, f.y)
    if (o.fade !== undefined) g.globalAlpha = o.fade
    // feet
    for (const s of [-1, 1]) {
      const p = swing * s, fx = air ? s * 7 - f.vx * 0.012 : s * 7 * (1 - run * 0.4) + p * 11 * run, fy = air ? 19 + (f.vy < 0 ? 3 : -1) + s * 1.500 : 21.500 - Math.max(0, Math.cos(a.stride) * s) * 8 * run
      if (n.springs) at(g, spring, fx, fy + 1, 1.15 + 0.1 * n.springs); at(g, boots[f.look], fx, fy + (n.springs ? -7 : 0), 1, air ? f.vx * 0.0006 : 0, flip)
      if (n.wax) { g.fillStyle = '#ffd24a'; g.fillRect(fx - 5, fy - 4, 11, 4) }
    }
    g.translate(0, -bob); g.rotate(lean); g.scale(1 + a.squash, 1 - a.squash)
    // carried behind
    const back = -flip
    if (n.tank) { at(g, parts.tank, back * 21, 0, 0.95, 0, flip); if (n.tank > 1) at(g, parts.tank, back * 29, 3, 0.8, 0, flip) }
    if (n.mason) at(g, parts.mason, back * 25, -13, 0.95 + 0.1 * n.mason)
    if (n.popcorn) at(g, parts.popcorn, back * 19, -29, 1.1, back * 0.25)
    if (n.siphon) at(g, parts.siphon, back * 25, 8, 0.95, 0, flip)
    if (n.coil) at(g, parts.coil, 0, 13, 1.25)
    if (n.vent) at(g, parts.vent, back * 15, 19, 1)
    // body and face
    const skin = dressed(f.look, f.color); if (o.mine) put(g, skin.ring); put(g, skin)
    if (n.boiler) at(g, parts.boiler, back * 10, 6, 0.6 + 0.1 * n.boiler)
    const c = Math.cos(f.aim), s = Math.sin(f.aim), mood = f.dead > 0 ? 2 : a.wince > 0 ? 2 : a.happy > 0 ? 4 : a.scared ? 5 : a.blink > 0 ? 1 : a.cross > 0 || f.wind > 0 ? 3 : 0, [fx, fy] = LOOKS[f.look].face
    at(g, faces[f.look][mood][s < -0.45 ? 0 : s > 0.45 ? 2 : 1], fx * flip + c * 1.6, fy + s * 1.200, 1, 0, flip)
    if (n.fuse) at(g, parts.fuse, flip * 6, -28, 0.72)
    if (n.wire) at(g, parts.wire, back * 4, -31, 0.75 + 0.1 * n.wire)
    if (a.flash > 0) { g.globalAlpha = Math.min(0.85, a.flash * 9) * (o.fade ?? 1); put(g, skin.white); g.globalAlpha = o.fade ?? 1 }
    // gun arm, turned to the aim, kicked back by the last shot
    g.rotate(-lean); g.translate(flip * 5, 3); g.rotate(f.aim); if (flip < 0) g.scale(1, -1)
    const big = 1 + 0.16 * (n.bore || 0), kick = a.kick
    g.translate(12 - kick, 0); g.rotate(-Math.min(0.5, kick * 0.03))
    if (n.tail) at(g, parts.tail, -40, 3, 0.95)
    if (n.twin) for (let i = 0; i < n.twin; i++) at(g, guns[f.gun], 2, -7 - i * 6, 0.82 * big)
    at(g, guns[f.gun], 0, 0, big)
    if (n.rubber) { g.fillStyle = '#ff6fa8'; g.strokeStyle = '#1c1430'; g.lineWidth = 2; for (const x of [6, 13]) { g.beginPath(); g.roundRect(x, -7, 4, 13, 1.500); g.fill(); g.stroke() } }
    if (n.crank) at(g, parts.crank, 0, -9, 0.55 + 0.08 * n.crank, a.crank)
    if (n.kicker) at(g, parts.kicker, 31, 7, 0.8 + 0.1 * n.kicker)
    if (f.spin > 0.1) { g.globalAlpha = f.spin * 0.5; g.fillStyle = '#fff'; g.fillRect(9, -6 + (t * 90 % 11), 20, 2); g.globalAlpha = 1 }
    at(g, hand, 1, 6)
    g.restore()
    if (n.ram) at(g, parts.ram, f.x + flip * 29, f.y - bob + 2, 1.3 + 0.1 * n.ram, lean, flip)
    // circling and hovering things
    if (n.saws) for (let i = 0; i < n.saws; i++) { const wide = n.saws > 2 ? SAW.wide : 1, b = t * SAW.turn + i * Math.PI * 2 / n.saws; at(g, o.foe ? pinkSaw : parts.saws, f.x + Math.cos(b) * SAW.reach * wide, f.y + Math.sin(b) * SAW.reach * wide * 0.8, wide, t * 16) }
    if (n.bird) for (let i = 0; i < n.bird; i++) at(g, parts.bird, f.x - flip * (26 + i * 16), f.y - 44 - i * 14 + Math.sin(t * 9 + i) * 3, 0.95 - i * 0.08, 0, flip)
  }
  return { draw, dressed, guns, parts, faces }
}
