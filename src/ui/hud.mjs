import { BODY, GUNS, POWERS, SCRAP, RULES, tierOf } from '../sim/config.mjs'
import { standings, fighter, nearGun, wants } from '../sim/world.mjs'
const RANK = ['1st', '2nd', '3rd', '4th', '5th', '6th'], MARK = ['I', 'II', 'III']
const GUN_NAME = (id) => id === 'bomb' ? 'a bomb' : id === 'oil' ? 'fire' : GUNS[id] ? `the ${GUNS[id].name}` : 'a hard knock'
const WORDS = { 1: 'one minute', 2: 'two minutes', 3: 'three minutes', 5: 'five minutes' }
const plain = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export { plain }
const GROWN = { popper: ['', 'Two pellets a shot', 'Three pellets, faster'], rattler: ['', 'Faster and tighter', 'Nails chase their mark'], bellows: ['', 'A thicker blast', 'Sets them on fire'], longneck: ['', 'Loads quicker', 'Bursts where it lands'], kettle: ['', 'Splits in two', 'Splits in four'], magpie: ['', 'Banks five times', 'Shots go hunting'] }

// Everything on top of the picture during a match. It only touches the page when something changed.
export function createHud(root, faces, { bomb, dash, swap }) {
  root.innerHTML = '<div class="top"><ol class="row"></ol><div class="clock"><b>3:00</b></div></div><div class="feed"></div><div class="card"><img alt=""><div><strong></strong><span class="ammo"></span><div class="scrap"><i></i><u></u></div></div></div><div class="effects"></div><div class="call"><b></b><span></span></div><div class="down"><img alt=""><p></p><i></i></div><div class="hurt"></div>'
  const $ = (q) => root.querySelector(q), row = $('.row'), clock = $('.clock b'), feed = $('.feed'), card = $('.card'), effects = $('.effects'), call = $('.call'), down = $('.down'), hurt = $('.hurt')
  const was = new Map(), set = (key, value, fn) => { if (was.get(key) !== value) { was.set(key, value); fn(value) } }
  let me, seats = new Map(), queue = [], showing = 0, wound = 0, killer = null
  function reset(world, meId) {
    me = meId; was.clear(); queue = []; showing = 0; wound = 0; killer = null; feed.innerHTML = ''; effects.innerHTML = ''; call.className = 'call'; down.className = 'down'; seats = new Map(); row.innerHTML = ''
    const mine = fighter(world, me)
    for (const f of world.fighters) { const li = document.createElement('li'); li.style.setProperty('--c', faces.color(f.look)); li.innerHTML = `<img alt="${plain(f.name)}" src="${faces.robot(f.look, 40)}"><b>0</b>`; li.className = f.id === me ? 'me' : f.team === mine.team ? 'mate' : ''; row.append(li); seats.set(f.id, li) }
  }
  const announce = (big, small = '', tone = '', time = 1.3, rank = 1) => { queue = queue.filter((q) => q.rank >= rank); queue.push({ big, small, tone, time, rank }); if (queue.length > 2) queue.shift(); if (showing > .35 && rank > 1) showing = .1 }
  const who = (world, id) => fighter(world, id)?.name ?? '?'
  function events(world, list) {
    for (const e of list) {
      if (e.k === 'count') announce(String(e.n), e.n === 3 ? `Most points in ${WORDS[Math.round(world.time / 60)] || 'the time'} wins` : '', 'count', .8, 3)
      if (e.k === 'go') announce('Go!', '', 'go', .7, 3)
      if (e.k === 'overdrive') announce('Overdrive', 'Every win counts double', 'hot', 2, 3)
      if (e.k === 'last' && e.n <= 5) announce(String(e.n), '', 'count', .7, 2)
      if (e.k === 'grow' && e.id === me) { const f = fighter(world, me); announce(`Gun power ${MARK[e.level]}`, `${GUNS[f.gun].name}: ${GROWN[f.gun][e.level]}`, 'gold', 1.5, 2) }
      if (e.k === 'take' && e.id === me) { if (e.kind === 'power') announce(POWERS[e.type].name, POWERS[e.type].line, 'cool', 1.2); if (e.kind === 'gun') announce(GUNS[e.type].name, GUNS[e.type].line, '', 1) }
      if (e.k === 'bounty' && e.id !== null) e.id === me ? announce('They all want you', 'You lead. Beating you is worth double', 'hot', 1.8, 2) : announce(`Bounty on ${who(world, e.id)}`, 'Worth double', 'gold', 1.4)
      if (e.k === 'hit' && e.id === me) { wound = Math.min(1, wound + e.n / 45); if (e.px || e.py) hurt.style.setProperty('--turn', `${Math.atan2(-e.py, -e.px) + Math.PI / 2}rad`) }
      if (e.k === 'beat') {
        const a = fighter(world, e.by), b = fighter(world, e.id), line = document.createElement('p')
        line.innerHTML = `${a ? `<img alt="${plain(a.name)}" src="${faces.robot(a.look, 26)}">` : ''}<img class="g" alt="beat" src="${GUNS[e.gun] ? faces.gun(e.gun, 0, 44, 22) : faces.any(e.gun === 'bomb' ? 'bomb' : 'scrap1', 22)}"><img alt="${plain(b.name)}" src="${faces.robot(b.look, 26)}">`
        if (e.by === me || e.id === me) line.className = 'mine'
        feed.prepend(line); while (feed.children.length > 3) feed.lastChild.remove(); setTimeout(() => line.remove(), 4200)
        if (e.by === me && e.id !== me) announce(e.streak > 2 ? `${e.streak} in a row` : e.revenge ? 'Payback!' : `+${e.points}`, `${e.marked ? 'Bounty: ' : ''}${b.name} is in bits`, e.marked || e.streak > 2 ? 'gold' : 'win', 1.05, 2)
        if (e.id === me) { killer = a && a.id !== me ? { look: a.look, text: `<b>${plain(a.name)}</b> got you with ${GUN_NAME(e.gun)}`, hp: Math.ceil(a.hp) } : { look: b.look, text: '<b>You</b> did that to yourself', hp: 0 }; queue = [] }
      }
    }
  }
  function update(world, dt) {
    const f = fighter(world, me); if (!f) return
    const t = Math.ceil(world.left); set('clock', t, () => { clock.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }); set('late', t <= RULES.overdrive, (v) => root.classList.toggle('late', v))
    const order = standings(world), place = order.findIndex((o) => o.team === f.team)
    let i = 0; for (const team of order) for (const q of team.fighters) { const li = seats.get(q.id), n = i++; if (!li) continue; set('o' + q.id, n, () => { li.style.order = n }); set('p' + q.id, team.points, (v) => { li.querySelector('b').textContent = v }); set('w' + q.id, `${world.bounty === q.id}${q.dead > 0}`, () => { li.classList.toggle('wanted', world.bounty === q.id); li.classList.toggle('out', q.dead > 0) }) }
    set('place', RANK[place], (v) => { root.dataset.place = v })
    const tier = tierOf(f.scrap)
    set('gun', f.gun + tier, () => { card.querySelector('img').src = faces.gun(f.gun, tier, 92, 44); card.querySelector('strong').textContent = `${GUNS[f.gun].name} ${MARK[tier]}`; card.dataset.tier = tier; card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop') })
    set('ammo', f.ammo === Infinity ? '∞' : f.ammo, (v) => { card.querySelector('.ammo').textContent = v; card.classList.toggle('low', v !== '∞' && v <= GUNS[f.gun].ammo * .25) })
    const low = SCRAP.tiers[tier], high = SCRAP.tiers[tier + 1]
    set('scrap', f.scrap, () => { card.querySelector('.scrap i').style.transform = `scaleX(${high ? (f.scrap - low) / (high - low) : 1})`; card.querySelector('.scrap u').textContent = high ? `${high - f.scrap} scrap to ${MARK[tier + 1]}` : 'Full power' })
    set('bombs', f.bombs, (v) => { bomb.lastChild.textContent = v; bomb.classList.toggle('spent', v === 0) })
    set('dash', Math.ceil(f.dashWait * 12), () => { dash.style.setProperty('--wait', Math.min(1, f.dashWait / BODY.dashWait)); dash.classList.toggle('spent', f.dashWait > 0) })
    const near = f.dead > 0 ? null : nearGun(world, f), offer = near && !wants(f, near) ? near.type : ''
    set('swap', offer, (v) => { swap.classList.toggle('on', !!v); if (v) swap.firstChild.innerHTML = `<img alt="${GUNS[v].name}" src="${faces.gun(v, tier, 60, 28)}">` })
    const live = [['overclock', f.overclock / POWERS.overclock.time], ['feather', f.feather / POWERS.feather.time], ['mirror', f.mirror / POWERS.mirror.time], ['shell', f.shell / 88]]
    for (const [k, v] of live) { const n = v > 0 ? Math.ceil(v * 20) : 0; set('e' + k, n, () => { let el = effects.querySelector(`.${k}`); if (!n) return el?.remove(); if (!el) { el = document.createElement('i'); el.className = k; el.innerHTML = `<img alt="${POWERS[k].name}" src="${faces.any('power-' + k, 30)}">`; effects.append(el) } el.style.setProperty('--n', n / 20) }) }
    // One message at a time in the middle of the screen
    showing -= dt
    if (showing <= 0) { const q = queue.shift(); if (q) { showing = q.time; call.firstChild.textContent = q.big; call.lastChild.textContent = q.small; call.className = 'call'; void call.offsetWidth; call.className = `call on ${q.tone}` } else set('call' + showing.toFixed(1), 0, () => { call.classList.remove('on') }) }
    set('dead', f.dead > 0, (v) => { down.classList.toggle('on', v); if (v && killer) { down.querySelector('img').src = faces.robot(killer.look, 64); down.querySelector('p').innerHTML = killer.text + (killer.hp > 0 ? `<small>with ${killer.hp} health left</small>` : '') } })
    if (f.dead > 0) down.querySelector('i').style.transform = `scaleX(${1 - f.dead / BODY.respawn})`
    wound = Math.max(0, wound - dt * 1.7); const ache = f.dead > 0 ? 0 : Math.max(wound, f.hp < 35 ? .35 + (35 - f.hp) / 90 : 0)
    set('wound', Math.round(ache * 20), (v) => { hurt.style.opacity = v / 20 }); set('low', f.hp < 35 && f.dead <= 0, (v) => hurt.classList.toggle('beat', v))
  }
  return { reset, events, update, announce }
}
