// Ticks for a shared match while its tab is hidden, when the browser stops drawing frames. Send true to start, false to stop.
let timer
onmessage = (e) => { clearInterval(timer); if (e.data) timer = setInterval(() => postMessage(0), 16) }
