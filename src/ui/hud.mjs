import { BODY, FORMS, GUNS, PARTS, RULES, PLATE, TWISTS, kit } from '../sim/config.mjs'
import { crews, fighter, left, nearGun, rebuilding, up, wants } from '../sim/world.mjs'
import { floorY, meltAfter } from '../sim/heap.mjs'
import { CREWS, LOOKS, PART_TONE } from '../render/art.mjs'
import * as pics from './pics.mjs'
import { withWhat } from '../game/tally.mjs'
export const plain = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// Everything on top of the picture during a match. It only touches the page when something changed.
export function createHud(root, { dash, plate, swap }) {
  root.innerHTML = '<div class="tower"><i class="lake"></i><u></u></div><div class="top"><ol class="row"></ol><div class="next"><i></i><b></b><span class="pips"></span></div></div><div class="feed"></div><div class="card"><img alt=""><div><strong></strong><span class="ammo"></span></div></div><ul class="kit"></ul><div class="spare"><u></u><u></u><u></u><u></u><b></b></div><div class="lives"></div><div class="call"><b></b><span></span></div><div class="tip"></div><div class="down"><img alt=""><p></p><i></i></div><div class="hurt"></div>'
  const $ = (q) => root.querySelector(q), row = $('.row'), next = $('.next'), feed = $('.feed'), card = $('.card'), kitBox = $('.kit'), call = $('.call'), tip = $('.tip'), down = $('.down'), hurt = $('.hurt'), tower = $('.tower'), spare = $('.spare'), lives = $('.lives'), pips = next.querySelector('.pips'), count = next.querySelector('b')
  const was = new Map(), set = (key, value, fn) => { if (was.get(key) !== value) { was.set(key, value); fn(value) } }
  const TALL = -floorY(RULES.tiers - 1) + 330, yOf = (y) => Math.max(0, Math.min(1, (110 - y) / TALL))
  let me, seats = new Map(), dots = new Map(), queue = [], showing = 0, wound = 0, killer = null, fallen = 0, told = false
  const face = (f, size) => pics.robot(f.look, size, f.color)
  function reset(world, meId) {
    me = meId; was.clear(); queue = []; showing = 0; wound = 0; killer = null; fallen = 0; told = false; feed.innerHTML = ''; kitBox.innerHTML = ''; call.className = 'call'; down.className = 'down'; tip.className = 'tip'; seats = new Map(); dots = new Map(); row.innerHTML = ''; for (const d of tower.querySelectorAll('b')) d.remove()
    const mine = fighter(world, me), order = [...world.fighters].sort((a, b) => world.crews ? (a.team - b.team) : (a === mine ? -1 : b === mine ? 1 : 0))
    for (const f of order) {
      const li = document.createElement('li'); li.style.setProperty('--c', world.crews ? CREWS[f.team % 3].color : LOOKS[f.look].base); li.innerHTML = `<img alt="${plain(f.name)}" src="${face(f, 34)}"><b></b>`; li.className = (f.id === me ? 'me' : '') + (world.crews ? ' crew' : ''); row.append(li); seats.set(f.id, li)
      const d = document.createElement('b'); d.className = f.id === me ? 'me' : ''; d.style.background = f.id === me ? '#fff' : world.crews ? CREWS[f.team % 3].color : '#ff6b81'; tower.append(d); dots.set(f.id, d)
    }
  }
  const announce = (big, small = '', tone = '', time = 1.3, rank = 1) => { queue = queue.filter((q) => q.rank >= rank); queue.push({ big, small, tone, time, rank }); if (queue.length > 2) queue.shift(); if (showing > 0.3 && rank > 1) showing = 0.08 }
  const say = (text, tone = '') => set('tip', text, () => { tip.innerHTML = text; tip.className = text ? `tip on ${tone}` : 'tip' })
  function events(world, list) {
    for (const e of list) {
      if (e.k === 'count') announce(String(e.n), world.twist ? `${TWISTS[world.twist].name}: ${TWISTS[world.twist].line.toLowerCase()}` : world.crews ? 'Last crew standing wins' : 'Last robot standing wins', 'count', 0.85, 3)
      if (e.k === 'go') announce('Riot!', '', 'go', 0.8, 3)
      if (e.k === 'siren') announce(e.last ? 'To the roof!' : 'Climb!', e.last ? 'It floods last' : 'The melt is about to rise', 'hot', 1.7, 2)
      if (e.k === 'last') announce('No more free bodies', fighter(world, me)?.spare ? 'You still have a spare' : 'This one is your last', 'gold', 2.4, 4)
      if (e.k === 'spare' && e.id === me) announce('Spare body!', rebuilding(world) ? 'It waits until the free ones run out' : 'One more life', 'mint', 2, 3)
      if (e.k === 'creep') announce('The roof is flooding', 'Finish it', 'hot', 1.8, 3)
      if (e.k === 'crown') { if (e.id === me) announce('You have the crown', rebuilding(world) ? 'Keep it until free bodies end: it buys a spare' : 'Everybody wants it', 'gold', 2, 3); else if (e.from === me) announce(`${fighter(world, e.id).name} took your crown`, 'Take it back', '', 1.6, 2) }
      if (e.k === 'crowned' && e.id === me) announce('The crown pays out', 'One spare body', 'mint', 2.2, 5)
      if (e.k === 'duel') { const [p, q] = e.ids.map((id) => fighter(world, id)).sort((x) => x.id === me ? -1 : 1); if (p && q) announce(`${p.id === me ? 'You' : p.name} or ${q.name}`, 'Both mended. One crate', 'duel', 2.2, 4) }
      if (e.k === 'hit' && e.id === me) { wound = Math.min(1, wound + e.n / 40); if (e.px || e.py) hurt.style.setProperty('--turn', `${Math.atan2(-e.py, -e.px) + Math.PI / 2}rad`) }
      if (e.k === 'bolt' && e.id === me && e.form) announce(`${FORMS[e.part][0]}!`, FORMS[e.part][1], 'gold', 2.2, 4)
      else if (e.k === 'bolt' && e.id === me) announce(PARTS[e.part].name + (e.n > 1 ? ` x${e.n}` : ''), PARTS[e.part].line, PARTS[e.part].side, 1.5, 2)
      if (e.k === 'bolt' && e.id === me && !told && fighter(world, me).kos > 0) { told = true; announce('Beat four', 'and you carry a spare body', 'gold', 1.6, 2) }
      if (e.k === 'take' && e.id === me && e.kind === 'gun') announce(GUNS[e.type].name, GUNS[e.type].line, '', 1.1)
      if (e.k === 'beat') {
        const a = fighter(world, e.by), b = fighter(world, e.id), line = document.createElement('p')
        line.innerHTML = `${a ? `<img alt="${plain(a.name)}" src="${face(a, 26)}">` : ''}${GUNS[e.gun] ? `<img class="g" alt="beat" src="${pics.gun(e.gun, 44, 22)}">` : PARTS[e.gun] ? `<img class="g" alt="beat" src="${pics.part(e.gun, 24)}">` : e.gun === 'melt' ? '<em>melt</em>' : '<em>beat</em>'}<img alt="${plain(b.name)}" src="${face(b, 26)}">${e.back ? '' : '<s>out</s>'}`
        if (e.by === me || e.id === me) line.className = 'mine'
        feed.prepend(line); while (feed.children.length > 3) feed.lastChild.remove(); setTimeout(() => line.remove(), 4200)
        if (e.by === me && e.id !== me && e.streak > 1) announce(e.streak === 2 ? 'Two in a row' : `${e.streak} in a row`, '', 'gold', 1, 2)
        if (e.spent && e.id === me) announce('That was a spare', fighter(world, me).spare ? 'One more waits' : 'This one is your last', 'gold', 2.2, 3)
        if (!e.back && e.id !== me && [5, 3].includes(e.left) && !world.crews) announce(`${e.left} left`, '', '', 1.2, 1)
        if (e.id === me) { killer = a && a.id !== me ? { f: a, text: `<b>${plain(a.name)}</b> got you with ${withWhat(e.gun)}`, hp: Math.ceil(a.hp) } : { f: b, text: '<b>The melt</b> got you', hp: 0 }; queue = [] }
      }
    }
  }
  function update(world, dt) {
    const f = fighter(world, me); if (!f) return
    const k = kit(f)
    for (const q of world.fighters) {
      const li = seats.get(q.id); set('s' + q.id, (q.out ? 2 : q.dead > 0 ? 1 : 0) + '|' + q.kos + (world.crown === q.id), () => { li.classList.toggle('king', world.crown === q.id); li.classList.toggle('out', q.out); li.classList.toggle('gone', !q.out && q.dead > 0); li.lastChild.textContent = q.kos || '' })
      const d = dots.get(q.id); set('d' + q.id, up(q) ? Math.round(yOf(q.y) * 90) : -1, (v) => { d.style.display = v < 0 ? 'none' : ''; d.style.bottom = `${v / 0.9}%` })
    }
    set('lake', Math.round(yOf(world.melt) * 200), (v) => { tower.firstChild.style.height = `${v / 2}%` })
    // When does it rise, and how far
    const n = world.surge, to = world.surges[n]
    const wait = world.rising > 0 ? -1 : to === undefined ? -2 : Math.max(0, Math.ceil(to - world.time)); set('next', world.phase === 'count' ? 'c' : wait, (v) => { next.classList.toggle('now', v === -1 || v === -2); count.textContent = v === 'c' ? '' : v === -1 ? 'The melt is rising' : v === -2 ? 'The roof floods next' : `Melt rises in ${v}` })
    // How long bodies are free; and then, for good, how many you have left
    const free = Math.max(0, Math.ceil(world.surges[RULES.rebuilt - 1] - world.time)); set('sirens', world.phase === 'count' ? -1 : free, (v) => { pips.textContent = v > 0 ? `free bodies ${v} s` : ''; pips.classList.toggle('soon', v > 0 && v <= 10); pips.classList.toggle('over', v <= 0) })
    set('lives', free || f.out ? '' : f.dead > 0 ? '' : f.spare, (v) => { lives.className = v === '' ? 'lives' : v ? 'lives on' : 'lives on none'; lives.textContent = v === '' ? '' : v ? `${v} spare ${v > 1 ? 'bodies' : 'body'}` : 'Last body' })
    set('spare', f.spare ? (f.spare > 1 ? 'have2' : 'have') : f.earned ? 'used' : f.kos, (v0) => { const v = v0 === 'have2' ? 'have' : v0; spare.className = `spare ${v === 'have' ? 'have' : v === 'used' ? 'used' : ''}`; [...spare.querySelectorAll('u')].forEach((u, i) => u.classList.toggle('on', v === 'have' || i < v)); spare.lastChild.textContent = v === 'have' ? (f.spare > 1 ? 'Two spare bodies' : 'Spare body') : v === 'used' ? '' : 'to a spare body' })
    set('mark', Math.round(yOf(meltAfter(Math.min(world.surges.length, world.rising > 0 ? n : n + 1))) * 200), (v) => { tower.children[1].style.bottom = `${v / 2}%` })
    set('safe', rebuilding(world), (v) => root.classList.toggle('final', !v))
    set('gun', f.gun, (v) => { card.querySelector('img').src = pics.gun(v, 84, 40); card.querySelector('strong').textContent = GUNS[v].name; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop') })
    set('ammo', f.ammo === Infinity ? '∞' : f.ammo, (v) => { card.querySelector('.ammo').textContent = v; card.classList.toggle('low', v !== '∞' && v <= GUNS[f.gun].ammo * 0.2) })
    set('kit', f.parts.join(), () => { kitBox.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => f.parts[i] ? `<li style="--c:${PART_TONE[PARTS[f.parts[i]].side]}"><img alt="${PARTS[f.parts[i]].name}" src="${pics.part(f.parts[i], 30)}"></li>` : '<li class="none"></li>').join('') })
    set('plates', f.plates, (v) => { plate.lastChild.textContent = v; plate.classList.toggle('spent', v === 0) }); set('pw', f.plates < k.plates ? Math.ceil(f.plateWait / PLATE.wait * 12) : 0, (v) => plate.style.setProperty('--wait', v / 12))
    set('dash', f.dashes, (v) => { dash.classList.toggle('spent', v === 0); dash.lastChild.textContent = k.dashes > 1 ? v : '' }); set('dw', f.dashes < k.dashes ? Math.ceil(f.dashWait / BODY.dashWait * 12) : 0, (v) => dash.style.setProperty('--wait', Math.min(1, v / 12)))
    const near = up(f) ? nearGun(world, f) : null, offer = near && !wants(f, near) ? near.type : ''
    set('swap', offer, (v) => { swap.classList.toggle('on', !!v); if (v) swap.firstChild.innerHTML = `<img alt="${GUNS[v].name}" src="${pics.gun(v, 60, 28)}">` })
    showing -= dt
    if (showing <= 0) { const q = queue.shift(); if (q) { showing = q.time; call.firstChild.textContent = q.big; call.lastChild.textContent = q.small; call.className = 'call'; void call.offsetWidth; call.className = `call on ${q.tone}`; was.delete('hush') } else set('hush', 1, () => call.classList.remove('on')) }
    set('dead', !f.out && f.dead > 0, (v) => { down.classList.toggle('on', v); if (v && killer) { down.querySelector('img').src = face(killer.f, 64); down.querySelector('p').innerHTML = killer.text + `<small>${killer.hp > 0 ? `${plain(killer.f.name)} had ${killer.hp} health left. ` : ''}${fallen++ ? 'You get a new body' : `Bodies are free for another ${Math.max(1, Math.ceil(world.surges[RULES.rebuilt - 1] - world.time))} seconds`}</small>` } })
    if (f.dead > 0) down.querySelector('i').style.transform = `scaleX(${1 - f.dead / BODY.respawn})`
    wound = Math.max(0, wound - dt * 1.7); const ache = !up(f) ? 0 : Math.max(wound, f.hp < k.hp * 0.3 ? 0.4 : 0)
    set('wound', Math.round(ache * 20), (v) => { hurt.style.opacity = v / 20 }); set('low', f.hp < k.hp * 0.3 && up(f), (v) => hurt.classList.toggle('beat', v))
  }
  return { reset, events, update, announce, say, left, crews }
}
