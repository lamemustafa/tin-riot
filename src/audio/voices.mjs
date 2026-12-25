// Every sound in the game, worked out sample by sample. No recordings.
// Each entry gives back a Float32Array at RATE, so the tests can measure it without a speaker.
export const RATE = 32000
const TAU = Math.PI * 2, { sin, exp, min, max, tanh, abs, floor } = Math

const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1 }
const fall = (t, d) => (t < 0 ? 0 : exp(-t / d))
const rise = (t, a) => min(1, max(0, t) / a)
// A tone whose pitch slides from a to b, quickly at first.
const slide = (a, b, d) => { let p = 0; return (t) => { p += (b + (a - b) * exp(-max(0, t) / d)) / RATE; return sin(TAU * p) } }
const tone = (hz) => { let p = 0; return (bend = 1) => { p += (hz * bend) / RATE; return sin(TAU * p) } }
const saw = (hz) => { let p = 0; return (bend = 1) => { const dt = (hz * bend) / RATE; p += dt; if (p > 1) p -= 1; let v = 2 * p - 1; if (p < dt) { const x = p / dt; v -= x + x - x * x - 1 } else if (p > 1 - dt) { const x = (p - 1) / dt; v -= x * x + x + x + 1 } return v } }
// One filter with three outputs: low, band and high.
const filter = () => { let a = 0, b = 0; const o = { low: 0, band: 0, high: 0 }; return (x, hz, q = .8) => { const g = Math.tan(Math.PI * min(hz, RATE * .45) / RATE), k = 1 / q, h = 1 / (1 + g * (g + k)), v = h * (x - (g + k) * a - b); const y = g * v + a; a = g * v + y; const z = g * y + b; b = g * y + z; o.high = v; o.band = y; o.low = z; return o } }
// Struck tin: a few partials that do not line up, the higher ones dying first.
const tin = (root, parts, d) => { const t0 = parts.map((r) => tone(root * r)); return (t) => t0.reduce((s, o, i) => s + (o() * fall(t, d / (1 + i * .55))) / (1 + i * .45), 0) }
const CAN = [1, 1.61, 2.38, 3.19, 4.27], GLASS = [1, 2.76, 5.4, 8.93]

export function make(seconds, fn, { peak = .8, drive = 1, seed = 7, echo = null } = {}) {
  const n = floor(seconds * RATE), out = new Float32Array(n), noise = dice(seed)
  for (let i = 0; i < n; i++) out[i] = fn(i / RATE, noise)
  if (echo) { const d = floor(echo[0] * RATE); for (let i = d; i < n; i++) out[i] += out[i - d] * echo[1] }
  let top = 0
  for (let i = 0; i < n; i++) { out[i] = tanh(out[i] * drive); top = max(top, abs(out[i])) }
  const tail = min(n, floor(.012 * RATE))
  for (let i = 0; i < n; i++) out[i] *= (peak / (top || 1)) * min(1, (n - 1 - i) / tail)
  return out
}

export const VOICES = {
  // guns
  popper: () => { const a = slide(1150, 210, .018), f = filter(); return make(.13, (t, n) => a(t) * fall(t, .03) + f(n(), 3800, 1.2).band * fall(t, .008) * 1.6, { drive: 1.7, peak: .62 }) },
  rattler: () => { const a = slide(520, 120, .012), f = filter(), c = tin(980, CAN, .02); return make(.1, (t, n) => a(t) * fall(t, .022) + f(n(), 2500, 1.4).band * fall(t, .014) * 1.7 + c(t) * .35, { drive: 1.8, peak: .5 }) },
  bellows: () => { const a = slide(210, 44, .045), f = filter(), g = filter(); return make(.42, (t, n) => { const x = n(); return a(t) * fall(t, .1) * 1.3 + f(x, 240 + 3600 * fall(t, .06), .9).low * fall(t, .08) * 1.8 + g(x, 900, 1.8).band * fall(t - .05, .1) * .5 }, { drive: 2.1, peak: .85 }) },
  longneck: () => { const a = slide(2600, 190, .02), b = slide(160, 40, .05), f = filter(), g = filter(); return make(.85, (t, n) => { const x = n(); return x * fall(t, .005) * 1.4 + a(t) * fall(t, .035) + b(t) * fall(t, .1) * 1.2 + f(x, 300 + 5200 * fall(t, .07), .7).low * fall(t, .1) + g(x, 1300, .8).band * fall(t - .09, .2) * .35 }, { drive: 2, peak: .9, echo: [.137, .28] }) },
  kettle: () => { const a = slide(440, 84, .05), f = filter(), w = tone(2350); return make(.3, (t, n) => a(t) * fall(t, .085) * 1.3 + f(n(), 700 + 900 * fall(t, .05), 1.6).band * fall(t, .06) + w(1 + t) * rise(t, .04) * fall(t - .04, .05) * .12, { drive: 1.6, peak: .72 }) },
  magpie: () => { const c = tin(1240, [1, 1.5, 2.24, 3.36], .09), z = slide(2400, 700, .05), f = filter(); return make(.32, (t, n) => c(t) * .8 + z(t) * fall(t, .04) * .5 + f(n(), 5200, 1.5).band * fall(t, .02), { drive: 1.4, peak: .58 }) },
  // the arena
  burst: () => { const a = slide(150, 30, .09), f = filter(), g = filter(); let grit = 0; return make(1.05, (t, n) => { const x = n(); if (n() > .9965 - fall(t, .3) * .02) grit = 1; grit *= .985; return a(t) * fall(t, .2) * 1.7 + f(x, 110 + 3400 * fall(t, .1), .7).low * fall(t, .2) * 1.9 + g(x, 1900, .9).high * grit * fall(t, .3) * .35 }, { drive: 2.6, peak: .95 }) },
  crash: () => { const c = tin(410, CAN, .13), d = tin(655, CAN, .1), f = filter(), a = slide(260, 60, .03); return make(.6, (t, n) => c(t) + d(t - .035) * .7 + a(t) * fall(t, .07) + f(n(), 2600, .9).band * fall(t, .05) * 1.2, { drive: 1.9, peak: .75, echo: [.071, .3] }) },
  wall: () => { const c = tin(1900, CAN, .012), f = filter(); return make(.05, (t, n) => c(t) * .6 + f(n(), 3200, 1).band * fall(t, .007), { peak: .3 }) },
  bounce: () => { const c = tin(1560, CAN, .05); return make(.16, (t) => c(t), { peak: .36 }) },
  clunk: () => { const c = tin(330, CAN, .05), a = slide(240, 90, .02); return make(.18, (t) => c(t) * .7 + a(t) * fall(t, .04), { drive: 1.4, peak: .5 }) },
  // what I did, what was done to me
  hit: () => { const c = tin(1720, CAN, .03), a = slide(900, 420, .01); return make(.1, (t, n) => c(t) + a(t) * fall(t, .012) + n() * fall(t, .003), { drive: 1.3, peak: .58 }) },
  hurt: () => { const c = tin(236, CAN, .07), f = filter(), a = slide(200, 58, .03); return make(.24, (t, n) => c(t) * .9 + a(t) * fall(t, .06) * 1.2 + f(n(), 1000, .8).band * fall(t, .025), { drive: 2, peak: .78 }) },
  beat: () => { const a = tin(784, [1, 2, 3.01], .16), b = tin(1175, [1, 2, 3.01], .3), k = slide(210, 52, .03); return make(.75, (t) => k(t) * fall(t, .08) * 1.2 + (t > 0 ? a(t) : 0) * .7 + (t > .085 ? b(t - .085) : 0), { drive: 1.4, peak: .78, echo: [.17, .22] }) },
  beaten: () => { const s = saw(1), f = filter(), c = tin(180, CAN, .16); let hz = 300; return make(.95, (t) => { hz = 46 + 290 * exp(-t / .3); return f(s(hz * (1 + .03 * sin(TAU * 13 * t))), 300 + 1500 * fall(t, .3), 1.4).low * fall(t - .4, .16) * min(1, 1.6 - t) + c(t) * .8 }, { drive: 1.5, peak: .7 }) },
  // moving
  hop: () => { const a = slide(250, 470, .04); return make(.1, (t) => a(t) * rise(t, .005) * fall(t, .03), { peak: .28 }) },
  land: () => { const c = tin(300, CAN, .025), a = slide(170, 62, .02); return make(.13, (t, n) => a(t) * fall(t, .035) + c(t) * .3 + n() * fall(t, .005) * .3, { peak: .5 }) },
  pad: () => { const o = tone(1); return make(.42, (t) => o((170 + 560 * (1 - fall(t, .1))) * (1 + .05 * sin(TAU * 24 * t))) * rise(t, .004) * fall(t, .13), { drive: 1.6, peak: .6 }) },
  dash: () => { const f = filter(), a = slide(520, 130, .06); return make(.28, (t, n) => f(n(), 700 + 4200 * sin(min(1, t / .16) * Math.PI), 1.7).band * rise(t, .012) * fall(t - .04, .06) + a(t) * fall(t, .04) * .5, { drive: 1.4, peak: .6 }) },
  jet: () => { const f = filter(), g = filter(), n0 = dice(9), n = floor(RATE * .9), w = floor(RATE * .15), raw = new Float32Array(n + w); for (let i = 0; i < n + w; i++) { const x = n0(); raw[i] = f(x, 520, 1.1).low * 1.6 + g(x, 1700, 1.4).band * .35 } const out = new Float32Array(n); for (let i = 0; i < n; i++) { const m = i < w ? i / w : 1; out[i] = (raw[i] * Math.sqrt(m) + (i < w ? raw[n + i] * Math.sqrt(1 - m) : 0)) * .55 } return out },
  // things to pick up
  scrap: () => { const c = tin(1318, [1, 2.01, 3.6], .06); return make(.18, (t) => c(t) * rise(t, .001), { peak: .42 }) },
  grow: () => { const notes = [523, 659, 784, 1047].map((h) => tin(h, [1, 2, 3.01], .2)), k = tin(240, CAN, .06); return make(1, (t) => k(t) * .9 + notes.reduce((s, o, i) => s + (t > .06 + i * .062 ? o(t - .06 - i * .062) * .55 : 0), 0), { drive: 1.4, peak: .8, echo: [.124, .25] }) },
  gun: () => { const a = tin(520, CAN, .03), b = tin(760, CAN, .045), f = filter(); return make(.28, (t, n) => a(t) + (t > .09 ? b(t - .09) * 1.2 : 0) + f(n(), 2800, 1.2).band * (fall(t, .01) + (t > .09 ? fall(t - .09, .014) : 0)), { drive: 1.5, peak: .66 }) },
  oil: () => { const o = tone(1); return make(.42, (t) => { const k = t % .13; return o(240 + 300 * k / .13 + 160 * floor(t / .13)) * rise(k, .01) * fall(k, .05) }, { drive: 1.4, peak: .6 }) },
  overclock: () => { const s = [294, 370, 440, 587, 740, 880].map(saw), f = filter(); return make(.8, (t) => { const i = min(5, floor(t / .055)); return f(s[i](1 + .006 * sin(TAU * 8 * t)), 900 + 4200 * min(1, t / .35), 1.8).low * (t < .33 ? 1 : fall(t - .33, .14)) }, { drive: 1.6, peak: .66 }) },
  shell: () => { const a = tin(196, CAN, .3), b = tin(293, CAN, .26); return make(.8, (t) => a(t) + (t > .11 ? b(t - .11) : 0), { drive: 2, peak: .72 }) },
  feather: () => { const f = filter(), c = [880, 1109, 1319].map((h) => tone(h)); return make(.8, (t, n) => f(n(), 1200 + 5000 * min(1, t / .5), 2.6).band * sin(Math.PI * min(1, t / .75)) * .6 + c.reduce((s, o, i) => s + o() * rise(t - i * .08, .05) * fall(t - i * .08, .16) * .4, 0), { peak: .56 }) },
  mirror: () => { const a = tin(1047, GLASS, .3), b = tin(1568, GLASS, .3); return make(.85, (t) => a(t) + (t > .09 ? b(t - .09) : 0), { peak: .56, echo: [.09, .3] }) },
  plate: () => { const a = tin(440, CAN, .07); return make(.24, (t, n) => a(t) + n() * fall(t, .006), { drive: 1.6, peak: .6 }) },
  back: () => { const a = tin(2093, GLASS, .1), z = slide(900, 3000, .05); return make(.3, (t) => a(t) + z(t) * fall(t, .05) * .5, { peak: .56 }) },
  spent: () => { const a = slide(660, 260, .09); return make(.24, (t) => a(t) * rise(t, .005) * fall(t, .08), { peak: .4 }) },
  throw: () => { const f = filter(); return make(.18, (t, n) => f(n(), 900 + 2600 * t / .18, 2).band * sin(Math.PI * min(1, t / .17)), { peak: .4 }) },
  ready: () => { const a = tone(988); return make(.1, (t) => a() * rise(t, .003) * fall(t, .025), { peak: .26 }) },
  empty: () => { const c = tin(820, CAN, .014); return make(.12, (t) => c(t) + (t > .05 ? c(t - .05) * .6 : 0), { peak: .4 }) },
  stock: () => { const a = tin(1175, [1, 2, 3], .14); return make(.4, (t) => a(t), { peak: .3 }) },
  spawn: () => { const a = slide(180, 880, .12); return make(.36, (t) => a(t) * rise(t, .02) * fall(t - .12, .06), { drive: 1.3, peak: .42 }) },
  // the match
  count: () => { const a = tin(440, [1, 2, 3.01], .12); return make(.3, (t) => a(t), { drive: 1.6, peak: .6 }) },
  go: () => { const a = [587, 880, 1175].map((h) => saw(h)), f = filter(), k = slide(180, 48, .04); return make(.8, (t) => f(a.reduce((s, o) => s + o(), 0) * .4, 700 + 5000 * fall(t, .16), 1.2).low * fall(t, .22) + k(t) * fall(t, .1), { drive: 1.8, peak: .8, echo: [.119, .25] }) },
  tick: () => { const a = tin(1760, [1, 1.5], .03); return make(.1, (t) => a(t), { peak: .5 }) },
  overdrive: () => { const s = saw(1), u = saw(1), f = filter(), k = slide(120, 34, .1); return make(1.6, (t) => { const hz = 220 * (1 + .5 * abs(((t / .4) % 2) - 1)); return f((s(hz) + u(hz * 1.503)) * .5, 1100 + 1800 * t, 1.6).low * fall(t - 1, .16) + k(t) * fall(t, .22) * 1.2 }, { drive: 1.8, peak: .74 }) },
  bounty: () => { const a = saw(294), b = saw(440), f = filter(); return make(.6, (t) => f(t < .13 ? a() : b(), 1700, 1.4).low * (t < .13 ? fall(t, .2) : fall(t - .13, .17)), { drive: 1.7, peak: .55, echo: [.13, .2] }) },
  won: () => tune([[0, 587], [.13, 740], [.26, 880], [.45, 1175], [.45, 880], [.45, 740]], 2.1),
  lost: () => tune([[0, 440], [.2, 415], [.4, 370], [.65, 294], [.65, 220]], 2),
  tap: () => { const a = slide(700, 380, .012); return make(.07, (t) => a(t) * fall(t, .018), { peak: .36 }) },
}
function tune(notes, len) {
  const v = notes.map(([at, hz]) => [at, saw(hz), saw(hz * 1.006), tin(hz * 2, [1, 2.01], .2)]), f = filter()
  return make(len, (t) => f(v.reduce((s, [at, a, b, c]) => s + (t > at ? (a() + b()) * .35 * rise(t - at, .008) * fall(t - at, at > .4 ? .55 : .16) + c(t - at) * .35 : 0), 0), 2600, .9).low, { drive: 1.3, peak: .72, echo: [.18, .28] })
}

// The music: four parts of eight bars that always run together. The match brings them in one by one.
export const BEAT = 60 / 128, BARS = 8, LOOP = BEAT * 4 * BARS
export const PARTS = ['drums', 'bass', 'keys', 'lead']
const CHORDS = [[38, 62, 65, 69], [38, 62, 65, 69], [34, 62, 65, 70], [36, 60, 64, 67], [38, 62, 65, 69], [41, 60, 65, 69], [34, 58, 62, 65], [33, 61, 64, 69]]
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
export function* part(name) {
  const n = floor(LOOP * RATE), out = new Float32Array(n), step = BEAT / 4
  // A note that runs over the end is added to the start, so the loop has no seam.
  const lay = (at, seconds, gain, fn) => { const from = floor(at * RATE), len = floor(seconds * RATE), fade = floor(.004 * RATE); for (let i = 0; i < len; i++) out[(from + i) % n] += fn(i / RATE) * gain * min(1, (len - i) / fade) }
  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[bar], at = (s) => (bar * 16 + s) * step
    if (name === 'drums') {
      for (const s of bar % 4 === 3 ? [0, 6, 8, 11, 14] : [0, 6, 8, 14]) { const a = slide(170, 46, .03); lay(at(s), .22, .85, (t) => a(t) * fall(t, .09)) }
      for (const s of [4, 12]) { const r = dice(bar * 9 + s + 3), f = filter(), c = tin(420, CAN, .05); lay(at(s), .2, .5, (t) => f(r(), 2100, .8).band * fall(t, .05) * 1.4 + c(t) * .45) }
      for (let s = 0; s < 16; s++) { const r = dice(bar * 31 + s + 11), f = filter(); lay(at(s) + (s % 2 ? step * .1 : 0), .06, s % 4 === 2 ? .3 : s % 2 ? .1 : .17, (t) => f(r(), 7600, 1).high * fall(t, s % 4 === 2 ? .025 : .01)) }
      if (bar === 7) for (let s = 12; s < 16; s++) { const c = tin(250 + s * 24, CAN, .06); lay(at(s), .16, .3, (t) => c(t)) }
    } else if (name === 'bass') {
      for (const s of [0, 3, 6, 8, 10, 11, 14]) { const up = s === 11 || s === 14 ? 12 : 0, a = saw(hz(chord[0] + up)), b = tone(hz(chord[0] + up)), f = filter(); lay(at(s), step * 1.7, .5, (t) => (f(a(), 190 + 1100 * fall(t, .06), 1.6).low + b() * .6) * rise(t, .004) * fall(t - step, .06)) }
    } else if (name === 'keys') {
      for (const s of [0, 3, 6, 10, 13]) for (const k of chord.slice(1)) { const c = tin(hz(k), [1, 2.01, 3.99], .17); lay(at(s), .6, .15, (t) => c(t) * rise(t, .002)) }
    } else {
      for (let s = 0; s < 16; s += bar % 2 ? 1 : 2) { const k = chord[1 + ((s >> (bar % 2 ? 0 : 1)) * 2 + bar) % 3] + 12 + (s % 8 > 5 ? 12 : 0), a = saw(hz(k)), b = saw(hz(k) * 1.007), f = filter(); lay(at(s), step * 1.8, .17, (t) => f(a() + b(), 700 + 3400 * fall(t, .05), 1.7).low * rise(t, .003) * fall(t, .07)) }
    }
    yield
  }
  let top = 0
  for (let i = 0; i < n; i++) { out[i] = tanh(out[i] * 1.2); top = max(top, abs(out[i])) }
  for (let i = 0; i < n; i++) out[i] *= .7 / top
  return out
}
