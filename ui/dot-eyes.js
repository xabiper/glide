'use strict';
// Dot's live view of the screen. A hidden page that keeps the newest picture in memory, so looking costs no time, and that notices when something moves and when it is still again.
// Nothing is saved: each picture replaces the one before it, and the page has no internet.
const EYES = (() => {
  const GW = 160, GH = 100, small = new OffscreenCanvas(GW, GH), sx = small.getContext('2d', { willReadFrequently: true }); let track = null, reader = null, frame = null, gray = null, movedAt = 0, seenAt = 0, masks = [], jobs = new Set(), base = null;
  const wait = ms => new Promise(r => setTimeout(r, ms)), hid = (x, y) => masks.some(m => x >= m[0] && y >= m[1] && x < m[0] + m[2] && y < m[1] + m[3]);
  const grab = f => { sx.drawImage(f, 0, 0, GW, GH); const d = sx.getImageData(0, 0, GW, GH).data, g = new Uint8Array(GW * GH); for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; return g; };
  // how many of the 16000 little squares look different. part: only inside this piece of the screen, 0 to 1
  function diff(a, b, part) { if (!a || !b) return 0; let n = 0; const [x0, y0, x1, y1] = part ? [Math.floor(part[0] * GW), Math.floor(part[1] * GH), Math.ceil((part[0] + part[2]) * GW), Math.ceil((part[1] + part[3]) * GH)] : [0, 0, GW, GH]; for (let y = Math.max(0, y0); y < Math.min(GH, y1); y++) for (let x = Math.max(0, x0); x < Math.min(GW, x1); x++) { const i = y * GW + x; if (Math.abs(a[i] - b[i]) > 13 && !hid((x + .5) / GW, (y + .5) / GH)) n++; } return n; }
  async function watch(r) { for (;;) { const { value: f, done } = await r.read().catch(() => ({ done: true })); if (done || r !== reader) { f?.close(); if (r === reader) stop(); return; } frame?.close(); frame = f; const g = grab(f), n = diff(gray, g); gray = g; seenAt = performance.now(); if (n > 14) movedAt = seenAt; for (const j of [...jobs]) j(); } }
  function stop() { const f = frame; reader = null; track?.stop(); track = null; frame = null; gray = null; f?.close(); }
  return {
    async start(fps = 10) { stop(); const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: fps }, audio: false }); track = s.getVideoTracks()[0]; const r = reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader(); movedAt = performance.now(); watch(r); for (let i = 0; i < 60 && !frame && reader === r; i++) await wait(40); return !!frame; },
    stop, get on() { return !!frame; }, mask(l) { masks = l; },
    // the newest picture, as a JPEG
    async shot(w, h, q = .72) { if (!frame) return ''; const c = new OffscreenCanvas(w, h); c.getContext('2d').drawImage(frame, 0, 0, w, h); const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); },
    keep() { base = gray; return true; }, // what it looks like before something is done
    // back as soon as nothing has moved for a moment. soon: how long to give it to start moving at all
    async still({ quiet = 150, soon = 160, max = 1200 } = {}) { const t0 = performance.now(); await wait(soon); while (performance.now() - t0 < max && performance.now() - movedAt < quiet) await wait(25); return Math.round(performance.now() - t0); },
    // back when something is different from the last keep(). Small things like a clock or a cursor don't count
    async changed({ max = 8000, part = null, least = 34 } = {}) { const t0 = performance.now(), from = base || gray; const is = () => diff(from, gray, part) >= least; if (is()) return true; return new Promise(done => { const j = () => { if (is()) end(true); }, t = setTimeout(() => end(false), Math.max(0, max - (performance.now() - t0))), end = v => { clearTimeout(t); jobs.delete(j); done(v); }; jobs.add(j); api.end = () => end(false); }); },
    end: null,
  };
})(), api = EYES; window.eyes = EYES;
