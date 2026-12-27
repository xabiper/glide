// The microphone, for Dot: one sentence at a time, or (wide) every sentence until it is told to stop. Runs in the same hidden page that hears tabs, which has no internet. The sound stays in memory and is dropped once read.
window.mic = (() => {
  const RATE = 16000, WAIT = 8 * RATE, MAX = 28 * RATE; let ctx, stream, buf = [], len = 0, still = 0, voiced = 0, floor = .006, on = false, turn = 0, wide = false, told = false, waiting = 0, early = null, busy = 0, jobs = 0, dead = 0;
  const say = m => window.listen.send({ ...m, mic: true }), rms = a => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };
  const close = () => { on = false; stream?.getTracks().forEach(t => t.stop()); stream = null; ctx?.close().catch(() => {}); ctx = null; };
  // Reads one piece: the words, and what kind of sound it was when the sound detector is there.
  const gone = new Map(), known = new WeakSet(), hook = w => { if (known.has(w)) return; known.add(w); w.addEventListener('message', ({ data: m }) => { gone.get(m.id)?.(m); gone.delete(m.id); }); };
  let sleep = null; const later = () => { clearTimeout(sleep); sleep = setTimeout(() => busy || waiting || gone.size || told || on && !wide ? later() : window.nap(), api.nap); };
  const job = (t, audio) => new Promise(done => { const id = 'mic' + ++jobs; gone.set(id, done); worker.postMessage({ t, id, audio, hint: api.hint }); });
  async function read(audio) { later(); window.rouse(); hook(await window.booted); /* the model may still be loading while they already talk */ const w = await job('hear', audio), k = window.tags && (w.text || '').split(/\s+/).length < 9 ? await job('tag', audio) : null; /* a whole sentence speaks for itself, a sound or a few words don't */ return w.t === 'text' ? { t: 'text', text: w.text, tags: k?.tags || [], ms: w.ms + (k?.ms || 0) } : { t: 'error', message: w.message }; }
  const join = () => { const a = new Float32Array(len); let o = 0; for (const b of buf) { a.set(b, o); o += b.length; } return a; };
  // Starts reading as soon as it gets quiet. If they go on talking that try is thrown away, otherwise the answer is there sooner.
  // What that try says also tells how long to wait: “open the” is not finished, “Open Roblox.” is.
  let sofar = null; const MORE = /(?:^|[\s,])(?:and|or|but|to|the|a|an|my|your|of|with|for|from|um+|uh+|because|if|is|are|i|i[’']m|can you|could you|its|it[’']s|then|also|like)\W*$|,\s*$|(?:\.\.\.|…)$/i, DONE = /[\p{L}\p{N}][.!?]+["”’)]*$/u;
  const pause = () => (sofar === null ? 1.15 : MORE.test(sofar) ? 2.3 : DONE.test(sofar) ? .72 : 1.05) * RATE;
  function peek(min) { if (!early && voiced >= min * RATE && still >= .36 * RATE && busy < 1) { busy++; sofar = null; const mine = early = read(join()); mine.then(m => { if (early === mine && m.t === 'text') sofar = m.text; }); mine.finally(() => busy--); } }
  const result = () => { const r = early || read(join()); early = null; sofar = null; return r; };
  function end() { // hands over what was said
    if (!on) return; close(); if (voiced < .22 * RATE) { buf = []; early = null; return say({ t: 'nothing' }); }
    const mine = turn, r = result(); buf = []; say({ t: 'thinking' }); r.then(m => { if (mine === turn) say(m); });
  }
  // wide: stays open, hands over each sentence and goes on. Only the last moment before someone speaks is kept.
  function hand() {
    const mine = turn, r = waiting > 2 ? null : result(); buf = []; len = still = voiced = 0; told = false; early = null; if (!r) return say({ t: 'nothing' });
    waiting++; r.then(m => { waiting--; if (on && wide && mine === turn) say(m.t === 'text' ? m : { t: 'nothing' }); });
  }
  function takeWide(a) {
    const r = rms(a), loud = r > Math.max(.006, floor * 2.4); if (!loud) floor = Math.min(.05, floor * .92 + r * .08); else if (len > 6 * RATE) floor += (Math.min(.05, r) - floor) * .008; /* a fan or music: get used to it */ buf.push(a); len += a.length; if (loud) { voiced += a.length; still = 0; early = null; sofar = null; if (told) say({ t: 'level', v: r }); } else still += a.length;
    if (voiced < .3 * RATE) { if (still > .7 * RATE) voiced = 0; while (!voiced && len > .8 * RATE && buf.length > 1) len -= buf.shift().length; return; }
    if (!told) { told = true; window.rouse(); say({ t: 'hearing' }); } peek(.3); if (still > pause() || len > 20 * RATE) hand();
  }
  // A room is never perfectly silent. Only zeros means a switched off or wrong microphone, and that is worth saying once.
  function alive(a) { if (dead < 0) return; if (a.some(v => v !== 0)) { dead = -1; return; } dead += a.length; if (dead > 4 * RATE) { dead = -1; say({ t: 'silent' }); } }
  function take(a) {
    if (on) alive(a);
    if (on && wide) return takeWide(a); if (!on) return; const r = rms(a), loud = r > Math.max(.006, floor * 2.4); if (!loud) floor = Math.min(.05, floor * .92 + r * .08); say({ t: 'level', v: r }); buf.push(a); len += a.length; if (loud) { voiced += a.length; still = 0; early = null; sofar = null; } else still += a.length;
    if (voiced < .22 * RATE) { if (len >= WAIT) return end(); if (still > RATE) { voiced = 0; } while (len > 6 * RATE && buf.length > 5) { len -= buf[0].length; buf.shift(); quiet += a.length; } if (quiet + len > WAIT) end(); return; } // nothing said yet: keep only the last moments
    peek(.22); if (still > pause() || len > MAX) end();
  }
  let quiet = 0;
  const api = {
    hint: '', nap: 45e3, // milliseconds of quiet before the model is let go
    async start(file, all) {
      if (on) close(); wide = !!all; told = false; waiting = 0; early = null; buf = []; len = still = voiced = quiet = 0; floor = .006; dead = file ? -1 : 0; on = true; const mine = ++turn; window.rouse(); later();
      if (file) { const c = new OfflineAudioContext(1, RATE, RATE), a = (await c.decodeAudioData(await (await fetch(file)).arrayBuffer())).getChannelData(0); say({ t: 'on' }); for (let i = 0; i + 1600 <= a.length; i += 1600) take(a.slice(i, i + 1600)); for (let i = 0; i < (wide ? 15 : 100) && on; i++) take(new Float32Array(1600)); return true; } // tests
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!on || mine !== turn) { s.getTracks().forEach(t => t.stop()); return false; } stream = s; s.getAudioTracks()[0].onended = () => { if (on && stream === s) { close(); say({ t: 'error', message: 'NotFoundError: the microphone went away' }); } };
      ctx = new AudioContext({ sampleRate: RATE }); await ctx.audioWorklet.addModule('/tap.js'); if (!on) return close(); const n = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); n.port.onmessage = e => take(e.data); ctx.createMediaStreamSource(s).connect(n); await ctx.resume(); say({ t: 'on' }); return true;
    },
    enough: () => (wide ? voiced && hand() : end(), true), stop: () => (turn++, close(), buf = [], early = null, true),
  };
  return api;
})();
