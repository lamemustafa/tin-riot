import { BRASS, COPPER, INK, IRON, STEEL, WOOD, ball, disc, enamel, fade, line, pill, rivet } from './paint.mjs'
// Six guns, three stages each. The grip sits at the origin, the barrel points right. Later stages keep the first and add to it.
const RED = { light: '#ff9d92', base: '#ee4a4f', dark: '#9a2444' }, TEAL = { light: '#a5f4e6', base: '#33b9ac', dark: '#1a6f78' }, NIGHT = { light: '#9fb0ff', base: '#5263c9', dark: '#2c3478' }
const PINK = { light: '#ffd0e4', base: '#f0709f', dark: '#99356e' }, OLIVE = { light: '#e4ef98', base: '#9dbb48', dark: '#52702b' }
const tube = (c, x, y, w, h, k, o) => enamel(c, (c) => { c.beginPath(); c.roundRect(x, y, w, h, Math.min(h / 2, 2.4)) }, [x, y, w, h], k, { ink: 1.7, ...o })
const poly = (c, pts, k, o) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys); enamel(c, (c) => { c.beginPath(); pts.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath() }, [x, y, Math.max(...xs) - x, Math.max(...ys) - y], k, { ink: 1.7, ...o }) }
const lamp = (c, x, y, r, color) => { disc(c, x, y, r + 1.4, INK); disc(c, x, y, r, ball(c, x - r * 0.3, y - r * 0.3, r * 1.3, '#ffffff', color)) }
const grip = (c, x = -4, y = 2) => poly(c, [[x, y], [x + 6, y], [x + 4, y + 9], [x - 2, y + 9]], WOOD)

const draw = {
  popper(c, n) {
    grip(c, -3, 1)
    for (let i = 0; i <= n; i++) tube(c, 6, -5.5 + (i - n / 2) * 4.6, 17 - (n ? 1 : 0), 5, STEEL)
    tube(c, -7, -6.5, 17, 9, TEAL); disc(c, 1, -2, 2.4, INK); disc(c, 1, -2, 1.3, '#fff')
    if (n) lamp(c, -4.4, -2, 1.6, '#ffd24a')
  },
  rattler(c, n) {
    grip(c, -5, 2); poly(c, [[3, 2], [9, 2], [12, 12], [6, 13]], BRASS)
    tube(c, 10, -4.6, 22, 5.2, STEEL); for (let x = 14; x < 29; x += 4.4) pill(c, x, -3.6, 1.6, 3.2, 0.8, INK)
    tube(c, -13, -7, 25, 9.4, RED); pill(c, -9, -4.6, 9, 2, 1, fade('#ffffff', 0.6))
    if (n) { tube(c, 9, -9.6, 18, 4.2, STEEL); lamp(c, 6, -2.4, 1.9, '#ffd24a') }
    if (n > 1) { poly(c, [[-13, -7], [-19, -13], [-9, -8]], BRASS); poly(c, [[12, -12], [20, -15], [18, -10]], BRASS); lamp(c, 0.5, -2.4, 2.1, '#7ff0ff') }
  },
  bellows(c, n) {
    grip(c, -8, 3)
    for (let i = 0; i < 4; i++) tube(c, -12 + i * 4.6, -8 + (i % 2), 4.6, 14 - (i % 2) * 2, i % 2 ? COPPER : WOOD)
    poly(c, [[6, -6], [20, -10 - n], [23, -10 - n], [23, 7 + n], [20, 7 + n], [6, 3]], BRASS)
    pill(c, 21, -8.6 - n, 3, 14.4 + n * 2, 1.4, INK); if (n) for (const y of [-7, 4]) rivet(c, 15, y, 1.4)
    if (n > 1) { lamp(c, 10, -1.5, 2.6, '#ff8a3a'); poly(c, [[12, -9], [17, -17], [18, -11]], RED) }
  },
  longneck(c, n) {
    poly(c, [[-20, -4], [-8, -5], [-6, 3], [-12, 4], [-19, 8]], WOOD); grip(c, -5, 2)
    tube(c, 6, -4.4, 42, 4.6, STEEL); tube(c, 43, -5.6, 7, 7, IRON); tube(c, -9, -6, 19, 8.6, NIGHT)
    tube(c, -4, -13.6, 15, 5.6, IRON); lamp(c, 11, -10.8, 2.2, '#ff5a6e'); line(c, [[0, -8], [0, -6]], INK, 2.6)
    if (n) { for (const x of [18, 25, 32]) tube(c, x, -6, 3.4, 7.8, BRASS, { ink: 1.3 }) }
    if (n > 1) { poly(c, [[38, -5], [41, -12], [45, -5]], RED); lamp(c, 2, -1.8, 2.2, '#ff8a3a') }
  },
  kettle(c, n) {
    grip(c, -7, 5)
    c.beginPath(); c.arc(-1, -9, 6.6, 3.3, 6.1); c.strokeStyle = INK; c.lineWidth = 5.4; c.stroke(); c.strokeStyle = '#a9683f'; c.lineWidth = 2.4; c.stroke()
    poly(c, [[7, -4], [18, -10], [24, -9], [25, -2], [20, -3], [9, 5]], OLIVE)
    enamel(c, (c) => { c.beginPath(); c.ellipse(-1, 0, 11.4, 9.4, 0, 0, 7) }, [-12.4, -9.4, 23, 19], OLIVE)
    tube(c, -7, -10.6, 12, 3.4, BRASS); disc(c, -1, 0.6, 4.6, INK); disc(c, -1, 0.6, 3.3, '#fbf6e6'); line(c, [[-1, 0.6], [1, -1.2]], '#ee4a4f', 1.2)
    if (n) { tube(c, -14, -3, 4.6, 8, BRASS); lamp(c, 7, 3.6, 1.8, '#ffd24a') }
    if (n > 1) { poly(c, [[16, -9], [19, -17], [23, -9]], COPPER); lamp(c, -9, -7, 1.9, '#ff8a3a') }
  },
  magpie(c, n) {
    grip(c, -6, 3); tube(c, -10, -4.6, 21, 8.4, PINK)
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(9, s * 2 - 0.4); c.quadraticCurveTo(15, s * 13, 27, s * 7 - 0.4); c.strokeStyle = INK; c.lineWidth = 6.4; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#dfe9ee'; c.lineWidth = 3; c.stroke() }
    disc(c, 15, -0.4, 6.4, INK); disc(c, 15, -0.4, 4.9, ball(c, 13, -2, 7, '#ffffff', '#9ff7ff', '#33b9ac')); disc(c, 15, -0.4, 1.7, INK)
    if (n) lamp(c, -5, -0.6, 1.9, '#9ff7ff')
    if (n > 1) { for (const s of [-1, 1]) poly(c, [[-2, s * 4], [-9, s * 12], [3, s * 5]], BRASS); lamp(c, 1.6, -0.6, 1.9, '#ffd24a') }
  },
}
export function guns(add) {
  for (const id of Object.keys(draw)) for (let n = 0; n < 3; n++) add(id + n, id === 'longneck' ? 112 : 68, 48, (c) => { c.translate(0, 2); draw[id](c, n) })
}
