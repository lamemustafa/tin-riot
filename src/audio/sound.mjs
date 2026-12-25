import { VOICES, PARTS, part, RATE, LOOP } from './voices.mjs'
// Plays the voices. Nothing starts before the first tap, because phones do not allow it.
const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
const later = () => new Promise((r) => setTimeout(r, 0))
const GAIN = { off: [0, 0, 0, 0], menu: [0, .35, .75, 0], play: [.8, .75, .4, 0], hot: [.9, .85, .55, .5], over: [0, .2, .6, 0] }

export function createSound({ on = true, music = true } = {}) {
  let ctx, out, tune, jet, pace = 1, mood = 'off', live = 0, run = 0, lastScrap = -9
  const buffers = new Map(), last = new Map(), parts = []
  const buffer = (data) => { const b = ctx.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); return b }
  async function load() {
    for (const [k, f] of Object.entries(VOICES)) { const t = performance.now(); buffers.set(k, buffer(f())); if (performance.now() - t > 4) await later() }
    jet = { gain: ctx.createGain(), node: ctx.createBufferSource() }
    jet.node.buffer = buffers.get('jet'); jet.node.loop = true; jet.gain.gain.value = 0; jet.node.connect(jet.gain).connect(out); jet.node.start()
    const made = []
    for (const p of PARTS) { const g = part(p); let r; for (;;) { r = g.next(); if (r.done) break; await later() } made.push(buffer(r.value)) }
    const at = ctx.currentTime + .1
    made.forEach((b, i) => { const node = ctx.createBufferSource(), gain = ctx.createGain(); node.buffer = b; node.loop = true; node.loopEnd = LOOP; gain.gain.value = 0; node.connect(gain).connect(tune); node.start(at); parts[i] = { node, gain } })
    blend(1.2)
  }
  const blend = (s = .6) => parts.forEach((p, i) => { p.gain.gain.setTargetAtTime(GAIN[mood][i], ctx.currentTime, s / 3); p.node.playbackRate.setTargetAtTime(pace, ctx.currentTime, .15) })
  function unlock() {
    if (!Audio) return
    if (!ctx) {
      ctx = new Audio({ latencyHint: 'interactive' })
      const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.attack.value = .002; press.release.value = .12
      out = ctx.createGain(); out.gain.value = on ? .85 : 0; tune = ctx.createGain(); tune.gain.value = music ? .3 : 0
      tune.connect(out); out.connect(press); press.connect(ctx.destination)
      load()
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  }
  function play(name, { gain = 1, rate = 1, pan = 0, gap = .028 } = {}) {
    const b = buffers.get(name); if (!b || !on || gain < .02 || live > 26 || ctx.state !== 'running') return
    const now = ctx.currentTime; if (now - (last.get(name) ?? -1) < gap) return
    last.set(name, now); live++
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.playbackRate.value = rate; g.gain.value = gain
    n.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, pan)); g.connect(p).connect(out) } else g.connect(out)
    n.onended = () => { live--; g.disconnect() }; n.start()
  }
  const wobble = (n = .07) => 1 + (Math.random() - .5) * 2 * n
  // What a player hears for each thing that happens. My own things are loud and dry; far things are quiet and to the side.
  function events(world, list, me, cam) {
    if (!ctx) return
    const of = (id) => world.fighters.find((f) => f.id === id)
    const far = (x, y) => { const d = Math.hypot(x - cam.x, y - cam.y); return { gain: Math.max(0, 1 - d / 1250) ** 2, pan: (x - cam.x) / 620 } }
    const there = (name, x, y, g = 1, rate = wobble()) => { const f = far(x, y); play(name, { gain: f.gain * g, pan: f.pan, rate }) }
    for (const e of list) {
      const mine = e.id === me, f = e.x === undefined && e.id !== undefined ? of(e.id) : e, x = f?.x ?? cam.x, y = f?.y ?? cam.y
      switch (e.k) {
        case 'fire': there(e.gun, x, y, mine ? 1 : .55, wobble(.05) * (1 - (e.level || 0) * .05)); if (mine && e.level === 2) play('bounce', { gain: .25, rate: .7 }); break
        case 'burst': there('burst', x, y, .5 + Math.min(.5, e.r / 220), wobble(.08) * (e.r < 80 ? 1.35 : 1)); break
        case 'wall': there('wall', x, y, .7, wobble(.2)); break
        case 'bounce': there(e.gun === 'bomb' || e.gun === 'kettle' ? 'clunk' : 'bounce', x, y, .7, wobble(.1)); break
        case 'ping': there('bounce', x, y, .8, 1.4); break
        case 'hit': { const t = of(e.id); if (mine) play('hurt', { gain: Math.min(1, .45 + e.n / 50), rate: wobble(.08), gap: .05 }); else if (e.by === me) play('hit', { gain: Math.min(1, .5 + e.n / 60), rate: 1 + (1 - Math.max(0, t?.hp ?? 0) / 100) * .7, gap: .035 }); else there('hit', x, y, .3); break }
        case 'beat': there('crash', x, y, e.by === me || mine ? 1 : .55); if (mine) play('beaten'); else if (e.by === me) play('beat', { rate: 1 + Math.min(5, (e.streak || 1) - 1) * .12 }); break
        case 'hop': there('hop', x, y, mine ? 1 : .3); break
        case 'land': if (e.v > 260) there('land', x, y, Math.min(1, e.v / 780) * (mine ? 1 : .4)); break
        case 'pad': there('pad', x, y, mine ? .9 : .4, wobble(.03)); break
        case 'dash': there('dash', x, y, mine ? 1 : .4); break
        case 'throw': there('throw', x, y, mine ? 1 : .4); break
        case 'plate': there('plate', x, y, 1, 1 + (3 - e.left) * .08); break
        case 'mirror': there('back', x, y, 1); break
        case 'take': if (e.kind === 'power') there(e.type, x, y, mine ? 1 : .35, 1); else there(e.kind === 'gun' ? 'gun' : 'oil', x, y, mine ? 1 : .25, 1); break
        case 'scrap': if (mine) { const t = ctx.currentTime; run = t - lastScrap < 1.4 ? Math.min(run + 1, 9) : 0; lastScrap = t; play('scrap', { rate: 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][run] / 12) * .8, gap: .01 }) } break
        case 'grow': there('grow', x, y, mine ? 1 : .2, 1); break
        case 'spent': if (mine) play('spent'); break
        case 'rearm': if (mine) play('ready'); break
        case 'empty': if (mine) play('empty'); break
        case 'stock': play('stock', { gain: .6 }); break
        case 'spawn': there('spawn', x, y, mine ? 1 : .25); break
        case 'bounty': if (e.id !== null) play('bounty', { rate: mine ? 1.26 : 1, gain: mine ? 1 : .6 }); break
        case 'count': play('count', { rate: e.n === 1 ? 1.12 : 1 }); break
        case 'last': play('tick', { rate: 1 + (10 - e.n) * .05 }); break
        case 'go': case 'overdrive': play(e.k); break
      }
    }
  }
  return {
    unlock, play, events,
    thrust(level, tired = 0) { if (!jet) return; jet.gain.gain.setTargetAtTime(on ? level * .34 : 0, ctx.currentTime, .035); jet.node.playbackRate.setTargetAtTime(.85 + level * .35 - tired * .25, ctx.currentTime, .06) },
    mood(m, p = 1) { if (m === mood && p === pace) return; mood = m; pace = p; if (parts.length === 4) blend() },
    set(a, b) { on = a; music = b; if (ctx) { out.gain.setTargetAtTime(on ? .85 : 0, ctx.currentTime, .02); tune.gain.setTargetAtTime(music ? .3 : 0, ctx.currentTime, .05) } },
    rest(yes) { if (ctx) (yes ? ctx.suspend() : ctx.resume()).catch(() => {}) },
    get state() { return { ctx: ctx?.state, voices: buffers.size, parts: parts.length, live } },
  }
}
