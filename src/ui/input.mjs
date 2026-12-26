// Turns thumbs, keys and mouse into the one input the simulation knows.
// Left thumb anywhere on the left: move, and push up to fly. Right thumb anywhere on the right: aim; push past the ring to fire.
const REACHES = [40, 52, 66], SIZES = [.84, 1, 1.24], clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function createInput(root, { nearest = () => null, onKey = () => {}, own = {}, at = (e) => [e.clientX, e.clientY], keep = () => {} } = {}) {
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; root.append(d); return d }
  const move = { box: el('stick move', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0 }
  const aim = { box: el('stick aim', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, far: 0 }
  const button = (name, label, svg) => { const b = document.createElement('button'); b.className = `act ${name}`; b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = svg; root.append(b); return b }
  const dash = button('dash', 'Dash', '<svg viewBox="0 0 48 48"><path d="M8 14l14 10L8 34M23 14l14 10-14 10"/></svg><s></s>')
  const bomb = button('bomb', 'Throw a bomb', '<svg viewBox="0 0 48 48"><circle cx="22" cy="28" r="12"/><path d="M29 18l5-6M34 12c3-4 6-2 7 1"/></svg><em>2</em>')
  const swap = button('swap', 'Take this gun', '<span></span><small>Swap</small>')
  const held = { dash: 0, bomb: 0, take: 0 }, pressed = { dash: false, bomb: false, take: false }, keys = new Set(), mouse = { x: 0, y: 0, on: false, fire: false }
  let mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys', on = false, tap = 0, last = [1, 0], left = 0, wish = 0
  const show = () => { root.dataset.mode = mode; root.classList.toggle('on', on) }
  // How far a thumb must travel, and where the two buttons sit. Both come from the player's own settings.
  let REACH = 52, RING = 30
  const spot = (n) => { const k = SIZES[own.size] ?? 1, d = n === 'dash' ? [16 + 82 * k, 16] : [16, 16 + 82 * k]; return Array.isArray(own[n]) && own[n].every(Number.isFinite) ? own[n] : d }
  function layout() {
    REACH = REACHES[own.reach] ?? 52; RING = REACH * .58
    root.classList.toggle('lefty', !!own.lefty); root.style.setProperty('--k', SIZES[own.size] ?? 1); root.style.setProperty('--reach', `${REACH}px`)
    for (const [n, b] of [['dash', dash], ['bomb', bomb]]) { const [x, y] = spot(n); b.style.setProperty('--x', `${x}px`); b.style.setProperty('--y', `${y}px`) }
  }
  // Moving the buttons: drag one to where the thumb likes it.
  let arranging = false, drag = null
  const place = (s) => { const n = Math.hypot(s.dx, s.dy), k = n > REACH ? REACH / n : 1; s.box.style.transform = s.id === null ? '' : `translate(${s.x}px,${s.y}px)`; s.box.classList.toggle('held', s.id !== null); s.box.classList.toggle('hot', s === aim && s.id !== null && n > RING); s.box.lastChild.style.transform = `translate(${s.dx * k}px,${s.dy * k}px)` }
  const drop = (s) => { s.id = null; s.dx = s.dy = 0; place(s) }
  const use = (m) => { if (mode !== m) { mode = m; show() } }

  root.addEventListener('pointerdown', (e) => {
    if (arranging) { const b = e.target.closest?.('.act'); if (b && !drag) { const [x, y] = at(e), n = b === dash ? 'dash' : 'bomb'; drag = { id: e.pointerId, n, b, x, y, from: spot(n) }; b.classList.add('pressed') } return }
    if (!on) return
    if (e.pointerType === 'mouse') { use('keys'); mouse.on = true; [mouse.x, mouse.y] = at(e); if (e.button === 0) mouse.fire = true; if (e.button === 2) { held.bomb = 1; pressed.bomb = true } e.preventDefault(); return }
    use('touch'); e.preventDefault()
    const b = e.target.closest?.('.act')
    if (b) { const n = b === dash ? 'dash' : b === bomb ? 'bomb' : 'take'; held[n] = e.pointerId; pressed[n] = true; b.classList.add('pressed'); return }
    const w = root.clientWidth, h = root.clientHeight, [x, y] = at(e), s = (own.lefty ? x > w * .53 : x < w * .47) ? move : aim
    if (s.id !== null) return
    s.id = e.pointerId; s.x = clamp(x, 62, w - 62); s.y = clamp(y, 62, h - 62); s.dx = x - s.x; s.dy = y - s.y
    const now = e.timeStamp // when the thumb landed, not when a busy phone got round to it
    // Two quick taps with the moving thumb dash, so the aiming thumb never has to let go.
    if (s === move) { if (now - left < 240) wish = .14; left = 0 }
    s.t = now; s.far = 0
    place(s)
  })
  // Pointers are followed on the window, so a thumb that slides over a button keeps its stick.
  addEventListener('pointermove', (e) => {
    const [x, y] = at(e)
    if (drag?.id === e.pointerId) { const w = root.clientWidth, h = root.clientHeight, s = drag.b.offsetWidth; own[drag.n] = [Math.round(clamp(drag.from[0] + (own.lefty ? x - drag.x : drag.x - x), 4, w - s - 8)), Math.round(clamp(drag.from[1] + drag.y - y, 4, h - s - 8))]; return layout() }
    if (e.pointerType === 'mouse') { mouse.x = x; mouse.y = y; if (on) { mouse.on = true } return }
    for (const s of [move, aim]) if (s.id === e.pointerId) {
      s.dx = x - s.x; s.dy = y - s.y
      const n = Math.hypot(s.dx, s.dy); s.far = Math.max(s.far, n)
      if (n > REACH * 1.35) { const k = (n - REACH * 1.35) / n; s.x += s.dx * k; s.y += s.dy * k; s.dx = x - s.x; s.dy = y - s.y }
      place(s)
    }
  })
  const up = (e) => {
    if (drag?.id === e.pointerId) { drag.b.classList.remove('pressed'); drag = null; keep(); return }
    if (e.pointerType === 'mouse') { if (e.button === 0) mouse.fire = false; if (e.button === 2) held.bomb = 0; return }
    if (aim.id === e.pointerId) { if (aim.far < 12 && e.timeStamp - aim.t < 230) tap = .2; drop(aim) }
    if (move.id === e.pointerId) { const now = e.timeStamp; left = move.far < 14 && now - move.t < 200 ? now : 0; drop(move) }
    for (const [n, b] of [['dash', dash], ['bomb', bomb], ['take', swap]]) if (held[n] === e.pointerId) { held[n] = 0; b.classList.remove('pressed') }
  }
  addEventListener('pointerup', up)
  // The browser can take a pointer back while rotating or hiding its bars.
  // Drop just that thumb before cleanup so a cancelled press is never a tap.
  addEventListener('pointercancel', (e) => {
    if (aim.id === e.pointerId) drop(aim)
    if (move.id === e.pointerId) { left = wish = 0; drop(move) }
    for (const key of Object.keys(held)) if (held[key] === e.pointerId) pressed[key] = false
    if (e.pointerType === 'mouse') mouse.fire = false
    up(e)
  })
  const codes = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', Space: 'u', KeyS: 'd', ArrowDown: 'd', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'bomb', KeyF: 'take' }
  addEventListener('keydown', (e) => { if (e.target.closest?.('input')) return; onKey(e); const c = codes[e.code]; if (!on || !c) return; e.preventDefault(); use('keys'); if (!e.repeat && pressed[c] !== undefined) pressed[c] = true; keys.add(c) })
  addEventListener('keyup', (e) => keys.delete(codes[e.code]))
  const clear = () => { keys.clear(); mouse.fire = false; drop(move); drop(aim); held.dash = held.bomb = held.take = 0; pressed.dash = pressed.bomb = pressed.take = false; tap = wish = left = 0; for (const b of [dash, bomb, swap]) b.classList.remove('pressed') }
  addEventListener('blur', clear)
  // Stops a phone from scrolling, zooming or opening its long-press menu during a match.
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (on && !e.target.closest?.('[data-free]')) e.preventDefault() }, { passive: false })
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  show(); layout()
  return {
    layout, release() { clear(); drag = null }, arrange(v) { arranging = v; drag = null; root.classList.toggle('arrange', v); for (const b of [dash, bomb]) b.classList.remove('pressed') },
    dash, bomb, swap, get mode() { return mode },
    active(v) { on = v; if (!v) clear(); show() },
    // where = my place on the screen in CSS pixels, for the mouse
    read(dt, where) {
      const o = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, dash: !!held.dash || keys.has('dash') || pressed.dash, bomb: !!held.bomb || keys.has('bomb') || pressed.bomb, take: !!held.take || keys.has('take') || pressed.take, assist: 0 }
      pressed.dash = pressed.bomb = pressed.take = false
      if (!on) return o
      if (mode === 'keys') {
        o.mx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); o.my = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0)
        if (mouse.on && where) { const x = mouse.x - where[0], y = mouse.y - where[1], n = Math.hypot(x, y) || 1; o.ax = x / n; o.ay = y / n }
        o.fire = mouse.fire; o.assist = .25; return o
      }
      const n = Math.hypot(move.dx, move.dy)
      if (move.id !== null && n > 7) { const k = Math.min(1, n / (REACH * .8)) / n; o.mx = move.dx * k; o.my = move.dy * k; if (Math.abs(o.mx) < .18) o.mx = 0 }
      // The second tap waits a moment for a direction, then dashes.
      if (wish > 0) { wish -= dt; if (n > 16 || wish <= 0) { wish = 0; o.dash = true; if (n > 7) { o.mx = move.dx / n; o.my = move.dy / n } } }
      const a = Math.hypot(aim.dx, aim.dy)
      if (aim.id !== null && a > 9) { last = [aim.dx / a, aim.dy / a]; [o.ax, o.ay] = last; o.fire = a > RING; o.assist = 1 }
      // A quick tap on the right shoots at whoever is closest in sight.
      if (tap > 0) { tap -= dt; const t = nearest(); if (t) { last = t; [o.ax, o.ay] = t; o.fire = true; o.assist = 1 } }
      return o
    },
    get aiming() { return mode === 'touch' && aim.id !== null },
  }
}
