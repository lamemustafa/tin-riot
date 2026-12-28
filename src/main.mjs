import { STEP, GUNS, RULES } from './sim/config.mjs'
import { MAPS, clear } from './sim/map.mjs'
import { fighter, foes, standings } from './sim/world.mjs'
import { createScene } from './render/scene.mjs'
import { LOOKS } from './render/paint.mjs'
import { createSound } from './audio/sound.mjs'
import { createStage } from './ui/stage.mjs'
import { createInput } from './ui/input.mjs'
import { createFaces } from './ui/face.mjs'
import { createHud } from './ui/hud.mjs'
import { createMenu } from './ui/menu.mjs'
import { saved, save, record, minutes } from './ui/save.mjs'
import { lineup } from './game/lineup.mjs'
import { createLocal } from './game/local.mjs'
import { createTally } from './game/tally.mjs'
import { createTogether } from './game/together.mjs'

const $ = (id) => document.getElementById(id), hudBox = $('hud'), stop = $('stop'), teach = $('teach'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
await Promise.race([document.fonts.load('20px Lilita').catch(() => {}), new Promise((r) => setTimeout(r, 1500))])
const stage = createStage($('stage'), { upright: () => saved.upright })
let scene
try { scene = createScene($('view'), { font: 'Lilita, system-ui', calm: saved.calm || still }) } catch (e) { $('wait').innerHTML = '<b>Tin Riot</b><p>This browser cannot draw the game. Try a newer one.</p>'; throw e }
const faces = createFaces(scene.atlas), sound = createSound({ on: saved.sound, music: saved.music })
const input = createInput($('pad'), { at: stage.at, own: saved, keep: () => save(), nearest, onKey: (e) => { if (e.code === 'Escape' && mode === 'match') menu.screen === 'setup' || menu.screen === 'arrange' ? menu.pause(!match.solo) : paused || menu.screen === 'pause' ? resume() : pause() } })
const hud = createHud(hudBox, faces, input)

// mode: home (bots fight behind the menu), match, over
let mode = 'home', match, tally, paused = false, spare = 0, last = 0, freeze = 0, slow = 0, slowTo = 1, ending = 0, result = null, typing = 0, hush = 0, watch = 'a', watchFor = 0, lesson = null, heatWas = 0
const people = () => [{ name: saved.name || 'You', look: saved.look }]
const seed = () => (Math.random() * 1e9) | 0

function nearest() {
  const w = match.world, f = match.mine; if (!f || f.dead > 0) return null
  let best = null, far = Math.max(420, Math.min(GUNS[f.gun].reach, 900))
  for (const e of w.fighters) if (e.dead <= 0 && foes(e, f)) { const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < far && clear(MAPS[w.map], f.x, f.y, e.x, e.y)) { far = d; best = [(e.x - f.x) / d, (e.y - f.y) / d] } }
  return best
}
// Behind the menus six bots fight. `quiet` leaves the menu to whoever called.
function home(quiet = false) {
  mode = 'home'; match?.stop(); match = createLocal({ players: lineup([{ name: LOOKS[saved.look].name, look: saved.look }], { seed: seed() }).map((p) => ({ ...p, bot: p.bot || 'rivet' })), seed: seed(), heat: 5, me: null })
  watch = 'a'; watchFor = 9; scene.reset(match.world, null); clearFor(false); if (!quiet) menu.home(); sound.mood('menu')
}
function clearFor(on) {
  stage.light(on)
  paused = false; spare = freeze = slow = ending = 0; hudBox.classList.toggle('on', on); stop.classList.toggle('on', on); input.active(on); teach.classList.remove('on'); lesson = null; sound.thrust(0)
}
// Starts any match: { world, me, tick, stop, solo, mine }
function begin(next) {
  if (match !== next) match?.stop()
  if (!next.solo) ready()
  match = next; mode = 'match'; tally = createTally(match.me); heatWas = saved.heat
  scene.reset(match.world, match.me); hud.reset(match.world, match.me); menu.hide(); clearFor(true); sound.mood('play')
  for (const b of [teach, hudBox]) b.classList.toggle('lefty', !!saved.lefty && input.mode === 'touch')
  if (!saved.taught) { lesson = { move: 0, fire: 0 }; const touch = input.mode === 'touch'; teach.innerHTML = touch ? '<div><i></i><b>Move</b>Push up to fly<br>Tap twice to dash</div><div class="r"><i></i><b>Aim</b>Push further to fire</div>' : '<div><b>W A S D</b>Hold W to fly. Shift dashes.</div><div class="r"><b>Mouse</b>Aim and click to fire. E throws a bomb.</div>'; teach.classList.add('on') }
  if (input.mode === 'touch') stage.fill()
}
const solo = () => begin(createLocal({ players: lineup(people(), { rivals: saved.rivals, seed: seed() }), seed: seed(), heat: saved.heat, time: minutes() * 60 }))
function pause() { if (mode !== 'match' || ending) return; paused = match.solo; stage.light(false); input.active(false); menu.pause(!match.solo); if (paused) { sound.thrust(0); sound.mood('menu') } }
function resume() { paused = false; stage.light(true); menu.hide(); input.active(true); last = performance.now() }
// The last screen, drawn again when a friend asks for another match or leaves
function ended() { if (!match.solo) { result.wait = together.wait; result.note = together.wish } menu.over(result) }
// Twice the points of the next robot means the rivals were too soft, so the heat goes up by two.
const runaway = (world) => { const [a, b] = standings(world); return a.points >= 8 && a.points >= b.points * 2 }
function finish() {
  mode = 'over'; const { beat, lost } = tally.byRival(match.world), r = tally.result(match.world)
  if (match.solo) r.change = record(saved, { place: r.place, of: r.of, beat, lost, easy: runaway(match.world) }).change
  r.rival = tally.result(match.world, saved.rivals).rival; save()
  clearFor(false); result = r; ended(); sound.mood('over')
}
const together = createTogether({
  room: (v) => { if (mode !== 'home') home(true); menu.room(v) }, begin, screen: () => menu.screen, playing: () => mode === 'match', end: () => home(true),
  note: (big, small) => { if (mode === 'match') hud.announce(big, small, '', 2, 4) }, refresh: () => { if (mode === 'over' && !match.solo) ended() },
}, () => ({ name: saved.name, look: saved.look, heat: saved.heat, minutes: minutes() }))
const leave = () => { together.close(); home() }
// One setting was changed
function set(k) {
  if (k === 'calm') scene.calmer(saved.calm || still); else if (k === 'upright') { stage.fit(); if (document.fullscreenElement) stage.fill() } else if (k === 'buzz') { if (saved.buzz) navigator.vibrate?.(20) } else if (k === 'minutes') together.changed(); else input.layout()
}
const menu = createMenu($('menu'), faces, {
  screen: stage.toggle,
  tap: () => { sound.unlock(); sound.play('tap', { gain: .5 }) }, sound: () => sound.set(saved.sound, saved.music), set,
  setup: () => { input.arrange(false); menu.setup(menu.screen === 'home' || menu.screen === 'pause' ? menu.screen : null) }, arrange: () => { menu.arrange(); input.arrange(true) }, reset: () => { save({ dash: null, bomb: null }); input.layout() },
  done: () => { save(); menu.from === 'pause' ? menu.pause(!match.solo) : menu.home() },
  play: solo, again: () => match.again ? match.again() : solo(), home: leave, leave, resume, look: () => together.changed(), named: () => { clearTimeout(typing); typing = setTimeout(together.changed, 500) },
  friend: () => together.create(), share: () => together.share(), sides: (v) => together.sides(v), start: () => together.start(), retry: () => together.retry(),
})
stop.addEventListener('click', pause)
$('stage').addEventListener('reorient', () => input.release())
let dirty = true
$('stage').addEventListener('refit', () => { dirty = true })
$('view').addEventListener('webglcontextrestored', () => { dirty = true })
document.addEventListener('visibilitychange', () => { together.seen(!document.hidden); behind(document.hidden && mode !== 'home' && !match.solo); if (document.hidden) { if (mode === 'match' && match.solo) pause(); sound.rest(true) } else { sound.rest(false); last = performance.now() } })
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => sound.unlock(), { capture: true })

// A shared match keeps running when its tab is behind another one. (Phones stop it anyway; then the friend is told.)
let ticker = null, ticked = 0
function ready() { try { ticker ||= new Worker('tick.js'); ticker.onmessage = () => { const now = performance.now(); if (document.hidden) advance(Math.min(.1, (now - ticked) / 1000), true); ticked = now } } catch {} }
function behind(on) { ticked = performance.now(); ticker?.postMessage(on) }
addEventListener('hashchange', () => { if (location.hash.slice(1) !== together.code || !together.open) together.arrive(location.hash) })

function lessons(o, dt) {
  if (!lesson || match.world.phase !== 'play') return
  if (o.my < -.3) lesson.move += dt; if (o.fire) lesson.fire += dt
  teach.firstChild?.classList.toggle('done', lesson.move > .5); teach.lastChild?.classList.toggle('done', lesson.fire > .5)
  if (lesson.move > .5 && lesson.fire > .5) { lesson = null; save({ taught: true }); setTimeout(() => teach.classList.remove('on'), 400) }
}
function heard(list) {
  const w = match.world
  scene.after(w, list); sound.events(w, list, match.me, scene.cam)
  if (mode !== 'match') return
  hud.events(w, list); tally.events(w, list)
  for (const e of list) {
    if (e.k === 'beat' && match.solo) { if (e.by === match.me && e.id !== match.me) freeze = .07; if (e.id === match.me) { slow = .5; slowTo = .4 } }
    if (e.k === 'hit' && e.by === match.me && e.n >= 40 && match.solo) freeze = Math.max(freeze, .035)
    if (e.k === 'hit' && e.id === match.me && input.mode === 'touch' && saved.buzz) navigator.vibrate?.(e.n > 30 ? 30 : 12)
    if (e.k === 'beat' && e.by === match.me && e.id !== match.me && input.mode === 'touch' && saved.buzz) navigator.vibrate?.([18, 40, 26])
    if (e.k === 'over') { ending = 1.9; slow = 1.2; slowTo = .25; hud.announce('Time!', '', 'gold', 1.8, 9); input.active(false); stop.classList.remove('on') }
  }
}
// If pictures come too slowly, draw fewer dots. If that does not help, the phone is limiting us, so put them back.
const pace = { list: [], tried: 0, before: 0 }
function steady(ms) {
  if (ms > 200) return
  pace.list.push(ms); if (pace.list.length < 100) return
  const m = pace.list.sort((a, b) => a - b)[60]; pace.list = []
  if (pace.tried >= 0 && m > 21 && scene.sharp > .5) { if (pace.tried === 2 && m > pace.before * .93) { scene.soften(1); pace.tried = -1; return } if (!pace.tried) pace.before = m; pace.tried++; scene.soften(scene.sharp * .8) }
}
function frame(now) {
  requestAnimationFrame(frame)
  // No need to submit the same frozen solo picture every refresh. Keep the
  // lobby moving at 30 Hz and measure drawing quality only while playing.
  if (paused && !dirty || mode === 'home' && !dirty && now - last < 32) return
  const ms = now - last; last = now; const real = Math.min(.1, ms / 1000)
  dirty = false
  advance(real)
  if (!paused && mode === 'match') steady(ms)
}
function advance(real, unseen = false) {
  const w = match.world
  if (paused) { scene.draw(w, spare / STEP, 0, { watch: mode === 'match' ? match.me : watch }); return }
  let rate = 1
  if (match.solo && freeze > 0) { freeze -= real; rate = 0 } else if (match.solo && slow > 0) { slow -= real; rate = slowTo }
  spare += real * rate
  let turns = 0
  while (spare >= STEP && turns++ < 7) {
    spare -= STEP; let o = null
    if (mode === 'match' && match.mine) { o = input.read(STEP, scene.toScreen(match.mine.x, match.mine.y)); lessons(o, STEP) }
    scene.before(w); heard(match.tick(o))
  }
  if (turns >= 7) spare = 0
  if (mode === 'home') { watchFor -= real; const f = fighter(w, watch); if (watchFor < 0 || (f.dead > 0 && f.dead < 1)) { watchFor = 9; watch = w.fighters[(w.fighters.indexOf(f) + 1) % w.fighters.length].id } if (w.phase === 'over') return home(menu.screen !== 'home') }
  if (mode === 'match') {
    if (match.silent > 75 && !ending && (hush -= real) < 0) { hush = 2; hud.announce('Waiting for the other phone', '', '', 1.9, 1) }
    hud.update(w, real); const f = match.mine
    sound.thrust(f && f.dead <= 0 && w.phase === 'play' ? f.jet : 0, f ? 1 - f.fuel : 0)
    if (w.phase === 'play') { const lead = standings(w)[0].team === f?.team; sound.mood(w.left < 60 || lead && w.time - w.left > 45 ? 'hot' : 'play', w.left <= RULES.overdrive ? 1.06 : 1) }
    if (ending > 0) { ending -= real; if (ending <= 0) finish() }
  }
  if (!unseen) scene.draw(w, spare / STEP, real * (rate || .02), { aim: input.aiming || mode === 'match' && input.mode === 'keys', watch: mode === 'home' ? watch : mode === 'over' ? standings(w)[0].fighters[0].id : match.me })
}
home(); together.arrive(location.hash); last = performance.now(); requestAnimationFrame(frame)
setTimeout(() => { $('wait').classList.add('gone'); setTimeout(() => $('wait').remove(), 500) }, 60)
// Opens without a connection next time. Not while developing, where an old copy would only confuse.
if (location.protocol === 'https:' || new URLSearchParams(location.search).has('offline')) navigator.serviceWorker?.register('offline.js').catch(() => {})
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') window.riot = { get match() { return match }, get mode() { return mode }, scene, input, stage, sound, saved, advance, menu, together }
