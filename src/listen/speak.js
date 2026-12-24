// Dot's voice, in its hidden page: turns sentences into sound one after the other and plays them without a gap.
window.voice = (() => {
  let w = null, ctx = null, out = null, ear = null, turn = 0, seq = 0, end = 0, left = 0, talking = false, beat = null; const say = m => window.listen.send({ ...m, voice: true }), wait = new Map(), playing = new Set();
  const ask = m => new Promise((res, rej) => { const id = ++seq; wait.set(id, [res, rej]); w.postMessage({ ...m, id }); });
  function start() { if (talking) return; talking = true; say({ t: 'talking' }); const d = new Float32Array(512); beat = setInterval(() => { ear.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; say({ t: 'mouth', v: Math.min(1, Math.sqrt(s / d.length) * 7) }); }, 55); }
  function rest() { if (left || playing.size || !talking) return; talking = false; clearInterval(beat); say({ t: 'mouth', v: 0 }); say({ t: 'quiet' }); }
  return {
    load: o => { w = new Worker('/voice.js', { type: 'module' }); w.onmessage = ({ data: m }) => { const [res, rej] = wait.get(m.id) || []; wait.delete(m.id); m.t === 'error' ? rej?.(new Error(m.message)) : res?.(m); }; w.onerror = e => { for (const [, rej] of wait.values()) rej(new Error(e.message)); wait.clear(); }; return ask({ t: 'load', ...o, threads: self.crossOriginIsolated ? Math.max(1, Math.min(4, navigator.hardwareConcurrency - 3)) : 1 }).then(() => true); },
    // tone: [speed, pitch, loudness]. The pitch comes from playing it a touch faster or slower, so the speech is made slower or faster to match.
    say: ({ text, voice, lang, tone = [1.05, 1, 1], volume = 1, steps = 4 }) => { const mine = turn; left++; ask({ t: 'speak', text, voice, lang, speed: tone[0] / tone[1], steps }).then(m => {
      if (mine !== turn) return; if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); const c = ctx.createDynamicsCompressor(); ear = ctx.createAnalyser(); ear.fftSize = 512; out.connect(ear); out.connect(c).connect(ctx.destination); } ctx.resume();
      const b = ctx.createBuffer(1, m.wav.length, m.rate); b.copyToChannel(m.wav, 0); const s = ctx.createBufferSource(), g = ctx.createGain(), at = Math.max(ctx.currentTime + .03, end), secs = b.duration / tone[1]; s.buffer = b; s.playbackRate.value = tone[1]; g.gain.value = tone[2] * volume; s.connect(g).connect(out); s.start(at); end = at + secs + .1; playing.add(s); start(); say({ t: 'said', text, ms: m.ms, secs });
      s.onended = () => { playing.delete(s); rest(); };
    }).catch(e => { if (mine === turn) say({ t: 'error', message: String(e.message || e) }); }).finally(() => { if (mine === turn) { left--; rest(); } }); return true; },
    stop: () => { turn++; left = 0; end = 0; for (const s of playing) { s.onended = null; try { s.stop(); } catch { /* not started */ } } playing.clear(); rest(); return true; },
  };
})();
