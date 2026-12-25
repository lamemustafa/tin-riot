// Turns thumbs, keys and mouse into the one input the simulation knows.
// Left thumb anywhere on the left: move, and push up to fly. Right thumb anywhere on the right: aim; push past the ring to fire.
const REACH = 52, RING = 30, clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function createInput(root, { nearest = () => null, onKey = () => {} } = {}) {
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; root.append(d); return d }
  const move = { box: el('stick move', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0 }
  const aim = { box: el('stick aim', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, far: 0 }
  const button = (name, label, svg) => { const b = document.createElement('button'); b.className = `act ${name}`; b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = svg; root.append(b); return b }
  const dash = button('dash', 'Dash', '<svg viewBox="0 0 48 48"><path d="M8 14l14 10L8 34M23 14l14 10-14 10"/></svg><s></s>')
  const bomb = button('bomb', 'Throw a bomb', '<svg viewBox="0 0 48 48"><circle cx="22" cy="28" r="12"/><path d="M29 18l5-6M34 12c3-4 6-2 7 1"/></svg><em>2</em>')
  const swap = button('swap', 'Take this gun', '<span></span><small>Swap</small>')
  const held = { dash: 0, bomb: 0, take: 0 }, pressed = { dash: false, bomb: false, take: false }, keys = new Set(), mouse = { x: 0, y: 0, on: false, fire: false }
  let mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys', on = false, tap = 0, last = [1, 0], flick = null
  const show = () => { root.dataset.mode = mode; root.classList.toggle('on', on) }
  const place = (s) => { const n = Math.hypot(s.dx, s.dy), k = n > REACH ? REACH / n : 1; s.box.style.transform = s.id === null ? '' : `translate(${s.x}px,${s.y}px)`; s.box.classList.toggle('held', s.id !== null); s.box.classList.toggle('hot', s === aim && s.id !== null && n > RING); s.box.lastChild.style.transform = `translate(${s.dx * k}px,${s.dy * k}px)` }
  const drop = (s) => { s.id = null; s.dx = s.dy = 0; place(s) }
  const use = (m) => { if (mode !== m) { mode = m; show() } }

  root.addEventListener('pointerdown', (e) => {
    if (!on) return
    if (e.pointerType === 'mouse') { use('keys'); mouse.on = true; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) mouse.fire = true; if (e.button === 2) { held.bomb = 1; pressed.bomb = true } e.preventDefault(); return }
    use('touch'); e.preventDefault()
    const b = e.target.closest?.('.act')
    if (b) { const n = b === dash ? 'dash' : b === bomb ? 'bomb' : 'take'; held[n] = e.pointerId; pressed[n] = true; b.classList.add('down'); return }
    const w = root.clientWidth, h = root.clientHeight, s = e.clientX < w * .47 ? move : aim
    if (s.id !== null) return
    s.id = e.pointerId; s.x = clamp(e.clientX, 62, w - 62); s.y = clamp(e.clientY, 62, h - 62); s.dx = e.clientX - s.x; s.dy = e.clientY - s.y
    if (s === aim) { s.t = performance.now(); s.far = 0 }
    place(s)
  })
  // Pointers are followed on the window, so a thumb that slides over a button keeps its stick.
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; if (on) { mouse.on = true } return }
    for (const s of [move, aim]) if (s.id === e.pointerId) {
      s.dx = e.clientX - s.x; s.dy = e.clientY - s.y
      const n = Math.hypot(s.dx, s.dy); if (s === aim) s.far = Math.max(s.far, n)
      if (n > REACH * 1.35) { const k = (n - REACH * 1.35) / n; s.x += s.dx * k; s.y += s.dy * k; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y }
      place(s)
    }
  })
  const up = (e) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) mouse.fire = false; if (e.button === 2) held.bomb = 0; return }
    if (aim.id === e.pointerId) { if (aim.far < 12 && performance.now() - aim.t < 230) tap = .2; drop(aim) }
    if (move.id === e.pointerId) drop(move)
    for (const [n, b] of [['dash', dash], ['bomb', bomb], ['take', swap]]) if (held[n] === e.pointerId) { held[n] = 0; b.classList.remove('down') }
  }
  addEventListener('pointerup', up); addEventListener('pointercancel', up)
  const codes = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', Space: 'u', KeyS: 'd', ArrowDown: 'd', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'bomb', KeyF: 'take' }
  addEventListener('keydown', (e) => { if (e.target.closest?.('input')) return; onKey(e); const c = codes[e.code]; if (!on || !c) return; e.preventDefault(); use('keys'); if (!e.repeat && pressed[c] !== undefined) pressed[c] = true; keys.add(c) })
  addEventListener('keyup', (e) => keys.delete(codes[e.code]))
  const clear = () => { keys.clear(); mouse.fire = false; drop(move); drop(aim); held.dash = held.bomb = held.take = 0; tap = 0; for (const b of [dash, bomb, swap]) b.classList.remove('down') }
  addEventListener('blur', clear)
  // Stops a phone from scrolling, zooming or opening its long-press menu during a match.
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (on && !e.target.closest?.('[data-free]')) e.preventDefault() }, { passive: false })
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  show()
  return {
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
      const a = Math.hypot(aim.dx, aim.dy)
      if (aim.id !== null && a > 9) { last = [aim.dx / a, aim.dy / a]; [o.ax, o.ay] = last; o.fire = a > RING; o.assist = 1 }
      // A quick tap on the right shoots at whoever is closest in sight.
      if (tap > 0) { tap -= dt; const t = nearest(); if (t) { last = t; [o.ax, o.ay] = t; o.fire = true; o.assist = 1 } }
      return o
    },
    get aiming() { return mode === 'touch' && aim.id !== null },
  }
}
