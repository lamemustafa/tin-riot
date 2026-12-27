// Turns thumbs, keys and mouse into the one input the simulation knows.
// Left thumb anywhere on the left: run, push up to jump and fly, push down to drop. Right thumb anywhere on the right: aim, push further to fire.
const REACHES = [38, 50, 64], SIZES = [0.84, 1, 1.24], clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const ICONS = {
  dash: '<svg viewBox="0 0 48 48"><path d="M7 14l13 10L7 34M22 14l13 10-13 10"/></svg>',
  plate: '<svg viewBox="0 0 48 48"><path d="M8 36h32M30 8v22" stroke-width="6"/><path d="M12 20h8m-4-4v8"/></svg>',
}
export function createInput(root, { nearest = () => null, onKey = () => {}, own = {}, at = (e) => [e.clientX, e.clientY], keep = () => {} } = {}) {
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; root.append(d); return d }
  const move = { box: el('stick move', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0, far: 0, t: 0 }
  const aim = { box: el('stick aim', '<i></i><b></b>'), id: null, x: 0, y: 0, dx: 0, dy: 0, far: 0, t: 0 }
  const button = (name, label, inner) => { const b = document.createElement('button'); b.className = `act ${name}`; b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = inner; root.append(b); return b }
  const dash = button('dash', 'Dash', ICONS.dash + '<s></s><em></em>'), plate = button('plate', 'Set a plate', ICONS.plate + '<s></s><em>2</em>'), swap = button('swap', 'Take this gun', '<span></span><small>Swap</small>')
  const names = { dash, plate, take: swap }, held = { dash: 0, plate: 0, take: 0 }, pressed = { dash: false, plate: false, take: false }, keys = new Set(), mouse = { x: 0, y: 0, on: false, fire: false }
  let mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys', on = false, tap = 0, last = [1, 0], left = 0, wish = 0, up = false
  const show = () => { root.dataset.mode = mode; root.classList.toggle('on', on) }
  let REACH = 50, RING = 22
  const spot = (n) => { const k = SIZES[own.size] ?? 1, d = n === 'dash' ? [18 + 80 * k, 18] : [18, 18 + 80 * k]; return Array.isArray(own[n]) && own[n].every(Number.isFinite) ? own[n] : d }
  function layout() {
    REACH = REACHES[own.reach] ?? 50; RING = REACH * 0.46
    root.classList.toggle('lefty', !!own.lefty); root.style.setProperty('--k', SIZES[own.size] ?? 1); root.style.setProperty('--reach', `${REACH}px`)
    for (const [n, b] of [['dash', dash], ['plate', plate]]) { const [x, y] = spot(n); b.style.setProperty('--x', `${x}px`); b.style.setProperty('--y', `${y}px`) }
  }
  let arranging = false, drag = null, from = {}, flick = 0, trail = []
  // The glass near an edge runs out, so there a short push counts as a long one.
  const grab = (s, id, x, y, time) => { const w = root.clientWidth, h = root.clientHeight; s.id = id; s.x = x; s.y = y; s.dx = s.dy = 0; s.t = time; s.far = 0; s.gain = [x, w - x, y, h - y].map((room) => clamp(REACH * 1.1 / Math.max(14, room - 6), 1, 3)); if (s === move) { s.gain[3] = 1; trail = [] } }
  const place = (s) => { const n = Math.hypot(s.dx, s.dy), k = n > REACH ? REACH / n : 1; s.box.style.transform = s.id === null ? '' : `translate(${s.x}px,${s.y}px)`; s.box.classList.toggle('held', s.id !== null); s.box.classList.toggle('hot', s === aim && s.id !== null && n > RING); s.box.lastChild.style.transform = `translate(${s.dx * k}px,${s.dy * k}px)` }
  const drop = (s) => { s.id = null; s.dx = s.dy = 0; place(s) }
  const use = (m) => { if (mode !== m) { mode = m; show() } }
  root.addEventListener('pointerdown', (e) => {
    if (arranging) { const b = e.target.closest?.('.act'); if (b && !drag) { const [x, y] = at(e), n = b === dash ? 'dash' : 'plate'; drag = { id: e.pointerId, n, b, x, y, from: spot(n) }; b.classList.add('pressed') } return }
    if (!on) return
    if (e.pointerType === 'mouse') { use('keys'); mouse.on = true; [mouse.x, mouse.y] = at(e); if (e.button === 0) mouse.fire = true; if (e.button === 2) { held.plate = 1; pressed.plate = true } e.preventDefault(); return }
    use('touch'); e.preventDefault()
    const b = e.target.closest?.('.act')
    if (b) { const n = b === dash ? 'dash' : b === plate ? 'plate' : 'take'; held[n] = e.pointerId; if (n !== 'take') pressed[n] = true; b.classList.add('pressed'); from[n] = at(e); return } // a swap waits for the lift, so an aiming thumb cannot take a gun
    const w = root.clientWidth, h = root.clientHeight, [x, y] = at(e), s = (own.lefty ? x > w * 0.53 : x < w * 0.47) ? move : aim
    if (s.id !== null) return
    const now = e.timeStamp // when the thumb landed, not when a busy phone got round to it
    if (s === move) { if (now - left < 240) wish = 0.13; left = 0 } // two quick taps with the running thumb dash
    grab(s, e.pointerId, x, y, now); place(s)
  })
  // Followed on the window, so a thumb that slides over a button keeps its stick.
  addEventListener('pointermove', (e) => {
    const [x, y] = at(e)
    if (drag?.id === e.pointerId) { const w = root.clientWidth, h = root.clientHeight, s = drag.b.offsetWidth; own[drag.n] = [Math.round(clamp(drag.from[0] + (own.lefty ? x - drag.x : drag.x - x), 4, w - s - 8)), Math.round(clamp(drag.from[1] + drag.y - y, 4, h - s - 8))]; return layout() }
    if (e.pointerType === 'mouse') { mouse.x = x; mouse.y = y; if (on) mouse.on = true; return }
    // A thumb that lands on a button and then pushes wanted to aim: give it the stick.
    if (aim.id === null && move.id !== e.pointerId) for (const [n, b] of Object.entries(names)) if (held[n] === e.pointerId && Math.hypot(x - from[n][0], y - from[n][1]) > 14) { held[n] = 0; b.classList.remove('pressed'); grab(aim, e.pointerId, from[n][0], from[n][1], e.timeStamp - 999) }
    for (const s of [move, aim]) if (s.id === e.pointerId) {
      // A quick flick up is a jump, however far to the side the thumb already is.
      if (s === move) { trail = trail.filter((q) => e.timeStamp - q[2] < 90); trail.push([x, y, e.timeStamp]); const [a, b] = trail[0]; if (b - y > 15 && b - y > Math.abs(x - a) * 0.9 && s.y - y > REACH * 0.2) { flick = 0.12; trail = [] } }
      const reach = () => { const dx = x - s.x, dy = y - s.y, l = Math.hypot(dx, dy) || 1, k = 1 / ((dx / l) ** 2 / s.gain[dx < 0 ? 0 : 1] + (dy / l) ** 2 / s.gain[dy < 0 ? 2 : 3]); s.dx = dx * k; s.dy = dy * k }; reach() // longer, never bent
      const n = Math.hypot(s.dx, s.dy), most = REACH * (s === move ? 1.15 : 1.35); s.far = Math.max(s.far, n)
      if (n > most) { const k = (n - most) / n; s.x += (x - s.x) * k; s.y += (y - s.y) * k; reach() } // the ring trails the thumb, so turning back answers at once
      place(s)
    }
  })
  const lift = (e) => {
    if (drag?.id === e.pointerId) { drag.b.classList.remove('pressed'); drag = null; keep(); return }
    if (e.pointerType === 'mouse') { if (e.button === 0) mouse.fire = false; if (e.button === 2) held.plate = 0; return }
    if (aim.id === e.pointerId) { if (aim.far < 12 && e.timeStamp - aim.t < 230) tap = 0.2; drop(aim) }
    if (move.id === e.pointerId) { const now = e.timeStamp; left = move.far < 9 && now - move.t < 200 ? now : 0; drop(move); up = false }
    for (const [n, b] of Object.entries(names)) if (held[n] === e.pointerId) { if (n === 'take' && e.type === 'pointerup') pressed.take = true; held[n] = 0; b.classList.remove('pressed') }
  }
  addEventListener('pointerup', lift)
  // The browser can take a pointer back while it rotates or hides its bars. That is never a tap.
  addEventListener('pointercancel', (e) => {
    if (aim.id === e.pointerId) drop(aim)
    if (move.id === e.pointerId) { left = wish = 0; drop(move); up = false }
    for (const k of Object.keys(held)) if (held[k] === e.pointerId) pressed[k] = false
    if (e.pointerType === 'mouse') mouse.fire = false
    lift(e)
  })
  const codes = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', Space: 'u', KeyS: 'd', ArrowDown: 'd', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'plate', KeyQ: 'plate', KeyF: 'take' }
  addEventListener('keydown', (e) => { if (e.target.closest?.('input')) return; onKey(e); const c = codes[e.code]; if (!on || !c) return; e.preventDefault(); use('keys'); if (!e.repeat && pressed[c] !== undefined) pressed[c] = true; keys.add(c) })
  addEventListener('keyup', (e) => keys.delete(codes[e.code]))
  const clear = () => { keys.clear(); mouse.fire = false; drop(move); drop(aim); up = false; for (const k of Object.keys(held)) { held[k] = 0; pressed[k] = false } tap = wish = left = flick = 0; for (const b of Object.values(names)) b.classList.remove('pressed') }
  addEventListener('blur', clear)
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (on && !e.target.closest?.('[data-free]')) e.preventDefault() }, { passive: false })
  root.addEventListener('contextmenu', (e) => e.preventDefault())
  show(); layout()
  return {
    layout, release() { clear(); drag = null }, arrange(v) { arranging = v; drag = null; root.classList.toggle('arrange', v); for (const b of [dash, plate]) b.classList.remove('pressed') },
    dash, plate, swap, get mode() { return mode }, active(v) { on = v; if (!v) clear(); show() },
    // where = my robot on the screen in CSS pixels, for the mouse
    read(dt, where) {
      const o = { mx: 0, my: 0, up: false, ax: 0, ay: 0, fire: false, dash: !!held.dash || keys.has('dash') || pressed.dash, plate: !!held.plate || keys.has('plate') || pressed.plate, take: keys.has('take') || pressed.take, assist: 0 }
      pressed.dash = pressed.plate = pressed.take = false
      if (!on) return o
      if (mode === 'keys') {
        o.mx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); o.up = keys.has('u'); o.my = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0)
        if (mouse.on && where) { const x = mouse.x - where[0], y = mouse.y - where[1], n = Math.hypot(x, y) || 1; o.ax = x / n; o.ay = y / n }
        o.fire = mouse.fire; o.assist = 0.25; return o
      }
      const n = Math.hypot(move.dx, move.dy)
      if (move.id !== null && n > 7) {
        const k = Math.min(1, n / (REACH * 0.62)) / n; o.mx = move.dx * k; o.my = move.dy * k; if (Math.abs(o.mx) < 0.16) o.mx = 0
        // Up is a clear push: steeper than about 32 degrees to start, 20 to go on. A thumb that drifts while running stays on the ground.
        const rise = -move.dy, slope = rise / (Math.abs(move.dx) + 1); up = up ? rise > REACH * 0.2 && slope > 0.36 : rise > REACH * 0.36 && slope > 0.63; o.up = up
        if (o.my > 0 && move.dy < Math.abs(move.dx) * 1.1) o.my = 0
      } else up = false
      if (flick > 0) { flick -= dt; o.up = true }
      if (wish > 0) { wish -= dt; if (n > 16 || wish <= 0) { wish = 0; o.dash = true; if (n > 7) { o.mx = move.dx / n; o.my = move.dy / n } } }
      const a = Math.hypot(aim.dx, aim.dy)
      if (aim.id !== null && a > 8) { last = [aim.dx / a, aim.dy / a]; [o.ax, o.ay] = last; o.fire = a > RING; o.assist = 1 }
      if (tap > 0) { tap -= dt; const t = nearest(); if (t) last = t; [o.ax, o.ay] = last; o.fire = true; o.assist = 1 } // a quick tap shoots at whoever is closest
      return o
    },
    get aiming() { return mode === 'touch' && aim.id !== null },
  }
}
