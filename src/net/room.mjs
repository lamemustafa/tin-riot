import { joinRoom } from 'trystero'
// Two phones find each other through public relays, which only pass on a sealed "hello". After that they talk directly.
// The link's code never leaves the two phones: relays see part of it as a room name, and the whole of it seals the hello.
const RELAYS = ['wss://relay.notoshi.win', 'wss://relay.snort.social', 'wss://nostr-01.yakihonne.com', 'wss://relay.minibolt.info', 'wss://relay.nostr.net', 'wss://relay.primal.net']
// These tell a phone its own public address. The Safari engine we test with gets no answer when a server is given by name,
// and an answer at once when it is given by number, so the first is listed both ways.
const ICE = [{ urls: ['stun:162.159.207.0:3478', 'stun:[2606:4700:49::]:3478', 'stun:stun.cloudflare.com:3478'] }, { urls: 'stun:stun.l.google.com:19302' }]
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// Trystero needs this; phones from before 2024 do not have it.
Promise.withResolvers ??= function () { let resolve, reject; const promise = new this((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => LETTERS[n % LETTERS.length]).join('')
export const codeIn = (hash) => /^#([A-HJKMNP-Z2-9]{10})$/.exec(hash)?.[1] || null

// on: { join(peer), leave(peer), talk(message, peer), fast(buffer, peer), trouble(code) }
export function createRoom(code, on, { relays = RELAYS, join = joinRoom } = {}) {
  let room, talk, slow, closed = false, turn = 0, lines = new Map()
  function open() {
    const mine = ++turn; lines = new Map()
    room = join({ appId: 'wasd-labs-tin-riot-2', password: code, relayConfig: { urls: relays, redundancy: relays.length }, rtcConfig: { iceServers: ICE } }, code.slice(0, 5))
    const live = (fn) => (...a) => { if (mine === turn && !closed) fn(...a) }
    talk = room.makeAction('talk'); slow = room.makeAction('fast')
    talk.onMessage(live((m, { peerId }) => { if (m && typeof m === 'object') on.talk(m, peerId) }))
    slow.onMessage(live((b, { peerId }) => on.fast(b instanceof ArrayBuffer ? b : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), peerId)))
    room.onPeerJoin(live(({ peerId }) => { wire(peerId, mine); on.join(peerId) }))
    room.onPeerLeave(live(({ peerId }) => { lines.get(peerId)?.close(); lines.delete(peerId); on.leave(peerId) }))
    room.onError(live((e) => on.trouble(e.code)))
  }
  // A second line beside the library's own: late packets are dropped rather than waited for.
  function wire(peer, mine) {
    const link = room.getPeers()[peer]?.connection; if (!link) return
    try {
      const line = link.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 })
      line.binaryType = 'arraybuffer'; line.onmessage = (e) => { if (mine === turn && !closed && e.data instanceof ArrayBuffer) on.fast(e.data, peer) }
      lines.set(peer, line)
    } catch {}
  }
  open()
  return {
    tell: (message, peer) => talk.send(message, { target: peer }).catch(() => {}),
    send(buffer, peer) {
      const line = lines.get(peer)
      if (line?.readyState === 'open') { if (line.bufferedAmount < 48000) line.send(buffer) } else if (!line) slow.send(buffer, { target: peer }).catch(() => {})
    },
    async again() { const old = room; turn++; await Promise.race([old.leave().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); if (!closed) open() },
    close() { closed = true; turn++; room.leave().catch(() => {}) },
  }
}
