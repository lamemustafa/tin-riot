import { RULES, STEP, TWIST_IDS } from './sim/config.mjs'
import { clear, heap } from './sim/heap.mjs'
import { fighter, foes, standings, up } from './sim/world.mjs'
import { createScene } from './render/scene.mjs'
import { createSound } from './audio/sound.mjs'
import { createStage } from './ui/stage.mjs'
import { createInput } from './ui/input.mjs'
import { createHud } from './ui/hud.mjs'
import { coat, createMenu } from './ui/menu.mjs'
import { createCoach } from './ui/coach.mjs'
import { daySeed, record, save, saved, today, twistOf } from './ui/save.mjs'
import { lineup } from './game/lineup.mjs'
import { createLocal } from './game/local.mjs'
import { RANK, createTally } from './game/tally.mjs'
import { createTogether } from './game/together.mjs'

const $ = (id) => document.getElementById(id), hudBox = $('hud'), stop = $('stop'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
await Promise.race([document.fonts.load('20px Lilita').catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
const stage = createStage($('stage'), { upright: () => saved.upright })
let scene
try { scene = createScene($('view'), { calm: saved.calm || still }) } catch (e) { $('wait').innerHTML = '<b>Tin Riot</b><p>This browser cannot draw the game. Try a newer one.</p>'; throw e }
const sound = createSound({ on: saved.sound, music: saved.music })
const input = createInput($('pad'), { at: stage.at, own: saved, keep: () => save(), nearest, onKey: (e) => { if (e.code === 'Escape' && mode === 'match') menu.screen === 'setup' || menu.screen === 'arrange' ? menu.pause(!match.solo, counts()) : paused || menu.screen === 'pause' ? resume() : pause(); if (e.code === 'Enter' && menu.screen === 'over' && mode === 'over') go.again() } })
const hud = createHud(hudBox, input)

// mode: home (bots fight behind the menu), match, over
let mode = 'home', match, tally, coach = null, kind = 'riot', day = null, paused = false, spare = 0, last = 0, freeze = 0, slow = 0, slowTo = 1, ending = 0, result = null, typing = 0, hush = 0, watch = 'a', watchFor = 0, fit = true, hadOffer = 0, mate = null
const people = () => [{ name: saved.name || 'You', look: saved.look, color: coat() }]
const seed = () => (Math.random() * 1e9) | 0

function nearest() {
  const w = match.world, f = match.mine; if (!f || !up(f)) return null
  let best = null, far = 640
  for (const e of w.fighters) if (up(e) && foes(e, f)) { const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < far && clear(heap(w.map), f.x, f.y, e.x, e.y)) { far = d; best = [(e.x - f.x) / d, (e.y - f.y) / d] } }
  return best
}
// Behind the menus ten bots fight. `quiet` leaves the menu to whoever called.
function home(quiet = false) {
  mode = 'home'; match?.stop(); match = createLocal({ players: lineup([]), seed: seed(), heat: 5, me: null })
  watch = 'a'; watchFor = 9; scene.reset(match.world, null); clearFor(false); if (!quiet) menu.home(); sound.mood('menu')
}
function clearFor(on) {
  stage.light(on)
  paused = false; spare = freeze = slow = ending = 0; hudBox.classList.toggle('on', on); stop.classList.toggle('on', on); input.arrange(false); input.active(on); coach = null; mate = null; sound.thrust(0); sound.heat(0)
}
// Starts any match: { world, me, tick, stop, solo, mine }
function begin(next) {
  if (match !== next) match?.stop()
  if (!next.solo) ready()
  match = next; mode = 'match'; tally = createTally(match.me); hadOffer = 0
  scene.reset(match.world, match.me); hud.reset(match.world, match.me); menu.hide(); clearFor(true); sound.mood('play')
  hudBox.classList.toggle('lefty', !!saved.lefty && input.mode === 'touch'); hudBox.classList.toggle('crews', match.world.crews)
  if (saved.taught < 2) coach = createCoach(saved.taught, input.mode === 'touch')
  if (input.mode === 'touch') stage.fill()
}
function solo() {
  kind = saved.mode; day = kind === 'daily' ? today() : null
  const s = day ? daySeed(day) : seed(), crews = kind === 'crews'
  // An odd rule: always in Today, and now and then once somebody knows the usual ones
  const twist = day ? twistOf(day) : saved.matches >= 4 && Math.random() < 0.34 ? TWIST_IDS[Math.floor(Math.random() * TWIST_IDS.length)] : null
  begin(createLocal({ players: lineup(people(), { crews }), seed: s, heat: day ? 3 : !saved.taught ? 0 : crews ? saved.heatCrews : saved.heat, crews, twist }))
}
function pause() { if (mode !== 'match' || ending) return; paused = match.solo; stage.light(false); input.active(false); menu.pause(!match.solo, counts()); if (paused) { sound.thrust(0); sound.heat(0); sound.mood('menu') } }
function resume() { paused = false; stage.light(true); menu.hide(); input.active(!match.mine?.out); last = performance.now() }
// The last screen, drawn again when a friend asks for another match or leaves
function ended() { if (!match.solo) { result.wait = together.wait; result.note = together.wish; result.stay = together.stay } menu.over(result) }
function finish() {
  mode = 'over'; mate = null; const r = tally.result(match.world)
  if (match.solo) { Object.assign(r, record(saved, r, { daily: day })); r.daily = !!day }
  if (coach) saved.taught++
  save(); stage.light(false); hudBox.classList.remove('on'); stop.classList.remove('on'); input.arrange(false); input.active(false); coach = null; ending = 0; sound.thrust(0); sound.heat(0)
  watch = match.mine.lastBy && up(fighter(match.world, match.mine.lastBy)) ? match.mine.lastBy : null
  result = r; ended(); sound.mood('over'); if (!r.won) sound.play('lost', { gain: 0.8 })
}
// Out, but my crew is not: stay and watch, because they can still win it for all of us.
const crewOf = () => { const f = match.mine, w = match.world; return f && w.crews ? w.fighters.filter((q) => q.team === f.team && !q.out) : [] }
const together = createTogether({
  room: (v) => { if (mode !== 'home') home(true); menu.room(v) }, begin, screen: () => menu.screen, playing: () => mode === 'match', end: () => home(true),
  note: (big, small) => { if (mode === 'match') hud.announce(big, small, '', 2, 4) }, refresh: () => { if (mode === 'over' && !match.solo) ended() },
}, () => ({ name: saved.name, look: saved.look, color: coat(), heat: saved.heat, heatCrews: saved.heatCrews }))
// Walking out of Today is still your try for the day.
function counts() { return mode === 'match' && match.solo && !!day && match.world.phase !== 'count' && saved.daily?.day !== day }
function forfeit() { if (counts()) { record(saved, { ...tally.result(match.world), won: false, place: Math.max(2, match.world.fighters.filter((f) => !f.out).length) }, { daily: day }); save() } }
const leave = () => { forfeit(); together.close(); home() }
function set(k) {
  if (k === 'calm') scene.calmer(saved.calm || still); else if (k === 'upright') { stage.fit(); if (document.fullscreenElement) stage.fill() } else if (k === 'buzz') { if (saved.buzz) navigator.vibrate?.(20) } else input.layout()
}
async function tell() {
  const d = saved.daily; if (!d || globalThis.riotAlone) return
  const text = `Tin Riot, tower of ${d.day}: ${RANK(d.place)} of ${RULES.robots}, ${d.kos} beaten${saved.days > 1 ? `, ${saved.days} days in a row` : ''}. Same tower for you:`, url = location.origin + location.pathname
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Tin Riot', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); const b = document.querySelector('[data-do="tell"]'); if (b) b.textContent = 'Copied' } } catch {}
}
const go = {
  screen: stage.toggle, tap: () => { sound.unlock(); sound.play('tap', { gain: 0.5 }) }, sound: () => sound.set(saved.sound, saved.music), set, tell,
  setup: () => { input.arrange(false); menu.setup(menu.screen === 'home' || menu.screen === 'pause' ? menu.screen : null) }, arrange: () => { menu.arrange(); input.arrange(true) }, reset: () => { save({ dash: null, plate: null }); input.layout() },
  done: () => { save(); menu.from === 'pause' ? menu.pause(!match.solo, counts()) : menu.home() },
  play: solo, again: () => match.again ? match.again() : solo(), home: leave, leave, resume, look: () => together.changed(), named: () => { clearTimeout(typing); typing = setTimeout(together.changed, 500) },
  friend: () => together.create(), share: () => together.share(), sides: (v) => together.sides(v), start: () => together.start(), retry: () => together.retry(),
}
const menu = createMenu($('menu'), go)
stop.addEventListener('click', pause)
$('stage').addEventListener('reorient', () => input.release())
$('stage').addEventListener('refit', () => { fit = true })
document.addEventListener('visibilitychange', () => { together.seen(!document.hidden); behind(document.hidden && mode !== 'home' && !match.solo); if (document.hidden) { if (mode === 'match' && match.solo) pause(); sound.rest(true) } else { sound.rest(false); last = performance.now() } })
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => sound.unlock(), { capture: true })

// A shared match keeps running when its tab is behind another one. (Phones stop it anyway; then the friend is told.)
let ticker = null, ticked = 0
function ready() { try { ticker ||= new Worker('tick.js'); ticker.onmessage = () => { const now = performance.now(); if (document.hidden) advance(Math.min(0.1, (now - ticked) / 1000), true); ticked = now } } catch {} }
function behind(on) { ticked = performance.now(); ticker?.postMessage(on) }
addEventListener('hashchange', () => { if (location.hash.slice(1) !== together.code || !together.open) together.arrive(location.hash) })

const buzz = (v) => { if (saved.buzz && input.mode === 'touch') navigator.vibrate?.(v) }
function heard(list) {
  const w = match.world, me = match.me
  scene.after(w, list); sound.events(w, list, me, scene.cam)
  if (mode === 'over' && !match.solo && list.some((e) => e.k === 'over' || e.k === 'beat' && !e.back)) ended()
  if (mode !== 'match') return
  hud.events(w, list); tally.events(w, list)
  for (const e of list) {
    if (e.k === 'beat' && e.by === me && e.id !== me) { if (match.solo) freeze = 0.075; buzz([18, 40, 26]) }
    if (e.k === 'beat' && e.id === me) { buzz(60); if (match.solo) { slow = 0.5; slowTo = 0.35 } }
    if (e.k === 'hit' && e.by === me && e.id !== me && e.n >= 40 && match.solo) freeze = Math.max(freeze, 0.04)
    if (e.k === 'hit' && e.id === me) buzz(e.n > 25 ? 28 : 10)
    if (e.k === 'bolt' && e.id === me) buzz(16)
    if (e.k === 'spare' && e.id === me) { buzz([20, 50, 20, 50, 40]); sound.play('spare') }
    if (e.k === 'over' && !ending) { const won = w.crews ? e.team === fighter(w, me)?.team : e.id === me; if (won) scene.party(w, w.crews ? null : me); ending = 2.1; slow = 1; slowTo = 0.3; hud.announce(won ? (w.crews ? 'Your crew stands!' : 'Last one standing!') : 'Over!', '', 'gold', 2, 9); input.active(false); stop.classList.remove('on') }
  }
  // Out for good: watch the crew, or see the last screen. Asked every step, so a lost message cannot leave anybody standing.
  if (match.mine?.out && !mate && !ending && w.phase !== 'over') { input.active(false); if (crewOf().length) { mate = crewOf()[0].id; hud.announce('Your crew fights on', 'If they win, you win', '', 2.2, 4) } else { ending = match.solo ? 1.5 : 1.2; stop.classList.remove('on') } }
  if (mate && !ending && w.phase !== 'over') { const crew = crewOf(); if (!crew.length) { ending = 1.4; stop.classList.remove('on') } else if (!crew.find((q) => q.id === mate)) mate = crew[0].id }
  const offer = w.offers.find((o) => o.to === me && o.set); if (offer && offer.id !== hadOffer) { hadOffer = offer.id; sound.play('offer') }
}
// If pictures come too slowly, draw fewer dots. If that does not help, the phone is limiting us, so put them back.
const pace = { list: [], tried: 0, before: 0 }
function steady(ms) {
  if (ms > 200) return
  pace.list.push(ms); if (pace.list.length < 90) return
  const m = pace.list.sort((a, b) => a - b)[54]; pace.list = []
  if (pace.tried >= 0 && m > 20 && scene.sharp > 0.45) { if (pace.tried === 2 && m > pace.before * 0.93) { scene.soften(1); pace.tried = -1; return } if (!pace.tried) pace.before = m; pace.tried++; scene.soften(scene.sharp * 0.8) }
}
function frame(now) {
  requestAnimationFrame(frame)
  if (paused && !fit || mode === 'home' && !fit && now - last < 32) return
  const ms = now - last; last = now
  advance(Math.min(0.1, ms / 1000))
  if (!paused && mode === 'match') steady(ms)
}
const eye = () => mode === 'home' ? watch : mode === 'over' ? watch : mate || match.me
function advance(real, unseen = false) {
  const w = match.world, sizing = fit; fit = false
  if (paused) { scene.draw(w, spare / STEP, 0, { watch: match.me, fit: sizing }); return }
  let rate = 1
  if (match.solo && freeze > 0) { freeze -= real; rate = 0 } else if (match.solo && mate && !ending) rate = 2; else if (match.solo && slow > 0) { slow -= real; rate = slowTo }
  spare += real * rate
  let turns = 0, o = null
  while (spare >= STEP && turns++ < 7) {
    spare -= STEP; o = null
    if (mode === 'match' && match.mine) { o = input.read(STEP, scene.toScreen(match.mine.x, match.mine.y)); if (mate) hud.say(`Watching <b>${fighter(w, mate)?.name.replace(/[<&]/g, '')}</b>`); else if (coach) hud.say(coach.read(w, match.mine, o, STEP)); else hud.say('') }
    scene.before(w); heard(match.tick(o))
  }
  if (turns >= 7) spare = 0
  if (mode !== 'match') {
    watchFor -= real; const f = fighter(w, watch)
    if (!f || !up(f) || mode === 'home' && watchFor < 0) { const alive = w.fighters.filter(up); if (alive.length) { watchFor = 9; watch = alive[(alive.indexOf(f) + 1 + alive.length) % alive.length].id } }
    if (mode === 'home' && w.phase === 'over' && (hush -= real) < -2) { hush = 0; return home(menu.screen !== 'home') }
  } else {
    if (match.silent > 75 && !ending && (hush -= real) < 0) { hush = 2; hud.announce('Waiting for the other phone', '', '', 1.9, 1) }
    hudBox.classList.toggle('watching', !!mate); hud.update(w, real); const f = match.mine
    sound.thrust(f && up(f) && w.phase === 'play' && f.jet ? 1 : 0, f ? 1 - f.fuel : 0)
    sound.heat(f && w.phase === 'play' ? Math.max(0, 1 - Math.max(0, w.melt - f.y - 60) / 420) : 0)
    if (w.phase === 'play') { const few = standings(w).filter((q) => !q.out).length; sound.mood(w.surge >= RULES.rebuilt ? 'hot' : 'play', few <= 3 ? 1.06 : 1) }
    if (ending > 0) { ending -= real; if (ending <= 0) finish() }
  }
  if (!unseen) scene.draw(w, spare / STEP, real * (rate || 0.02), { aim: mode === 'match' && (input.aiming || input.mode === 'keys'), watch: eye(), marks: mode === 'match', fit: sizing })
}
home(); together.arrive(location.hash); last = performance.now(); requestAnimationFrame(frame)
setTimeout(() => { $('wait').classList.add('gone'); setTimeout(() => $('wait').remove(), 500) }, 60)
// Opens without a connection next time. Not while developing, where an old copy would only confuse.
if (location.protocol === 'https:' || new URLSearchParams(location.search).has('offline')) try { navigator.serviceWorker?.register('offline.js').catch(() => {}) } catch {}
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost' || new URLSearchParams(location.search).has('look')) window.riot = { get match() { return match }, get mode() { return mode }, scene, input, stage, sound, saved, advance, menu, together, pace }
