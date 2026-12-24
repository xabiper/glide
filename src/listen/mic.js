// The microphone, for Dot: one sentence at a time, or (wide) every sentence until it is told to stop. Runs in the same hidden page that hears tabs, which has no internet. The sound stays in memory and is dropped once read.
window.mic = (() => {
  const RATE = 16000, WAIT = 8 * RATE, MAX = 28 * RATE; let ctx, stream, buf = [], len = 0, still = 0, voiced = 0, floor = .006, on = false, turn = 0, wide = false, told = false, waiting = 0;
  const say = m => window.listen.send({ ...m, mic: true }), rms = a => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };
  const close = () => { on = false; stream?.getTracks().forEach(t => t.stop()); stream = null; ctx?.close().catch(() => {}); ctx = null; };
  function end() { // hands over what was said
    if (!on) return; close(); if (voiced < .22 * RATE) { buf = []; return say({ t: 'nothing' }); }
    const a = new Float32Array(len); let o = 0; for (const b of buf) { a.set(b, o); o += b.length; } buf = []; say({ t: 'thinking' }); const id = 'mic' + ++turn, h = ({ data: m }) => { if (m.id !== id) return; worker.removeEventListener('message', h); say(m.t === 'text' ? { t: 'text', text: m.text } : { t: 'error', message: m.message }); }; worker.addEventListener('message', h); worker.postMessage({ t: 'hear', id, audio: a }, [a.buffer]);
  }
  // wide: stays open, hands over each sentence and goes on. Only the last moment before someone speaks is kept.
  function hand() {
    const a = new Float32Array(len); let o = 0; for (const b of buf) { a.set(b, o); o += b.length; } buf = []; len = still = voiced = 0; told = false; if (waiting > 2) return say({ t: 'nothing' });
    const id = 'mic' + ++turn, h = ({ data: m }) => { if (m.id !== id) return; worker.removeEventListener('message', h); waiting--; if (on && wide) say(m.t === 'text' ? { t: 'text', text: m.text } : { t: 'nothing' }); }; waiting++; worker.addEventListener('message', h); worker.postMessage({ t: 'hear', id, audio: a }, [a.buffer]);
  }
  function takeWide(a) {
    const r = rms(a), loud = r > Math.max(.006, floor * 2.4); if (!loud) floor = Math.min(.05, floor * .92 + r * .08); else if (len > 6 * RATE) floor += (Math.min(.05, r) - floor) * .008; /* a fan or music: get used to it */ buf.push(a); len += a.length; if (loud) { voiced += a.length; still = 0; if (told) say({ t: 'level', v: r }); } else still += a.length;
    if (voiced < .3 * RATE) { if (still > .7 * RATE) voiced = 0; while (!voiced && len > .8 * RATE && buf.length > 1) len -= buf.shift().length; return; }
    if (!told) { told = true; say({ t: 'hearing' }); } if (still > 1.05 * RATE || len > 20 * RATE) hand();
  }
  function take(a) {
    if (on && wide) return takeWide(a); if (!on) return; const r = rms(a), loud = r > Math.max(.006, floor * 2.4); if (!loud) floor = Math.min(.05, floor * .92 + r * .08); say({ t: 'level', v: r }); buf.push(a); len += a.length; if (loud) { voiced += a.length; still = 0; } else still += a.length;
    if (voiced < .22 * RATE) { if (len >= WAIT) return end(); if (still > RATE) { voiced = 0; } while (len > 6 * RATE && buf.length > 5) { len -= buf[0].length; buf.shift(); quiet += a.length; } if (quiet + len > WAIT) end(); return; } // nothing said yet: keep only the last moments
    if (still > 1.15 * RATE || len > MAX) end();
  }
  let quiet = 0;
  return {
    async start(file, all) {
      if (on) close(); wide = !!all; told = false; waiting = 0; buf = []; len = still = voiced = quiet = 0; floor = .006; on = true; const mine = ++turn;
      if (file) { const c = new OfflineAudioContext(1, RATE, RATE), a = (await c.decodeAudioData(await (await fetch(file)).arrayBuffer())).getChannelData(0); say({ t: 'on' }); for (let i = 0; i + 1600 <= a.length; i += 1600) take(a.slice(i, i + 1600)); for (let i = 0; i < (wide ? 15 : 100) && on; i++) take(new Float32Array(1600)); return true; } // tests
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!on || mine !== turn) { s.getTracks().forEach(t => t.stop()); return false; } stream = s; s.getAudioTracks()[0].onended = () => { if (on && stream === s) { close(); say({ t: 'error', message: 'NotFoundError: the microphone went away' }); } };
      ctx = new AudioContext({ sampleRate: RATE }); await ctx.audioWorklet.addModule('/tap.js'); if (!on) return close(); const n = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); n.port.onmessage = e => take(e.data); ctx.createMediaStreamSource(s).connect(n); await ctx.resume(); say({ t: 'on' }); return true;
    },
    enough: () => (wide ? voiced && hand() : end(), true), stop: () => (close(), buf = [], true),
  };
})();
