// Every picture in the game is painted here, once, when the page loads.
// `makeCanvas` can be swapped, so the same art can be drawn without a browser.
export const INK = '#1c1430'
let make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
export const setCanvas = (fn) => { make = fn }
export const canvas = (w, h) => make(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)))
export const RES = 2
// A picture `w` by `h` world units with its middle at (ox, oy).
export function paint(w, h, draw, ox = w / 2, oy = h / 2, res = RES) {
  const c = canvas(w * res, h * res), g = c.getContext('2d')
  g.scale(res, res); g.translate(ox, oy); g.lineJoin = 'round'; g.lineCap = 'round'
  draw(g)
  return { c, w, h, ox, oy }
}
export const put = (g, s, x = 0, y = 0) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h)
// The same shape in one flat colour, for flashes.
export function flat(s, color) {
  const c = canvas(s.c.width, s.c.height), g = c.getContext('2d')
  g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height)
  return { ...s, c }
}
export function shade(hex, k) { // k < 0 darker, k > 0 lighter
  const n = parseInt(hex.slice(1), 16), to = k < 0 ? 0 : 255, a = Math.abs(k), f = (v) => Math.round(v + (to - v) * a)
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`
}
const shape = (g, fill, line = 3) => { if (fill) { g.fillStyle = fill; g.fill() } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke() } }
export const box = (g, x, y, w, h, r, fill, line = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); shape(g, fill, line) }
export const disc = (g, x, y, r, fill, line = 3) => { g.beginPath(); g.arc(x, y, r, 0, 7); shape(g, fill, line) }
export const poly = (g, pts, fill, line = 3, open = false) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (!open) g.closePath(); shape(g, fill, line) }
export const stroke = (g, d, color, w) => { g.beginPath(); d(g); g.strokeStyle = color; g.lineWidth = w; g.stroke() }
const line = (g, x0, y0, x1, y1, color, w) => stroke(g, (p) => { p.moveTo(x0, y0); p.lineTo(x1, y1) }, color, w)
// Ink underneath, colour on top: a pipe.
const pipe = (g, d, color, w) => { stroke(g, d, INK, w + 5); stroke(g, d, color, w) }

// ---- ten bodies, each a thing from a kitchen or a shed ----
// Drawn in a box from (-24,-30) to (24,16). Feet come separately.
const gloss = (g, x, y, w, h, r = 3) => { g.globalAlpha = 0.4; box(g, x, y, w, h, r, '#fff', 0); g.globalAlpha = 1 }
const under = (g, x, y, w, h, r = 4) => { g.globalAlpha = 0.2; box(g, x, y, w, h, r, INK, 0); g.globalAlpha = 1 }
export const LOOKS = [
  { id: 'bruno', name: 'Bruno', what: 'bucket', base: '#f2493d', trim: '#ffd9c2', draw(g, c) {
    stroke(g, (p) => p.ellipse(0, -18, 17, 13, 0, Math.PI, 0), INK, 6); stroke(g, (p) => p.ellipse(0, -18, 17, 13, 0, Math.PI, 0), '#c9cfe0', 2.4)
    poly(g, [[-22, -17], [22, -17], [16, 15], [-16, 15]], c); poly(g, [[8, -15], [20, -15], [15, 13], [6, 13]], shade(c, -0.22), 0); gloss(g, -17, -12, 5, 20)
    box(g, -25, -22, 50, 8, 4, shade(c, 0.28)); line(g, -17, 9, 17, 9, shade(c, -0.35), 2.4)
  }, face: [0, -3, 25] },
  { id: 'wink', name: 'Wink', what: 'lantern', base: '#ffb01f', trim: '#fff3b8', draw(g, c) {
    disc(g, 0, -29, 5, null, 5); disc(g, 0, -29, 5, null, 0); stroke(g, (p) => p.arc(0, -28, 5, 0, 7), '#c9cfe0', 2)
    poly(g, [[-9, -26], [9, -26], [16, -16], [-16, -16]], c); box(g, -17, -17, 34, 26, 7, '#fff0a8'); gloss(g, -13, -13, 5, 17)
    line(g, -17, -17, -17, 9, c, 4); line(g, 17, -17, 17, 9, c, 4); box(g, -20, 7, 40, 9, 4, c); under(g, 2, 9, 16, 5)
  }, face: [0, -4, 24] },
  { id: 'fidget', name: 'Fidget', what: 'alarm clock', base: '#25c4dd', trim: '#eafcff', draw(g, c) {
    for (const s of [-1, 1]) { g.save(); g.translate(s * 13, -21); g.rotate(s * 0.6); g.beginPath(); g.arc(0, 0, 9, Math.PI, 0); g.closePath(); shape(g, '#ffd24a'); g.restore() }
    line(g, 0, -20, 0, -28, INK, 5); disc(g, 0, -28, 3.6, '#ffd24a', 2.4)
    disc(g, 0, -4, 20, c); disc(g, 0, -4, 15, '#f4feff', 0); g.globalAlpha = 0.9; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(g, Math.cos(a) * 14, -4 + Math.sin(a) * 14, Math.cos(a) * 15.5, -4 + Math.sin(a) * 15.5, shade(c, -0.4), 1.8) } g.globalAlpha = 1
  }, face: [0, -5, 22] },
  { id: 'oona', name: 'Oona', what: 'teapot', base: '#a566f0', trim: '#f3e2ff', draw(g, c) {
    pipe(g, (p) => { p.moveTo(-17, -10); p.bezierCurveTo(-31, -14, -31, 6, -17, 5) }, c, 4)
    poly(g, [[14, -2], [27, -17], [31, -13], [18, 8]], c); disc(g, 0, -26, 4, '#ffd24a', 2.6)
    g.beginPath(); g.ellipse(0, -2, 21, 17, 0, 0, 7); shape(g, c); g.beginPath(); g.ellipse(0, -17, 14, 6, 0, Math.PI, 0); g.closePath(); shape(g, shade(c, 0.25))
    g.globalAlpha = 0.2; g.beginPath(); g.ellipse(4, 7, 16, 7, 0, 0, 7); g.fillStyle = INK; g.fill(); g.globalAlpha = 1; gloss(g, -15, -9, 5, 12)
  }, face: [1, -4, 25] },
  { id: 'klaus', name: 'Klaus', what: 'radio', base: '#5d8a34', trim: '#e9ffd0', draw(g, c) {
    line(g, 12, -18, 22, -33, INK, 5); line(g, 12, -18, 22, -33, '#c9cfe0', 2); disc(g, 22, -33, 2.6, '#f2493d', 2)
    box(g, -23, -20, 46, 35, 7, c); under(g, -21, 3, 42, 10); gloss(g, -19, -17, 24, 3); box(g, -19, 5, 14, 7, 2, '#2c3b22', 0); for (let i = 0; i < 4; i++) line(g, -17 + i * 3.6, 6, -17 + i * 3.6, 11, shade(c, 0.3), 1.4); disc(g, 5, 8.5, 3, '#ffd24a', 2); disc(g, 15, 8.5, 3, '#ffd24a', 2)
  }, face: [0, -7, 30] },
  { id: 'sizzle', name: 'Sizzle', what: 'cooking pot', base: '#ff7a1f', trim: '#ffe6c4', draw(g, c) {
    for (const s of [-1, 1]) pipe(g, (p) => { p.moveTo(s * 19, -8); p.lineTo(s * 26, -8); p.lineTo(s * 26, 0); p.lineTo(s * 19, 0) }, '#c9cfe0', 2.6)
    box(g, -21, -14, 42, 29, 8, c); under(g, -4, -11, 23, 24, 7); gloss(g, -16, -8, 5, 17); box(g, -24, -19, 48, 8, 4, '#dfe4f2'); disc(g, 0, -24, 4.4, INK, 0); disc(g, 0, -24, 2.6, '#dfe4f2', 0)
  }, face: [0, -1, 26] },
  { id: 'dottie', name: 'Dottie', what: 'tin can', base: '#ff6fa8', trim: '#fff', draw(g, c) {
    g.save(); g.translate(16, -20); g.rotate(-1.0); g.beginPath(); g.ellipse(0, -11, 5, 13, 0, 0, 7); shape(g, '#dfe4f2'); g.restore()
    box(g, -19, -20, 38, 35, 5, c); g.save(); g.beginPath(); g.roundRect(-17.5, -18.5, 35, 32, 4); g.clip(); for (const [x, y] of [[-13, -13], [12, -14], [-15, 8], [0, 12], [14, 7]]) disc(g, x, y, 4.2, '#fff', 0); under(g, 8, -20, 14, 40, 0); g.restore()
    box(g, -21, -22, 42, 6, 3, '#dfe4f2'); box(g, -21, 11, 42, 6, 3, '#dfe4f2')
  }, face: [0, -4, 27] },
  { id: 'moss', name: 'Moss', what: 'watering can', base: '#22b573', trim: '#dcffe9', draw(g, c) {
    pipe(g, (p) => { p.moveTo(-14, -14); p.bezierCurveTo(-32, -26, -33, 8, -16, 8) }, shade(c, 0.2), 4)
    poly(g, [[12, 6], [28, -16], [32, -12], [18, 13]], c); g.save(); g.translate(30, -15); g.rotate(0.75); box(g, -8, -4, 16, 6, 2, '#ffd24a', 2.6); g.restore()
    box(g, -18, -18, 36, 33, 6, c); under(g, 4, -15, 13, 28); gloss(g, -14, -13, 5, 19); g.beginPath(); g.ellipse(0, -18, 18, 5, 0, 0, 7); shape(g, shade(c, -0.35))
  }, face: [0, -2, 25] },
  { id: 'pogo', name: 'Pogo', what: 'toaster', base: '#3f7dff', trim: '#e6efff', draw(g, c) {
    for (const x of [-13, 3]) { box(g, x, -29, 12, 16, 4, '#e8a552'); box(g, x + 2.4, -26.500, 7, 8, 2, '#ffd9a0', 0) }
    box(g, -23, -18, 46, 33, 11, c); under(g, -20, 2, 40, 11, 8); gloss(g, -17, -15, 28, 3.4); box(g, 20, -9, 7, 9, 2, '#ffd24a', 2.6); line(g, -14, 10, 14, 10, '#dfe4f2', 3)
  }, face: [-1, -4, 29] },
  { id: 'gus', name: 'Gus', what: 'petrol can', base: '#c9b22b', trim: '#fffbd1', draw(g, c) {
    pipe(g, (p) => { p.moveTo(-12, -18); p.lineTo(-12, -26); p.lineTo(5, -26); p.lineTo(5, -18) }, c, 4); box(g, 9, -28, 10, 10, 2, '#f2493d', 2.8)
    poly(g, [[-20, -13], [-13, -19], [20, -19], [20, 15], [-20, 15]], c); under(g, 5, -16, 14, 30); line(g, -14, 12, 14, -14, shade(c, -0.18), 2.6); line(g, -14, -10, 14, 12, shade(c, -0.18), 2.6); gloss(g, -16, -10, 4, 18)
  }, face: [0, -3, 27] },
]
// A dark slot with two eyes that look where the gun points. mood: 0 open, 1 blink, 2 hurt, 3 cross, 4 happy, 5 scared
export function face(g, look, lx, ly, mood) {
  const [x, y, w] = LOOKS[look].face, h = 13, one = look === 1 && mood === 3
  box(g, x - w / 2, y - h / 2, w, h, 6, '#2a2140', 0)
  for (const s of [-1, 1]) {
    const ex = x + s * w * 0.21 + lx * 2.2, ey = y + ly * 1.6
    if (mood === 1 || one && s < 0) line(g, ex - 3.4, ey, ex + 3.4, ey, '#fff', 2.4)
    else if (mood === 2) { line(g, ex - 3, ey - 3, ex + 3, ey + 3, '#fff', 2.4); line(g, ex + 3, ey - 3, ex - 3, ey + 3, '#fff', 2.4) }
    else if (mood === 4) stroke(g, (p) => p.arc(ex, ey + 2, 3.6, Math.PI, 0), '#fff', 2.6)
    else if (mood === 5) { disc(g, ex, ey - 1, 5.6, '#fff', 0); disc(g, ex + lx, ey + 1.6, 1.6, INK, 0) }
    else { disc(g, ex, ey, 4.5, '#fff', 0); disc(g, ex + lx * 1.8, ey + ly * 1.8, 2.3, INK, 0); if (mood === 3) line(g, ex - s * -5, ey - 6.4, ex + s * -4.500, ey - 3.4, '#2a2140', 4) }
  }
}

// ---- guns, pointing right, held at (0,0) ----
const STEEL = '#aeb8d2', DARK = '#4b4f78', BRASS = '#ffc93c', RED = '#f2493d'
export const GUN_ART = {
  tapper: (g) => { box(g, -3, 1, 8, 11, 2, '#8a5a3c', 2.6); box(g, -6, -6, 24, 10, 3, STEEL); box(g, 16, -4, 9, 6, 1.5, DARK, 2.6); line(g, -2, -3, 12, -3, '#fff', 1.8) },
  stitcher: (g) => { box(g, -4, 2, 8, 10, 2, DARK, 2.6); box(g, 8, 2, 7, 13, 2, BRASS, 2.6); box(g, -13, -6, 34, 10, 3, '#25c4dd'); box(g, 19, -4, 15, 5, 1.5, STEEL, 2.6); line(g, -8, -3, 15, -3, '#c9fbff', 1.8) },
  splitter: (g) => { poly(g, [[-15, -4], [-3, -6], [-3, 4], [-13, 9]], '#b06a3c', 2.8); box(g, -5, -7, 22, 12, 3, RED); poly(g, [[15, -6], [31, -11], [31, 10], [15, 5]], STEEL); line(g, 19, -4, 28, -7, '#fff', 1.8) },
  thumper: (g) => { box(g, -4, 3, 8, 10, 2, DARK, 2.6); box(g, -14, -9, 24, 15, 6, '#22b573'); box(g, 8, -8, 20, 13, 4, '#7ee2ae'); box(g, 25, -10, 7, 17, 2.5, DARK, 2.8); disc(g, -3, -1, 3.6, BRASS, 2) },
  needle: (g) => { poly(g, [[-18, -3], [-4, -5], [-4, 4], [-16, 8]], '#7a53c9', 2.8); box(g, -6, -6, 22, 10, 3, '#a566f0'); box(g, 14, -3.500, 34, 5, 1.5, STEEL, 2.6); box(g, -1, -13, 15, 6, 3, DARK, 2.4); disc(g, 14, -10, 2.6, '#7ff0ff', 0); disc(g, 48, -1, 2.8, '#ff6fa8', 1.8) },
  ripper: (g) => { box(g, -4, 3, 8, 10, 2, DARK, 2.6); box(g, -13, -5, 26, 9, 3, '#ff7a1f'); g.save(); g.translate(17, -1); saw(g, 11); g.restore() },
  drumroll: (g) => { box(g, -3, 4, 8, 10, 2, DARK, 2.6); disc(g, -5, 0, 12, BRASS); disc(g, -5, 0, 5, shade(BRASS, -0.3), 2); for (const y of [-5.500, 0, 5.5]) box(g, 7, y - 2.4, 25, 4.8, 1.5, STEEL, 2.2); box(g, 23, -8, 5, 16, 2, DARK, 2.4) },
}
export function saw(g, r, fill = '#dfe4f2') {
  g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = i % 2 ? r : r * 0.74; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.closePath(); shape(g, fill, 2.4); disc(g, 0, 0, r * 0.28, DARK, 1.6)
}

// ---- parts, in a box of 30 by 30: the same drawing is the icon, the thing that pops out, and what sits on the body ----
export const PART_ART = {
  twin: (g) => { for (const y of [-6, 6]) { box(g, -13, y - 4, 26, 8, 2, STEEL, 2.6); box(g, 8, y - 5, 5, 10, 1.5, DARK, 2) } },
  bore: (g) => { poly(g, [[-12, -5], [10, -11], [10, 11], [-12, 5]], RED, 2.8); g.beginPath(); g.ellipse(10, 0, 4, 11, 0, 0, 7); shape(g, '#2a2140', 2.6) },
  crank: (g) => { disc(g, -2, 1, 9, BRASS, 2.8); disc(g, -2, 1, 3, DARK, 1.6); pipe(g, (p) => { p.moveTo(-2, 1); p.lineTo(8, -8); p.lineTo(12, -8) }, STEEL, 3) },
  rubber: (g) => { stroke(g, (p) => p.arc(0, 1, 9, 0, 7), INK, 10); stroke(g, (p) => p.arc(0, 1, 9, 0, 7), '#ff6fa8', 5); stroke(g, (p) => p.arc(0, 1, 9, 3.6, 4.7), '#ffd0e2', 2.4) },
  popcorn: (g) => { poly(g, [[-10, -2], [10, -2], [7, 13], [-7, 13]], '#fff', 2.6); for (const x of [-5, 3]) poly(g, [[x, -1], [x + 4, -1], [x + 3, 12], [x + 0.6, 12]], RED, 0); for (const [x, y] of [[-7, -5], [0, -9], [7, -5], [-1, -4]]) disc(g, x, y, 5, '#fff1a8', 2.2) },
  wire: (g) => { pipe(g, (p) => { p.moveTo(-10, 12); p.bezierCurveTo(-14, -4, 4, 8, 0, -4) }, RED, 3); poly(g, [[2, -13], [-5, -2], [1, -2], [-2, 7], [9, -5], [3, -5], [7, -13]], '#ffe95c', 2.4) },
  kicker: (g) => { box(g, -13, -5, 9, 12, 2, DARK, 2.4); box(g, -6, -10, 19, 19, 8, RED, 2.8); disc(g, -1, -9, 4.500, RED, 2.4); line(g, 2, -5, 8, -5, '#ffb3a8', 2.4) },
  tail: (g) => { pipe(g, (p) => { p.moveTo(11, 7); p.lineTo(11, -5); p.lineTo(-7, -5) }, STEEL, 6); box(g, -14, -10, 6, 11, 2, DARK, 2.4) },
  siphon: (g) => { box(g, -7, -4, 14, 17, 5, '#ff5a78', 2.6); g.globalAlpha = 0.5; box(g, -4, 0, 4, 9, 2, '#fff', 0); g.globalAlpha = 1; box(g, -4, -9, 8, 6, 1.5, DARK, 2.2); pipe(g, (p) => { p.moveTo(0, -9); p.lineTo(0, -13); p.lineTo(9, -13) }, STEEL, 2) },
  springs: (g) => { for (const w of [6, 3]) stroke(g, (p) => { p.moveTo(-8, 12); p.lineTo(8, 8); p.lineTo(-8, 3); p.lineTo(8, -2); p.lineTo(-8, -7) }, w === 6 ? INK : '#dfe4f2', w); box(g, -11, -13, 22, 6, 2, BRASS, 2.4) },
  tank: (g) => { box(g, -8, -10, 16, 22, 7, '#ffb01f', 2.8); box(g, -4, -14, 8, 5, 1.5, DARK, 2); line(g, -4, -5, -4, 6, '#fff3b8', 2.4); line(g, -8, 1, 8, 1, INK, 2) },
  ram: (g) => { g.beginPath(); g.moveTo(-8, -13); g.quadraticCurveTo(15, 0, -8, 13); g.lineTo(-11, 9); g.lineTo(-11, -9); g.closePath(); shape(g, STEEL, 2.8); disc(g, -5, -6, 1.8, DARK, 0); disc(g, -5, 6, 1.8, DARK, 0); line(g, 0, -4, 3, 0, '#fff', 2) },
  coil: (g) => { for (const y of [-7, 0, 7]) { g.beginPath(); g.ellipse(0, y, 11, 4.4, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.strokeStyle = '#7ff0ff'; g.lineWidth = 2.6; g.stroke() } },
  boiler: (g) => { box(g, -11, -12, 22, 24, 4, '#8b93b8', 2.8); for (const [x, y] of [[-7, -8], [7, -8], [-7, 8], [7, 8]]) disc(g, x, y, 1.9, '#e8ecfa', 0); line(g, 0, -4, 0, 4, '#e8ecfa', 3); line(g, -4, 0, 4, 0, '#e8ecfa', 3) },
  saws: (g) => saw(g, 13),
  bird: (g) => { poly(g, [[-13, -1], [-6, -4], [-6, 3]], DARK, 2.2); g.beginPath(); g.ellipse(0, 0, 9, 7.500, 0, 0, 7); shape(g, '#ffe95c', 2.6); poly(g, [[8, -3], [14, 0], [8, 2.6]], '#ff7a1f', 2); disc(g, 4, -2, 2, INK, 0); g.beginPath(); g.ellipse(-3, -5, 6, 3.4, -0.5, 0, 7); shape(g, '#fff6b8', 2.2) },
  wax: (g) => { box(g, -10, -12, 11, 18, 3, '#ffd24a', 2.6); box(g, -10, 3, 21, 9, 4, '#ffd24a', 2.6); line(g, -6, -8, -6, 0, '#fff3b8', 2.4) },
  mason: (g) => { box(g, -13, 2, 12, 9, 1.5, '#d8623e', 2.4); box(g, 1, 2, 12, 9, 1.5, '#d8623e', 2.4); box(g, -6, -8, 12, 9, 1.5, '#f08a5e', 2.4) },
  vent: (g) => { box(g, -8, -13, 16, 11, 2, DARK, 2.4); poly(g, [[-8, -1], [8, -1], [3, 13], [0, 6], [-3, 13]], '#ff7a1f', 2.4); poly(g, [[-4, 0], [4, 0], [0, 6]], '#ffe95c', 0) },
  fuse: (g) => { disc(g, -2, 4, 9, '#3a3560', 2.8); disc(g, -5, 1, 2.4, '#9a94c8', 0); pipe(g, (p) => { p.moveTo(3, -4); p.quadraticCurveTo(6, -11, 10, -9) }, '#e8a552', 2); poly(g, [[10, -15], [12, -10], [16, -9], [12, -7], [10, -3], [8, -7], [5, -9], [9, -10]], '#ffe95c', 1.6) },
}
// Yours is always the first, and blue: red bars mean danger in every mode.
export const CREWS = [{ name: 'Blue', color: '#4aa3ff', mark: 'disc' }, { name: 'Red', color: '#ff5a4d', mark: 'square' }, { name: 'Green', color: '#3ddc84', mark: 'peak' }]
export const PART_TONE = { gun: '#ff8a3c', body: '#48c9ff' }

// ---- things lying about ----
export const THING_ART = {
  crate: (g) => { box(g, -22, -20, 44, 40, 5, '#ffc93c'); box(g, -18, -16, 36, 32, 3, '#c98238', 0); line(g, -15, 13, 15, -13, '#e8a552', 6); line(g, -15, -13, 15, 13, '#e8a552', 6); for (const [x, y] of [[-18, -16], [18, -16], [-18, 16], [18, 16]]) disc(g, x, y, 2.2, '#fff3b8', 0); disc(g, 0, 0, 9, BRASS, 2.8); line(g, -4, 0, 4, 0, INK, 2.6); line(g, 0, -4, 0, 4, INK, 2.6) },
  oil: (g) => { box(g, -11, -12, 22, 26, 4, '#3f7dff'); box(g, -5, -17, 10, 6, 2, '#dfe4f2', 2.4); disc(g, 0, 1, 7.500, '#fff', 0); g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(5.4, 1.500, 3.600, 4); g.arc(0, 2.600, 3.8, 0.4, 2.75); g.quadraticCurveTo(-5.4, 1.5, 0, -5); g.fillStyle = '#ff9a1f'; g.fill() },
  chute: (g) => { g.beginPath(); g.moveTo(-30, 0); g.bezierCurveTo(-28, -34, 28, -34, 30, 0); g.quadraticCurveTo(20, -8, 10, 0); g.quadraticCurveTo(0, -8, -10, 0); g.quadraticCurveTo(-20, -8, -30, 0); g.closePath(); shape(g, '#fff'); g.beginPath(); g.moveTo(-10, 0); g.bezierCurveTo(-9, -30, 9, -30, 10, 0); g.quadraticCurveTo(0, -8, -10, 0); shape(g, RED, 2); for (const x of [-29, -10, 10, 29]) line(g, x, 0, 0, 34, INK, 1.8) },
  boot: (g) => { box(g, -6, -5, 13, 9, 4, '#4b4f78', 2.6) },
  spring: (g) => { stroke(g, (p) => { p.moveTo(-6, 5); p.lineTo(6, 2); p.lineTo(-6, -2); p.lineTo(6, -5) }, INK, 5); stroke(g, (p) => { p.moveTo(-6, 5); p.lineTo(6, 2); p.lineTo(-6, -2); p.lineTo(6, -5) }, '#dfe4f2', 2.4) },
  hand: (g) => disc(g, 0, 0, 5.4, '#dfe4f2', 2.6),
}
