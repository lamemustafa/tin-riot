// Fullscreen needs the player's own tap. A guest may get the start message
// long after touching the link, so the room has a screen button too.
const full = () => document.fullscreenElement || document.webkitFullscreenElement
const app = () => navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
const canFill = () => !!(document.fullscreenEnabled && document.documentElement.requestFullscreen ||
  document.webkitFullscreenEnabled && document.documentElement.webkitRequestFullscreen)
const caption = () => full() ? 'Exit full screen' : canFill() ? 'Full screen' : 'Screen tips'

export function screenButton() {
  if (!full() && app()) return ''
  if (!canFill() && !matchMedia('(pointer: coarse)').matches) return ''
  return `<button class="window" data-do="screen" aria-label="${caption()}" title="${caption()}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg><span>${caption()}</span></button>`
}

export function createScreen(fit, upright) {
  let automatic = true, wasFull = !!full()
  const changed = () => {
    if (wasFull && !full()) automatic = false
    wasFull = !!full()
    for (const b of document.querySelectorAll('[data-do="screen"]')) {
      b.title = b.querySelector('span').textContent = caption()
      b.setAttribute('aria-label', caption())
    }
    fit()
  }
  for (const event of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(event, changed)
  function tips() {
    const panel = document.getElementById('screen-help')
    const got = panel?.querySelector('button'); if (got) got.onclick = (e) => { e.preventDefault(); panel.close() } // a page inside another page may not send forms
    if (panel.open) return
    panel.showModal()
  }
  async function fill(manual = false) {
    if (!manual && (!automatic || !matchMedia('(pointer: coarse)').matches)) return
    if (!full()) {
      if (!canFill() || app()) { if (manual && !app()) tips(); return }
      const page = document.documentElement
      try {
        if (document.fullscreenEnabled && page.requestFullscreen) await page.requestFullscreen({ navigationUI: 'hide' })
        else await page.webkitRequestFullscreen()
      } catch { if (manual) tips(); return }
    }
    try { if (upright()) screen.orientation?.unlock?.(); else if (full()) await screen.orientation?.lock?.('landscape') } catch {}
    changed()
  }
  async function toggle() {
    if (!full()) { automatic = true; return fill(true) }
    automatic = false
    try { if (document.exitFullscreen) await document.exitFullscreen(); else await document.webkitExitFullscreen() } catch {}
    changed()
  }
  return { fill, toggle }
}

// Keep a single handle while the player is in the arena. Requests can finish
// after a pause, and the browser can revoke the handle on backgrounding.
export function screenLight() {
  let playing = false, lock, pending = false
  const wanted = () => playing && !document.hidden
  async function sync() {
    if (!wanted()) {
      const old = lock
      lock = null
      try { await old?.release() } catch {}
      return
    }
    if (!navigator.wakeLock || pending || lock && !lock.released) return
    pending = true
    try {
      const next = await navigator.wakeLock.request('screen')
      if (wanted()) lock = next
      else await next.release()
    } catch {} finally { pending = false }
  }
  document.addEventListener('visibilitychange', sync)
  return (on) => { playing = on; sync() }
}
