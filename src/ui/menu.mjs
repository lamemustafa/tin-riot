import { RIVALS } from '../sim/bots.mjs'
import { LOOKS } from '../render/paint.mjs'
import { saved, save, HEAT } from './save.mjs'
import { plain } from './hud.mjs'
const RANK = ['1st', '2nd', '3rd', '4th', '5th', '6th']
const sound = (on) => `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${on ? '<path d="M16 9c1.6 1.7 1.6 4.3 0 6M18.5 6.5c3.2 3.2 3.2 7.800 0 11"/>' : '<path d="M17 9.5l5 5M22 9.5l-5 5"/>'}</svg>`
const note = (on) => `<svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor"/>${on ? '' : '<path d="M3 3l18 18"/>'}</svg>`

// The screens around a match. `go` holds what the buttons do.
export function createMenu(root, faces, go) {
  let screen = '', shown = null
  const show = (name, html, extra = {}) => { screen = name; shown = extra; root.dataset.screen = name; root.innerHTML = html; root.classList.toggle('on', !!name) }
  const toggles = () => `<div class="toggles"><button data-do="sound" aria-label="Sound" aria-pressed="${saved.sound}">${sound(saved.sound)}</button><button data-do="music" aria-label="Music" aria-pressed="${saved.music}">${note(saved.music)}</button></div>`
  const heat = () => `<div class="heat" aria-label="Heat ${saved.heat} of ${HEAT}">${Array.from({ length: HEAT }, (_, i) => `<i class="${i < saved.heat ? 'on' : ''}"></i>`).join('')}</div>`
  const pick = () => `<div class="looks" role="group" aria-label="Your robot">${LOOKS.map((l, i) => `<button data-look="${i}" aria-label="${l.name}" aria-pressed="${saved.look === i}" style="--c:${l.base}"><img alt="" src="${faces.robot(i, 52)}"></button>`).join('')}</div>`
  const named = () => `<label class="name"><span>Your name</span><input data-free maxlength="10" autocomplete="off" spellcheck="false" placeholder="${LOOKS[saved.look].name}" value="${plain(saved.name)}"></label>`
  const home = () => show('home', `${toggles()}<header><h1><span>Tin</span> <span>Riot</span></h1><p>Six robots. Three minutes. One glasshouse.</p></header><main>${pick()}${named()}<button class="big" data-do="play">Play<small>against five bots · heat ${saved.heat}</small></button><button class="second" data-do="friend">Play with a friend</button>${saved.matches ? `<p class="tally">${saved.wins} won of ${saved.matches}</p>` : ''}</main><footer>WASD Labs · <a href="https://github.com/lamemustafa/tin-riot" target="_blank" rel="noopener" data-free>open source</a></footer>`)
  const pause = (together) => show('pause', `<div class="sheet"><h2>${together ? 'Still running' : 'Paused'}</h2>${together ? '<p>Your friend is still in the match.</p>' : ''}${toggles()}<label class="calm"><input data-free type="checkbox" ${saved.calm ? 'checked' : ''}> Less shaking and flashing</label><button class="big" data-do="resume">Back to it</button><button class="second" data-do="leave">Leave the match</button></div>`)
  const over = (r) => show('over', `<div class="sheet"><h2 class="${r.won ? 'won' : ''}">${r.draw ? 'A tie!' : r.won ? (r.team ? 'Your team won' : 'You won') : `You came ${RANK[r.place - 1]}`}</h2><p class="why">${plain(r.why)}</p>${r.change === undefined ? '' : `<div class="heatline"><span>${r.change > 0 ? 'Heat up' : r.change < 0 ? 'Heat down' : `Heat ${saved.heat}`}</span>${heat()}</div>`}<ol class="table">${r.rows.map((f, i) => `<li class="${f.me ? 'me' : ''} ${f.gap ? 'gap' : ''}" style="--c:${faces.color(f.look)};--i:${i}"><img alt="" src="${faces.robot(f.look, 40)}"><b>${plain(f.name)}</b><span>${f.kills} beaten<br>${f.deaths} lost</span><strong>${f.points}</strong></li>`).join('')}</ol>${r.rival ? `<p class="rival"><img alt="" src="${faces.robot(r.rival.look, 40)}"><span>${plain(r.rival.text)}</span></p>` : ''}<button class="big" data-do="again" ${r.wait ? 'disabled' : ''}>${r.wait ? plain(r.wait) : 'Again'}${r.note ? `<small>${plain(r.note)}</small>` : ''}</button><button class="second" data-do="home">Home</button></div>`)
  // Drawing the room again must not take the keyboard away from someone typing a name.
  const keep = (draw) => { const box = document.activeElement?.closest?.('.name input'), at = box?.selectionStart; draw(); if (box) { const now = root.querySelector('.name input'); now?.focus({ preventScroll: true }); now?.setSelectionRange(at, at) } }
  const room = (r) => keep(() => show('room', `<div class="sheet"><h2>Play with a friend</h2><div class="seats">${[0, 1].map((i) => { const p = r.players[i]; return `<div class="${p ? 'in' : ''}" ${p ? `style="--c:${faces.color(p.look)}"` : ''}>${p ? `<img alt="" src="${faces.robot(p.look, 72)}"><b>${plain(p.name)}</b>` : '<span class="wait"></span><b>Waiting</b>'}</div>` }).join('')}</div>${pick()}${named()}<p class="say" role="status">${plain(r.say)}</p>${r.host ? `${r.players[1] ? '' : `<button class="big" data-do="share">Send the link</button><p class="link" data-free>${plain(r.link)}</p>`}<div class="sides" role="group" aria-label="Sides"><button data-do="sides" data-v="team" aria-pressed="${r.sides === 'team'}">Same team<small>you two against two pairs of bots</small></button><button data-do="sides" data-v="free" aria-pressed="${r.sides === 'free'}">Everyone alone<small>you two and four bots</small></button></div>${r.players[1] ? '<button class="big" data-do="start">Start</button>' : ''}` : r.players[1] ? `<p>${r.sides === 'team' ? 'Same team, against two pairs of bots.' : 'Everyone alone, with four bots.'}</p>` : ''}${r.stuck ? '<button class="big" data-do="retry">Try again</button>' : ''}<button class="second" data-do="home">Home</button></div>`, r))
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return
    go.tap?.()
    if (b.dataset.look !== undefined) { save({ look: +b.dataset.look }); for (const q of root.querySelectorAll('[data-look]')) q.setAttribute('aria-pressed', q === b); go.look?.(); return }
    const d = b.dataset.do
    if (d === 'sound' || d === 'music') { save({ [d]: !saved[d] }); b.setAttribute('aria-pressed', saved[d]); b.innerHTML = d === 'sound' ? sound(saved.sound) : note(saved.music); return go.sound?.() }
    go[d]?.(b.dataset.v)
  })
  root.addEventListener('input', (e) => { if (e.target.closest('.name')) { save({ name: e.target.value.trim().slice(0, 10) }); go.named?.() } if (e.target.closest('.calm')) { save({ calm: e.target.checked }); go.calm?.() } })
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.name')) e.target.blur() })
  return { home, pause, over, room, hide: () => show('', ''), get screen() { return screen }, get shown() { return shown } }
}
