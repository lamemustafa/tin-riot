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
  // guns: each one has its own weight, so a player knows by ear what is firing
  tapper: () => { const a = slide(980, 190, .016), f = filter(); return make(.13, (t, n) => a(t) * fall(t, .032) + f(n(), 3400, 1.2).band * fall(t, .009) * 1.8, { drive: 1.9, peak: .6 }) },
  stitcher: () => { const a = slide(620, 150, .012), f = filter(), c = tin(1180, CAN, .016); return make(.09, (t, n) => a(t) * fall(t, .02) + f(n(), 3100, 1.5).band * fall(t, .012) * 1.7 + c(t) * .3, { drive: 1.8, peak: .46 }) },
  splitter: () => { const a = slide(190, 40, .045), f = filter(), c = tin(300, CAN, .04); return make(.44, (t, n) => { const x = n(); return a(t) * fall(t, .11) * 1.5 + f(x, 260 + 4200 * fall(t, .05), .9).low * fall(t, .08) * 2 + (t > .17 ? c(t - .17) * .5 : 0) }, { drive: 2.3, peak: .88 }) },
  thumper: () => { const a = slide(330, 62, .06), f = filter(); return make(.34, (t, n) => a(t) * fall(t, .1) * 1.5 + f(n(), 500 + 1200 * fall(t, .04), 1.4).band * fall(t, .05), { drive: 1.8, peak: .78 }) },
  needle: () => { const a = slide(3200, 240, .018), b = slide(170, 38, .05), f = filter(); return make(.8, (t, n) => { const x = n(); return x * fall(t, .004) * 1.5 + a(t) * fall(t, .04) + b(t) * fall(t, .12) * 1.4 + f(x, 400 + 6000 * fall(t, .06), .7).low * fall(t, .09) }, { drive: 2.1, peak: .9, echo: [.121, .3] }) },
  ripper: () => { const z = slide(1900, 620, .06), c = tin(1480, CAN, .06), f = filter(); return make(.3, (t, n) => z(t) * fall(t, .05) * .6 + c(t) * .7 + f(n(), 4600, 2).band * fall(t, .05) * .8, { drive: 1.6, peak: .56 }) },
  drumroll: () => { const a = slide(300, 90, .012), f = filter(), c = tin(640, CAN, .02); return make(.1, (t, n) => a(t) * fall(t, .028) * 1.2 + f(n(), 1700, 1.2).band * fall(t, .016) * 1.4 + c(t) * .3, { drive: 2, peak: .5 }) },
  wind: () => { const o = tone(1); return make(.34, (t) => o(500 + 2600 * (t / .34) ** 2) * rise(t, .06) * (.35 + t), { peak: .34 }) },
  tweet: () => { const o = tone(1); return make(.09, (t) => o(2600 + 900 * sin(TAU * 18 * t)) * rise(t, .004) * fall(t, .03), { peak: .24 }) },
  // the works
  burst: () => { const a = slide(140, 28, .1), f = filter(); return make(1, (t, n) => { const x = n(); return a(t) * fall(t, .22) * 1.8 + f(x, 120 + 3800 * fall(t, .09), .7).low * fall(t, .2) * 2 }, { drive: 2.7, peak: .95 }) },
  pop: () => { const a = slide(420, 110, .02), f = filter(); return make(.16, (t, n) => a(t) * fall(t, .04) + f(n(), 1800, 1).band * fall(t, .025), { drive: 1.7, peak: .5 }) },
  crash: () => { const c = tin(380, CAN, .15), d = tin(610, CAN, .12), e = tin(870, CAN, .09), f = filter(), a = slide(240, 50, .035); return make(.75, (t, n) => c(t) + (t > .05 ? d(t - .05) * .8 : 0) + (t > .13 ? e(t - .13) * .6 : 0) + a(t) * fall(t, .09) * 1.2 + f(n(), 2400, .9).band * fall(t, .06) * 1.3, { drive: 2, peak: .8, echo: [.083, .3] }) },
  crack: () => { const f = filter(), a = slide(320, 120, .02), c = tin(520, CAN, .04); return make(.26, (t, n) => f(n(), 1300, .8).band * (fall(t, .02) + (t > .05 ? fall(t - .05, .02) : 0)) * 2 + a(t) * fall(t, .04) + c(t) * .4, { drive: 1.8, peak: .62 }) },
  wall: () => { const c = tin(1900, CAN, .012), f = filter(); return make(.05, (t, n) => c(t) * .6 + f(n(), 3200, 1).band * fall(t, .007), { peak: .28 }) },
  bounce: () => { const c = tin(1420, CAN, .05); return make(.16, (t) => c(t), { peak: .36 }) },
  clang: () => { const c = tin(520, CAN, .1); return make(.32, (t, n) => c(t) + n() * fall(t, .004), { drive: 1.7, peak: .55 }) },
  // what I did, what was done to me
  hit: () => { const c = tin(1720, CAN, .026), a = slide(1000, 420, .01); return make(.09, (t, n) => c(t) * .8 + a(t) * fall(t, .014) + n() * fall(t, .003), { drive: 1.4, peak: .58 }) },
  hurt: () => { const c = tin(236, CAN, .07), f = filter(), a = slide(200, 58, .03); return make(.24, (t, n) => c(t) * .9 + a(t) * fall(t, .06) * 1.2 + f(n(), 1000, .8).band * fall(t, .025), { drive: 2, peak: .78 }) },
  beat: () => { const v = [659, 880, 1319].map((h) => tin(h, [1, 2, 3.01], .2)), k = slide(200, 46, .035); return make(.8, (t) => k(t) * fall(t, .1) * 1.5 + v.reduce((s, o, i) => s + (t > i * .07 ? o(t - i * .07) * .7 : 0), 0), { drive: 1.5, peak: .82, echo: [.16, .22] }) },
  beaten: () => { const s = saw(1), f = filter(), c = tin(180, CAN, .16); return make(.95, (t) => { const hz = 46 + 290 * exp(-t / .3); return f(s(hz * (1 + .03 * sin(TAU * 13 * t))), 300 + 1500 * fall(t, .3), 1.4).low * fall(t - .4, .16) * min(1, 1.6 - t) + c(t) * .8 }, { drive: 1.5, peak: .7 }) },
  // moving
  jump: () => { const a = slide(210, 430, .05), c = tin(700, CAN, .015); return make(.13, (t) => a(t) * rise(t, .004) * fall(t, .04) + c(t) * .2, { peak: .32 }) },
  land: () => { const c = tin(300, CAN, .025), a = slide(170, 62, .02); return make(.13, (t, n) => a(t) * fall(t, .035) + c(t) * .3 + n() * fall(t, .005) * .3, { peak: .5 }) },
  pad: () => { const o = tone(1); return make(.42, (t) => o((170 + 620 * (1 - fall(t, .1))) * (1 + .05 * sin(TAU * 24 * t))) * rise(t, .004) * fall(t, .13), { drive: 1.6, peak: .6 }) },
  dash: () => { const f = filter(), a = slide(520, 130, .06); return make(.26, (t, n) => f(n(), 900 + 5200 * sin(min(1, t / .15) * Math.PI), 1.7).band * rise(t, .008) * fall(t - .04, .05) + a(t) * fall(t, .04) * .5, { drive: 1.5, peak: .62 }) },
  dodge: () => { const a = tin(2093, GLASS, .09), z = slide(1200, 2900, .04); return make(.24, (t) => a(t) * .7 + z(t) * fall(t, .05) * .5, { peak: .5 }) },
  jet: () => { const f = filter(), g = filter(), n0 = dice(9), n = floor(RATE * .9), w = floor(RATE * .15), raw = new Float32Array(n + w); for (let i = 0; i < n + w; i++) { const x = n0(); raw[i] = f(x, 520, 1.1).low * 1.6 + g(x, 1700, 1.4).band * .35 } const out = new Float32Array(n); for (let i = 0; i < n; i++) { const m = i < w ? i / w : 1; out[i] = (raw[i] * Math.sqrt(m) + (i < w ? raw[n + i] * Math.sqrt(1 - m) : 0)) * .55 } return out },
  dip: () => { const f = filter(), g = filter(), a = slide(300, 70, .06); return make(.8, (t, n) => { const x = n(); return f(x, 5200, .8).high * fall(t, .22) * .7 + g(x, 500 + 900 * fall(t, .1), 1).low * fall(t, .12) * 1.6 + a(t) * fall(t, .08) }, { drive: 1.8, peak: .8 }) },
  boil: () => { const f = filter(), n0 = dice(21), n = floor(RATE * 2.4), w = floor(RATE * .4), raw = new Float32Array(n + w); let b = 0, p = 0, hz = 80; for (let i = 0; i < n + w; i++) { const x = n0(); if (n0() > .9994) { b = 1; hz = 70 + 90 * abs(n0()); p = 0 } b *= .9988; p += hz * (1 + b) / RATE; raw[i] = f(x, 150, .9).low * 2.4 + sin(TAU * p) * b * .5 } const out = new Float32Array(n); let top = 0; for (let i = 0; i < n; i++) { const m = i < w ? i / w : 1; out[i] = tanh((raw[i] * Math.sqrt(m) + (i < w ? raw[n + i] * Math.sqrt(1 - m) : 0)) * 1.4); top = max(top, abs(out[i])) } for (let i = 0; i < n; i++) out[i] *= .8 / top; return out },
  // things and parts
  bolt: () => { const notes = [392, 494, 587, 784].map((h) => tin(h, [1, 2, 3.01], .2)), k = tin(240, CAN, .06), f = filter(); return make(.95, (t, n) => k(t) + f(n(), 2600, 1.4).band * (fall(t, .012) + (t > .07 ? fall(t - .07, .012) : 0)) + notes.reduce((s, o, i) => s + (t > .1 + i * .055 ? o(t - .1 - i * .055) * .55 : 0), 0), { drive: 1.5, peak: .84, echo: [.11, .24] }) },
  offer: () => { const a = tin(988, [1, 2, 3], .1), b = tin(1319, [1, 2, 3], .12); return make(.36, (t) => a(t) * .8 + (t > .08 ? b(t - .08) : 0), { peak: .5 }) },
  gun: () => { const a = tin(520, CAN, .03), b = tin(760, CAN, .045), f = filter(); return make(.28, (t, n) => a(t) + (t > .09 ? b(t - .09) * 1.2 : 0) + f(n(), 2800, 1.2).band * (fall(t, .01) + (t > .09 ? fall(t - .09, .014) : 0)), { drive: 1.5, peak: .66 }) },
  oil: () => { const o = tone(1); return make(.42, (t) => { const k = t % .13; return o(240 + 300 * k / .13 + 160 * floor(t / .13)) * rise(k, .01) * fall(k, .05) }, { drive: 1.4, peak: .6 }) },
  plate: () => { const a = tin(196, CAN, .09), b = slide(150, 50, .03); return make(.34, (t, n) => a(t) + b(t) * fall(t, .06) + n() * fall(t, .006), { drive: 2, peak: .7 }) },
  zap: () => { const s = saw(1), f = filter(); return make(.14, (t, n) => f(s(900 + 1400 * n()), 3000, 1.4).band * fall(t, .04) + n() * fall(t, .008), { peak: .42 }) },
  stamp: () => { const o = tone(1), c = tin(420, CAN, .06); return make(.3, (t) => o(240 + 520 * (1 - fall(t, .06))) * fall(t, .08) + c(t) * .7, { drive: 1.6, peak: .66 }) },
  ready: () => { const a = tone(988); return make(.1, (t) => a() * rise(t, .003) * fall(t, .025), { peak: .22 }) },
  empty: () => { const c = tin(820, CAN, .014); return make(.12, (t) => c(t) + (t > .05 ? c(t - .05) * .6 : 0), { peak: .4 }) },
  spawn: () => { const a = slide(180, 880, .12), c = tin(660, CAN, .08); return make(.4, (t) => a(t) * rise(t, .02) * fall(t - .12, .06) + (t > .16 ? c(t - .16) * .5 : 0), { drive: 1.3, peak: .48 }) },
  // the match
  count: () => { const a = tin(440, [1, 2, 3.01], .12); return make(.3, (t) => a(t), { drive: 1.6, peak: .6 }) },
  go: () => { const a = [392, 587, 784].map((h) => saw(h)), f = filter(), k = slide(180, 44, .04); return make(.9, (t) => f(a.reduce((s, o) => s + o(), 0) * .4, 700 + 5000 * fall(t, .18), 1.2).low * fall(t, .26) + k(t) * fall(t, .12) * 1.3, { drive: 1.9, peak: .82, echo: [.117, .25] }) },
  siren: () => { const s = saw(1), u = saw(1), f = filter(); return make(2.3, (t) => { const k = abs(((t / .575) % 2) - 1), hz = 294 * (1.5 - .5 * k); return f((s(hz) + u(hz * 1.008)) * .5, 900 + 900 * (1 - k), 1.5).low * rise(t, .05) * fall(t - 1.7, .16) }, { drive: 1.7, peak: .62, echo: [.21, .3] }) },
  last: () => { const g = tin(98, [1, 2.02, 2.98, 4.1], .8), k = slide(120, 32, .08); return make(1.9, (t) => g(t) + k(t) * fall(t, .2), { drive: 1.9, peak: .85, echo: [.24, .35] }) },
  crown: () => tune([[0, 659], [.08, 880], [.16, 1319]], .7),
  surge: () => { const f = filter(), n = dice(21); return make(2.4, (t) => f(n(), 130 + 260 * Math.min(1, t / 1.6), 1.2).low * Math.sin(Math.min(1, t / 2.4) * Math.PI), { peak: .6 }) },
  spare: () => tune([[0, 784], [.09, 988], [.18, 1319], [.3, 1568]], 1),
  won: () => tune([[0, 523], [.12, 659], [.24, 784], [.4, 1047], [.4, 784], [.4, 659], [.62, 1175], [.8, 1047]], 2.4),
  lost: () => tune([[0, 392], [.2, 370], [.4, 330], [.65, 262], [.65, 196]], 2),
  tap: () => { const a = slide(700, 380, .012); return make(.07, (t) => a(t) * fall(t, .018), { peak: .36 }) },
}
function tune(notes, len) {
  const v = notes.map(([at, hz]) => [at, saw(hz), saw(hz * 1.006), tin(hz * 2, [1, 2.01], .2)]), f = filter()
  return make(len, (t) => f(v.reduce((s, [at, a, b, c]) => s + (t > at ? (a() + b()) * .35 * rise(t - at, .008) * fall(t - at, at > .4 ? .55 : .16) + c(t - at) * .35 : 0), 0), 2600, .9).low, { drive: 1.3, peak: .72, echo: [.18, .28] })
}

// The music: four parts of eight bars that always run together. The match brings them in one by one.
// A lurching workshop march in G minor: hammers on the beat, a bass that walks up stairs.
export const BEAT = 60 / 138, BARS = 8, LOOP = BEAT * 4 * BARS
export const PARTS = ['drums', 'bass', 'keys', 'lead']
const CHORDS = [[31, 58, 62, 67], [31, 58, 62, 67], [34, 58, 62, 65], [29, 57, 60, 65], [31, 58, 62, 67], [36, 60, 63, 67], [27, 58, 63, 67], [38, 57, 60, 66]]
const WALK = [0, 0, 12, 0, 3, 5, 6, 7], LEAD = [[7, 0, 10, 12, 0, 10, 7, 0], [5, 0, 7, 5, 3, 0, 0, 0], [3, 5, 7, 0, 10, 0, 7, 0], [5, 0, 0, 3, 0, 5, 7, 0]]
const hz = (m) => 440 * 2 ** ((m - 69) / 12)
export function* part(name) {
  const n = floor(LOOP * RATE), out = new Float32Array(n), step = BEAT / 4
  // A note that runs over the end is added to the start, so the loop has no seam.
  const lay = (at, seconds, gain, fn) => { const from = floor(at * RATE), len = floor(seconds * RATE), fade = floor(.004 * RATE); for (let i = 0; i < len; i++) out[(from + i) % n] += fn(i / RATE) * gain * min(1, (len - i) / fade) }
  for (let bar = 0; bar < BARS; bar++) {
    const chord = CHORDS[bar], at = (s) => (bar * 16 + s) * step
    if (name === 'drums') {
      for (const s of bar % 4 === 3 ? [0, 3, 8, 10, 13] : [0, 7, 8, 10]) { const a = slide(150, 42, .032); lay(at(s), .24, .9, (t) => a(t) * fall(t, .1)) }
      for (const s of [4, 12]) { const r = dice(bar * 9 + s + 3), f = filter(), c = tin(310, CAN, .07); lay(at(s), .24, .55, (t) => f(r(), 1700, .8).band * fall(t, .055) * 1.3 + c(t) * .7) } // a hammer on sheet metal
      for (let s = 0; s < 16; s += 2) { const c = tin(s % 4 ? 2600 : 1900, CAN, .012); lay(at(s) + (s % 4 ? step * .22 : 0), .06, s % 4 ? .24 : .14, (t) => c(t)) }
      if (bar === 7) for (let s = 10; s < 16; s++) { const c = tin(180 + s * 22, CAN, .07); lay(at(s), .16, .34, (t) => c(t)) }
    } else if (name === 'bass') {
      for (let i = 0; i < 8; i++) { const m = chord[0] + WALK[i], a = saw(hz(m)), b = tone(hz(m)), f = filter(); lay(at(i * 2), step * 1.6, .5, (t) => (f(a(), 160 + 1300 * fall(t, .05), 1.8).low + b() * .7) * rise(t, .004) * fall(t - step * .9, .05)) }
    } else if (name === 'keys') {
      for (const s of [2, 6, 10, 14]) for (const k of chord.slice(1)) { const a = saw(hz(k)), f = filter(); lay(at(s), step * 1.4, .13, (t) => f(a(), 500 + 2400 * fall(t, .05), 1.2).low * rise(t, .004) * fall(t, .07)) }
      if (bar % 2 === 0) for (const k of chord.slice(1)) { const c = tin(hz(k + 12), [1, 2.01, 3.99], .5); lay(at(0), 1.2, .1, (t) => c(t)) }
    } else {
      const line = LEAD[bar % 4]
      for (let i = 0; i < 8; i++) if (line[i] || i === 0) { const k = 67 + line[i] + (bar > 3 ? 0 : -12) + 12, a = saw(hz(k)), b = saw(hz(k) * 1.008), f = filter(); lay(at(i * 2), step * 2.2, .19, (t) => f((a() + b()) * .5, 700 + 3600 * fall(t, .07), 1.6).low * rise(t, .004) * fall(t, .12)) }
    }
    yield
  }
  let top = 0
  for (let i = 0; i < n; i++) { out[i] = tanh(out[i] * 1.2); top = max(top, abs(out[i])) }
  for (let i = 0; i < n; i++) out[i] *= .7 / top
  return out
}
