import { BRASS, COPPER, INK, IRON, LOOKS, STEEL, ball, disc, down, enamel, fade, leaf, line, mix, pill, rivet } from './paint.mjs'
// The robots, their parts and what is left of them. Origin is the middle of the body, one unit is one world unit.

const pot = (c) => { // a tin with soft shoulders and a slightly wide seat
  c.beginPath(); c.moveTo(-13.5, 13.5); c.bezierCurveTo(-19, 11, -18.5, -2, -16.5, -9); c.bezierCurveTo(-14, -18.5, -6, -20.5, 0, -20.5)
  c.bezierCurveTo(6, -20.5, 14, -18.5, 16.5, -9); c.bezierCurveTo(18.5, -2, 19, 11, 13.5, 13.5); c.bezierCurveTo(7, 15.8, -7, 15.8, -13.5, 13.5); c.closePath()
}
function hat(c, i, k) {
  if (i === 0) { // sprout in a socket
    line(c, [[0, -20], [0.5, -27]], INK, 5.4); line(c, [[0, -20], [0.5, -28]], '#3f9b58', 2.6)
    for (const [a, l] of [[-0.55, 15], [-2.55, 13]]) { leaf(c, 0.5, -27, l + 2.6, a, 6.6, INK); leaf(c, 0.6, -27, l, a, 4.8, a > -1 ? '#8be37a' : '#5cc56b', '#d9ffb0') }
  } else if (i === 1) { // a lit bulb
    enamel(c, (c) => { c.beginPath(); c.roundRect(-5, -25, 10, 6, 1.5) }, [-5, -25, 10, 6], STEEL, { ink: 1.8 })
    disc(c, 0, -31.5, 9.2, INK); disc(c, 0, -31.5, 7.3, ball(c, -1.5, -33, 9, '#ffffff', '#fff3a8', '#ffb52e'))
    line(c, [[-2.4, -28], [-1.6, -32], [0, -29.6], [1.6, -32], [2.4, -28]], '#d5641c', 1.1)
  } else if (i === 2) { // tin funnel
    enamel(c, (c) => { c.beginPath(); c.moveTo(-14, -17.5); c.quadraticCurveTo(-4.5, -22, -2.6, -36); c.lineTo(2.6, -36); c.quadraticCurveTo(4.5, -22, 14, -17.5); c.quadraticCurveTo(0, -13.6, -14, -17.5) }, [-14, -36, 28, 22], STEEL)
    line(c, [[-8, -21.6], [0, -19.8], [8, -21.6]], fade(INK, 0.35), 1.1)
  } else if (i === 3) { // periscope
    enamel(c, (c) => { c.beginPath(); c.moveTo(-3, -18); c.lineTo(-3, -32); c.quadraticCurveTo(-3, -36.5, 2, -36.5); c.lineTo(10, -36.5); c.lineTo(10, -28.5); c.lineTo(4, -28.5); c.lineTo(4, -18); c.closePath() }, [-3, -37, 13, 19], k)
    pill(c, 9.2, -37.6, 4.2, 10.2, 1.6, INK); pill(c, 10, -36.6, 2.4, 8.2, 1, '#ffe05c')
  } else if (i === 4) { // boiler lid with a knob
    enamel(c, (c) => { c.beginPath(); c.moveTo(-15, -16.5); c.quadraticCurveTo(-13, -25.5, 0, -25.5); c.quadraticCurveTo(13, -25.5, 15, -16.5); c.quadraticCurveTo(0, -13.5, -15, -16.5) }, [-15, -26, 30, 12], COPPER)
    disc(c, 0, -28, 4.8, INK); disc(c, 0, -28, 3.1, ball(c, -1, -29, 4, '#fff2c0', '#e9b246'))
    for (const x of [-9, 0, 9]) rivet(c, x, -17.4 + Math.abs(x) * 0.05, 1.2)
  } else if (i === 5) { line(c, [[0, -20], [0, -29]], INK, 5); line(c, [[0, -20], [0, -29]], '#dfe9ee', 2.2) // propeller post, blades are animated
  } else if (i === 6) { // siren
    enamel(c, (c) => { c.beginPath(); c.moveTo(-7.5, -19); c.lineTo(-6.5, -29); c.quadraticCurveTo(0, -36, 6.5, -29); c.lineTo(7.5, -19); c.closePath() }, [-8, -34, 16, 15], { light: '#ffb3a6', base: '#ff4d4d', dark: '#a81f3d' })
    pill(c, -9.5, -21, 19, 4, 1.6, INK); pill(c, -8.3, -20.2, 16.6, 2.3, 1, '#7f93a3'); pill(c, -3.6, -30, 2.4, 7, 1.2, fade('#ffffff', 0.75))
  } else { // moth feelers
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(s * 4, -19); c.quadraticCurveTo(s * 5, -31, s * 14, -34); c.strokeStyle = INK; c.lineWidth = 4.4; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#e9d1ff'; c.lineWidth = 1.7; c.stroke()
      for (let n = 0; n < 5; n++) line(c, [[s * (5 + n * 2), -25 - n * 2], [s * (9.4 + n * 1.7), -24 - n * 2]], '#b8ff6a', 1.2)
      disc(c, s * 14, -34, 3.2, INK); disc(c, s * 14, -34, 1.9, '#b8ff6a')
    }
  }
}

export function robots(add) {
  LOOKS.forEach((k, i) => {
    add('body' + i, 52, 68, (c) => {
      c.translate(0, 8)
      hat(c, i, k)
      enamel(c, pot, [-18.5, -20.5, 37, 36], k)
      c.save(); pot(c); c.clip()
      c.fillStyle = fade(k.dark, 0.55); c.fillRect(-20, 6.6, 40, 1.4) // belt
      c.fillStyle = fade(k.dark, 0.28); c.fillRect(-20, 8, 40, 9)
      c.fillStyle = fade('#ffffff', 0.35); c.fillRect(-20, 5.8, 40, 0.8)
      for (const x of [-13, -6.5, 0, 6.5, 13]) rivet(c, x, 10.8, 1.25, k.light)
      // chips in the enamel, so it reads as a used thing
      for (const [x, y, r] of [[-14.2, 0, 1.6], [-12.8, 2.2, 0.9], [13.6, -11.4, 1.3], [9.5, -17.4, 1]]) { disc(c, x, y, r + 0.5, fade(k.light, 0.9)); disc(c, x, y + 0.2, r, '#6c5a55') }
      c.restore()
      pill(c, -11, -18.3, 9, 2.6, 1.3, fade('#ffffff', 0.7)); disc(c, 0.6, -17.6, 1.2, fade('#ffffff', 0.6))
      disc(c, 0, -4, 13.4, INK); disc(c, 0, -4, 12, down(c, -16, 8, '#f3f8f6', '#7e92a0')); disc(c, 0, -4, 10.4, INK)
      disc(c, 0, -4, 9.7, ball(c, -1.5, -7, 13, '#ffffff', '#fbf6e6', '#d9d2c6'))
    })
    add('iris' + i, 14, 14, (c) => {
      disc(c, 0, 0, 6, mix(k.iris, INK, 0.55)); disc(c, 0, 0, 5.2, ball(c, 0, 1.6, 6, mix(k.iris, '#ffffff', 0.55), k.iris, mix(k.iris, INK, 0.3)))
      disc(c, 0, 0, 2.8, '#0b131b'); disc(c, -1.8, -2.1, 1.7, '#ffffff'); disc(c, 1.7, 1.9, 0.8, fade('#ffffff', 0.7))
    })
    add('shard' + i, 24, 24, (c) => {
      const s = (c) => { c.beginPath(); c.moveTo(-8, 5); c.quadraticCurveTo(-9, -7, 3, -8); c.lineTo(5, -3); c.lineTo(1, -1); c.lineTo(4, 3); c.lineTo(-2, 7); c.closePath() }
      enamel(c, s, [-9, -8, 14, 15], k, { ink: 1.6 }); rivet(c, -4, -1, 1.2, k.light)
    })
  })
  // Lids are white so one part can be tinted for everyone.
  add('lid', 24, 24, (c) => { c.save(); disc(c, 0, 0, 10.2); c.clip(); c.fillStyle = down(c, -10, 10, '#ffffff', '#dcdcdc'); c.fillRect(-11, -11, 22, 22); c.restore() })
  add('lidline', 24, 6, (c) => line(c, [[-9, 0], [9, 0]], INK, 2.4))
  add('foot', 20, 14, (c) => { enamel(c, (c) => { c.beginPath(); c.moveTo(-6, 4.5); c.lineTo(-5.4, -2); c.quadraticCurveTo(-4, -4.6, 0, -4); c.quadraticCurveTo(7.6, -2.6, 7.4, 4.5); c.closePath() }, [-6, -5, 14, 10], IRON, { ink: 1.7 }); pill(c, -6.4, 3.4, 14, 1.9, 0.9, '#c9d6dc') })
  add('hand', 14, 14, (c) => { disc(c, 0, 0, 5.6, INK); disc(c, 0, 0, 3.9, ball(c, -1.2, -1.5, 6, '#ffffff', '#dfe9ee', '#7f93a3')) })
  add('pack', 26, 34, (c) => {
    for (const x of [-4.8, 4.8]) enamel(c, (c) => { c.beginPath(); c.roundRect(x - 4, -12, 8, 19, 3.6) }, [x - 4, -12, 8, 19], STEEL, { ink: 1.7 })
    pill(c, -9, -5.4, 18, 4.4, 1.6, INK); pill(c, -8, -4.4, 16, 2.4, 1, '#e9b246')
    for (const x of [-4.8, 4.8]) enamel(c, (c) => { c.beginPath(); c.moveTo(x - 2.4, 7); c.lineTo(x + 2.4, 7); c.lineTo(x + 4.4, 12.6); c.lineTo(x - 4.4, 12.6); c.closePath() }, [x - 4.4, 7, 9, 6], IRON, { ink: 1.5 })
  })
  add('blade', 34, 8, (c) => { enamel(c, (c) => { c.beginPath(); c.ellipse(-8, 0, 7.4, 2.3, 0.08, 0, 7); c.ellipse(8, 0, 7.4, 2.3, 0.08, 0, 7) }, [-15, -2.5, 30, 5], { light: '#ffd7e8', base: '#ff7ab0', dark: '#b63c7a' }, { ink: 1.4 }); disc(c, 0, 0, 2.6, INK); disc(c, 0, 0, 1.5, '#fff') })
  add('plate', 20, 32, (c) => { enamel(c, (c) => { c.beginPath(); c.moveTo(-5, -12); c.quadraticCurveTo(6.5, -7, 6.5, 0); c.quadraticCurveTo(6.5, 7, -5, 12); c.quadraticCurveTo(-0.5, 0, -5, -12) }, [-5, -12, 12, 24], BRASS, { ink: 1.7 }); rivet(c, 1.6, -5, 1.1); rivet(c, 1.6, 5, 1.1) })
  add('bolt', 14, 14, (c) => { enamel(c, (c) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 1.047) * 5, Math.sin(i * 1.047) * 5); c.closePath() }, [-5, -5, 10, 10], BRASS, { ink: 1.3 }); disc(c, 0, 0, 2, INK) })
  add('spring', 14, 26, (c) => { for (const [w, col] of [[4, INK], [1.9, '#dfe9ee']]) line(c, [[-3, -9], [3, -6], [-3, -3], [3, 0], [-3, 3], [3, 6], [-3, 9]], col, w) })
  add('gear', 22, 22, (c) => {
    const g = (c) => { c.beginPath(); for (let i = 0; i < 32; i++) { const r = i % 4 < 2 ? 8.4 : 6.2; c.lineTo(Math.cos(i * 0.19635) * r, Math.sin(i * 0.19635) * r) } c.closePath() }
    enamel(c, g, [-9, -9, 18, 18], BRASS, { ink: 1.5 }); disc(c, 0, 0, 3.3, INK); disc(c, 0, 0, 1.9, '#8a5a20')
  })
  add('crown', 34, 24, (c) => { enamel(c, (c) => { c.beginPath(); c.moveTo(-12, 7); c.lineTo(-14, -6); c.lineTo(-6, 0); c.lineTo(0, -9); c.lineTo(6, 0); c.lineTo(14, -6); c.lineTo(12, 7); c.closePath() }, [-14, -9, 28, 16], BRASS, { ink: 2 }); for (const [x, y] of [[-14, -6], [0, -9], [14, -6]]) { disc(c, x, y, 2.9, INK); disc(c, x, y, 1.7, '#ff5a6e') } })
}
