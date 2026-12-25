'use strict';
/* The cheats that reach into the game itself, inside the page. cheats.js hands over what is in the game's memory; from that this finds the game's own scene, lights, picture effects, player and supplies.
   Everything is put back when it is switched off. What isn't found is simply not offered. */
function deep() {
  const K = window[Symbol.for('glide.cheats')]; if (!K || K.dig) return; const { own, mine } = K.inner, now = () => own.now.call(performance), num = v => typeof v === 'number' && Number.isFinite(v), safe = f => { try { return f(); } catch { return undefined; } };
  let st = { bright: 0, fx: false, walk: 1, jump: 1, fly: false, clip: false, inf: false };
  const R = new Map(), comps = new Set(), bab = new Set(), pcs = new Set(), waves = new WeakMap(); let vecs = [], vys = [], goods = [], lit = false, dug = 0, eye = null, scene3 = null; // R: three.js renderers -> their own render

  /* ---- looking through what the game keeps ---- */
  const HAVE = /^(cur(rent)?_?)?(ammo|bullets?|shells|arrows|grenades?|rockets|missiles|mag(azine)?(_?ammo)?|clip_?ammo|reserve(_?ammo)?|ammo_?(count|left|in_?(clip|mag)|reserve|total)|bullets_?left|health|hp|hit_?points|life|lives|lives_?left|hearts|shields?|armou?r|mana|mp|energy|stamina|fuel|gas|nitro|boosts?|oxygen|air|battery|hunger|food|water|thirst|coins?|gold|money|cash|gems?|diamonds?|credits|keys|bombs|potions?|moves_?left|time_?(left|remaining)|remaining_?time|jumps_?left)$/i, VITAL = /health|hp|hit|life|lives|heart|shield|armou?r/i, ME = /^(this|my|local|main|the)?_?(player|hero|me|self|myself|character|char|avatar|user|ship|car|pc)(1|one|_?(state|data|stats|obj|object|controller))?$/i;
  const own1 = (o, k) => { const d = Object.getOwnPropertyDescriptor(o, k); return d && 'value' in d ? d.value : undefined; }, vec = o => num(own1(o, 'x')) && num(own1(o, 'y')) || num(own1(o, '_x')) && num(own1(o, '_y')) && num(o.x) && num(o.y);
  K.dig = (list, lex) => {
    const end = now() + 2600, V = [], G = [], Y = [], people = new WeakSet(), chart = new Map(); let n = 0; const kin = o => Object.keys(o).sort().join(), person = (o, d) => { if (!o || typeof o !== 'object' || people.has(o) || o instanceof Node) return; people.add(o); if (d) for (const k of Object.keys(o).slice(0, 80)) { const v = own1(o, k); if (v && typeof v === 'object' && !Array.isArray(v)) person(v, d - 1); } };
    const thing = o => {
      if (typeof o.render === 'function' && o.domElement instanceof HTMLCanvasElement && !Array.isArray(o.passes)) { if (!R.has(o)) R.set(o, null); return; }
      if (Array.isArray(o.passes) && typeof o.addPass === 'function') { comps.add(o); return; } if (Array.isArray(o.meshes) && Array.isArray(o.lights) && typeof o.registerBeforeRender === 'function') { bab.add(o); return; } if (o.graphicsDevice && o.root && o.scene && typeof o.tick !== 'undefined' && o.systems) pcs.add(o);
    };
    for (const [k, [g, s]] of Object.entries(lex || {})) { const v = safe(g); if (num(v) && HAVE.test(k)) G.push({ n: k, get: g, set: s, me: true, h: null }); else if (v && typeof v === 'object' && ME.test(k)) person(v, 2); }
    const L = list || []; for (const o of L) {
      if (!(++n & 1023) && now() > end) break; if (!o || mine.has(o) || o === L || o === lex) continue;
      try {
        if (Array.isArray(o) || ArrayBuffer.isView(o) || o instanceof Node || o instanceof Event || o === window) continue; const ks = Object.keys(o); if (ks.length < 2 && !ks.length) continue; if (ks.length > 400 || 'aliceblue' in o) continue;
        if (ks.length < 60 && vec(o)) V.push(o); thing(o);
        for (const k of ks) { if (k.length > 24 || /^[kK]ey_?[A-Z]$/.test(k)) continue; if (HAVE.test(k)) { const v = own1(o, k), d = Object.getOwnPropertyDescriptor(o, k); if (num(v) && d.writable && !(o instanceof Function)) { G.push({ n: k, o, get: () => o[k], set: x => { o[k] = x; }, h: null }); const c = k + '|' + (o.constructor?.name === 'Object' ? kin(o) : o.constructor?.name || ''); chart.set(c, (chart.get(c) || 0) + 1); G[G.length - 1].c = c; } } else if (ME.test(k)) { const v = own1(o, k); if (v && typeof v === 'object') person(v, 2); } else if (/^_?(v|vel|velocity|speed|d)_?y$/i.test(k) && num(o[k])) Y.push([o, k]); }
        if (/^(Player|Hero|LocalPlayer|MainPlayer)$/.test(o.constructor?.name || '')) person(o, 2);
      } catch { /* something that doesn't want to be looked at */ }
    }
    for (const k of ['player', 'hero', 'me', 'character']) person(safe(() => window[k]), 2); const held = new Map(goods.filter(g => g.h !== null).map(g => [g.o || g.n, g]));
    goods = G.filter(g => { const many = chart.get(g.c) || 1; g.me ||= people.has(g.o); return g.me || many === 1 || many <= 3 && !VITAL.test(g.n); }).slice(0, 60); { const mineOnly = new Set(goods.filter(g => g.me).map(g => g.n.toLowerCase())); goods = goods.filter(g => g.me || !mineOnly.has(g.n.toLowerCase())).slice(0, 24); } // more than one of these, and one is the player's: the others belong to somebody else
    for (const g of goods) { mine.add(g); const was = held.get(g.o || g.n); if (was && was.n === g.n) g.h = was.h; } mine.add(goods); vecs = V.slice(0, 2.5e5); vys = Y.slice(0, 5000); mine.add(vecs); mine.add(vys); dug++; me = null; free = false; tries = 0; learn = null; apply(); return K.seen();
  };

  /* ---- three.js: its picture goes through here, so there can be a lamp in the scene while it is drawn, and only then ---- */
  const lamps = new WeakMap(), fogs = new Map(), shaded = new WeakMap();
  const lamp = s => { // light from all sides, a little stronger from above and from one side, so you still see the shape of things. It makes no shadows
    if (lamps.has(s)) return lamps.get(s); let l = null, some = null, col = null; safe(() => s.traverse(o => { if (o.isHemisphereLight) some ||= o; col ||= o.isLight ? o.color : (Array.isArray(o.material) ? o.material[0] : o.material)?.color; })); const T = window.THREE;
    l = safe(() => new some.constructor(0xffffff, 0xffffff, 1)) || safe(() => new T.HemisphereLight(0xffffff, 0xffffff, 1)) || safe(() => { let C = null, P = Object.getPrototypeOf(s); while (P && !Object.prototype.hasOwnProperty.call(P, 'updateMatrixWorld')) P = Object.getPrototypeOf(P); C = P.constructor; const x = new C(); x.color = col.clone(); x.groundColor = col.clone(); x.isLight = x.isHemisphereLight = true; x.type = 'HemisphereLight'; return x; }) || null;
    if (l && safe(() => { l.color.r = l.color.g = l.color.b = 1; l.groundColor.r = l.groundColor.g = l.groundColor.b = .48; l.position.x = .55; l.position.y = 1; l.position.z = .3; return true; })) mine.add(l); else l = null; lamps.set(s, l); return l;
  };
  // Fullbright: nothing is dark and nothing throws a shadow. The game's own lamps go to nothing, and with them all shadows, and that one soft light does the rest.
  const takes = s => { if (!shaded.has(s) || now() - shaded.get(s).t > 2000) { let y = 0, odd = false; const l = [], m = new Set(); safe(() => s.traverse(o => { if (o.isLight && num(o.intensity)) l.push(o); if (o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) for (const x of [].concat(o.material || [])) { if (x.isMeshStandardMaterial || x.isMeshPhongMaterial || x.isMeshLambertMaterial || x.isMeshToonMaterial) { y++; m.add(x); } else if (x.lights) { y++; odd = true; } } })); shaded.set(s, { t: now(), y, l, m, odd }); } return shaded.get(s).y > 0; };
  const old3 = r => r.useLegacyLights === true || r.physicallyCorrectLights === false || !('useLegacyLights' in r) && ('gammaFactor' in r || 'gammaInput' in r), full = () => st.bright <= 2.2 ? st.bright / 2.2 : (st.bright / 2.2) ** .9, clean = x => !!(x.fx || x.bright); // newer versions of three.js count light differently, by pi
  const FLAT = [['metalness', 0], ['aoMapIntensity', 0], ['lightMapIntensity', 0], ['envMapIntensity', 0], ['reflectivity', 0]];
  function flatten(r, s, l) { // only while the picture is drawn
    const h = shaded.get(s), back = []; const to = (o, k, v) => { back.push([o, k, o[k]]); o[k] = v; }; l.groundColor.r = l.groundColor.g = l.groundColor.b = .48; l.intensity = 1.15 * full() * (old3(r) ? 1 : Math.PI); for (const x of h.l) to(x, 'intensity', h.odd ? x.intensity * .5 : 0); for (const m of h.m) for (const [k, v] of FLAT) if (num(m[k]) && m[k] !== v && (k !== 'reflectivity' || m.envMap)) to(m, k, v); s.children.push(l); lit = true;
    return () => { for (let i = back.length - 1; i >= 0; i--) back[i][0][back[i][1]] = back[i][2]; const i = s.children.lastIndexOf(l); if (i >= 0) s.children.splice(i, 1); };
  }
  /* Many games film their world into a picture and then draw that picture on the screen through a lens of their own: fish eye, old video tape, dirt, dark edges.
     Without effects the picture as it was filmed is shown instead, and the words the game had laid over it are put back. */
  const films = new WeakMap(), shot = new WeakSet(); let handled = false, words = null, wordsAt = 0, probe = null;
  const pane = (s, c) => { // the one flat sheet that shows a filmed picture
    if (!c || c.isPerspectiveCamera || !s) return null; let m = null, n = 0; if (s.isMesh) m = s; else { if (!s.children || s.children.length > 4) return null; safe(() => s.traverseVisible(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { n++; m = o; } })); if (n !== 1) return null; }
    return m?.isMesh && !Array.isArray(m.material) && (m.geometry?.attributes?.position?.count || 0) <= 6 ? m : null;
  };
  const inks = (m, a = m.material) => { const l = []; if (a?.map) l.push(a.map); for (const u of Object.values(a?.uniforms || {})) for (const v of [].concat(u?.value ?? [])) if (v && v.isTexture) l.push(v); return l; };
  const letters = (r, m, a) => { // words painted on a see-through canvas
    const c = inks(m, a).map(t => t.image).find(i => i instanceof HTMLCanvasElement && i.width >= 200 && i.height >= 100 && i !== r.domElement), t = now(); if (!c) { words?.remove(); return; } if (t - wordsAt < 60 && words?.isConnected) return; wordsAt = t;
    if (!probe) { probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); probe.canvas.width = probe.canvas.height = 12; } if (words?.from !== c) { probe.clearRect(0, 0, 12, 12); probe.drawImage(c, 0, 0, 12, 12); const d = probe.getImageData(0, 0, 12, 12).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; if (n > 80) { words?.remove(); return; } }
    if (!words) { words = document.createElement('canvas'); words.setAttribute('aria-hidden', 'true'); } const e = r.domElement, b = e.getBoundingClientRect(); words.from = c; if (words.width !== c.width || words.height !== c.height) { words.width = c.width; words.height = c.height; } const x = words.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(c, 0, 0);
    words.style.cssText = `position:fixed!important;inset:auto!important;margin:0!important;left:${b.left}px!important;top:${b.top}px!important;width:${b.width}px!important;height:${b.height}px!important;pointer-events:none!important;background:none!important;display:block!important`; if (words.previousSibling !== e) e.after(words);
  };
  const VERT = raw => `${raw ? 'precision highp float;attribute vec2 uv;' : ''}varying vec2 v;varying float g;uniform sampler2D t;uniform float eyes;void main(){v=uv;g=1.;if(eyes>.5){float a=0.;for(int i=0;i<64;i++){float x=mod(float(i),8.),y=floor(float(i)/8.);a+=log(.0004+dot(texture2D(t,vec2(x+.5,y+.5)/8.).rgb,vec3(.3,.6,.1)));}g=clamp(.13/exp(a/64.),1.,30.);}gl_Position=vec4(uv*2.-1.,0.,1.);}`;
  const FRAG = `precision highp float;varying vec2 v;varying float g;uniform sampler2D t;uniform float lin,ex;void main(){vec3 c=max(texture2D(t,v).rgb,0.)*g*ex;c=mix(c,.6+.4*(1.-exp(-(c-.6)/.4)),step(.6,c));c=mix(c,mix(c*12.92,1.055*pow(c+1e-6,vec3(1./2.4))-.055,step(.0031308,c)),lin);gl_FragColor=vec4(c,1.);}`;
  const lens = (r, s, c) => { // a plain sheet instead of the game's own lens
    const f = films.get(r), m = f?.to && !handled && now() - f.t < 1000 && now() - f.live > 200 && pane(s, c), a = m && m.material; if (!a || !(a.isShaderMaterial || a.isRawShaderMaterial) || !m.geometry.attributes.uv || !inks(m).some(t => shot.has(t))) return null; const t = [].concat(f.to.textures || f.to.texture)[0]; if (!t) return null;
    if (!f.mat) { f.mat = safe(() => { let C = a.constructor; while (Object.getPrototypeOf(C)?.prototype?.isShaderMaterial || Object.getPrototypeOf(Object.getPrototypeOf(C)?.prototype || {})?.isShaderMaterial) C = Object.getPrototypeOf(C); return new C({ uniforms: { t: { value: null }, lin: { value: 1 }, ex: { value: 1 }, eyes: { value: 0 } }, vertexShader: VERT(!!a.isRawShaderMaterial), fragmentShader: FRAG, depthTest: false, depthWrite: false }); }) || null; if (!f.mat) return null; f.mat.toneMapped = false; mine.add(f.mat); }
    const u = f.mat.uniforms; u.t.value = t; u.lin.value = t.encoding === 3001 ? 0 : 1; u.ex.value = r.toneMapping ? r.toneMappingExposure || 1 : 1; u.eyes.value = !st.bright && (t.type === 1016 || t.type === 1015) ? 1 : 0; // a picture with this much range means that the game's lens also sets how bright it gets, so this has to do that too
    m.material = f.mat; safe(() => letters(r, m, a)); return () => { m.material = a; };
  };
  const film = (r, s, c, to) => { // remembers the filmed picture of the world: the biggest one
    let f = films.get(r); if (!f) films.set(r, f = { t: 0, live: -1e9, size: 0 }); if (!to) { if (c.isPerspectiveCamera) f.live = now(); return; } const z = (to.width || 0) * (to.height || 0); if (z >= f.size || now() - f.t > 400) { f.to = to; f.t = now(); f.size = z; }
  };
  function through(r, o) {
    return function render(s, c) {
      const flat = pane(s, c), to = clean(st) ? safe(() => r.getRenderTarget()) : undefined; if (to) for (const t of [].concat(to.textures || to.texture || [])) shot.add(t);
      const plain = to === null && flat ? lens(r, s, c) : null; if (to !== undefined && !flat && s?.isScene && c?.isCamera && !s.overrideMaterial) film(r, s, c, to);
      if (!flat && s?.isScene && c?.isCamera) { if (!scene3 || s === scene3 || (s.children?.length || 0) >= (scene3.children?.length || 0) || now() - eyeAt > 1000) { scene3 = s; if (c.isPerspectiveCamera || !eye) eye = c; eyeAt = now(); } }
      const l = st.bright && !flat && s?.isScene && takes(s) && lamp(s); if (clean(st) && s?.fog) { fogs.set(s, s.fog); s.fog = null; }
      let ghost = null; if (free && st.fly && c === eye && drift) ghost = shift(c, 1); const wide = st.fx && c?.isPerspectiveCamera && c.fov > 95 && c.updateProjectionMatrix ? c.fov : 0; if (wide) { c.fov = 80; c.updateProjectionMatrix(); }
      const back = l && Array.isArray(s.children) ? flatten(r, s, l) : null; try { return o.apply(this, arguments); } finally { plain?.(); back?.(); if (ghost) ghost(); if (wide) { c.fov = wide; c.updateProjectionMatrix(); } }
    };
  }
  let eyeAt = 0; const wrap3 = on => { for (const [r, o] of R) { if (on && !o) { const f = r.render, w = through(r, f); R.set(r, { f, w, own: Object.prototype.hasOwnProperty.call(r, 'render') }); r.render = w; } else if (!on && o) { if (r.render === o.w) { if (o.own) r.render = o.f; else delete r.render; } R.set(r, null); } } };
  const fogBack = () => { for (const [s, f] of fogs) if (!s.fog) s.fog = f; fogs.clear(); };

  /* ---- Babylon and PlayCanvas ---- */
  const backs = [], given = new WeakSet(); const swap = (o, k, v) => { if (o && k in o && o[k] !== v) { const was = o[k]; o[k] = v; backs.push([o, k, was]); return true; } return false; }, restore = tag => { for (let i = backs.length - 1; i >= 0; i--) if (backs[i][3] === tag) { const [o, k, w] = backs.splice(i, 1)[0]; safe(() => { o[k] = w; }); } }, tagged = (tag, f) => { const n = backs.length; safe(f); for (let i = n; i < backs.length; i++) backs[i][3] = tag; return backs.length > n; };
  const others = () => {
    if (st.bright) { if (tagged('lit', () => { for (const s of bab) for (const m of s.materials || []) { if ('disableLighting' in m) { const c = !m.disableLighting && !given.has(m.emissiveColor) && m.diffuseColor?.clone?.(); if (c) { for (const k of ['r', 'g', 'b']) c[k] = Math.min(1, c[k] * full() * .68); given.add(c); swap(m, 'emissiveColor', c); } } else if ('albedoColor' in m && !given.has(m.emissiveColor)) { const c = m.albedoColor?.clone?.(); if (c) { for (const k of ['r', 'g', 'b']) c[k] = Math.min(1, c[k] * full() * .68); given.add(c); if (m.albedoTexture && !m.emissiveTexture) swap(m, 'emissiveTexture', m.albedoTexture); swap(m, 'emissiveColor', c); } } for (const s of bab) for (const x of s.lights || []) { swap(x, 'shadowEnabled', false); const v = Math.min(x.intensity, .38 / s.lights.length); if (x.intensity > v) swap(x, 'intensity', v); } } for (const a of pcs) { const c = a.scene.ambientLight; if (c && num(c.r)) { for (const k of ['r', 'g', 'b']) swap(c, k, full() * .62); for (const x of a.root.findComponents?.('light') || []) { if (x.castShadows) swap(x, 'castShadows', false); if (x.intensity > .4) swap(x, 'intensity', .4); } } } })) lit = true; } if (clean(st)) tagged('fx', () => { for (const s of bab) swap(s, 'fogEnabled', false); for (const a of pcs) { swap(a.scene, 'fog', 'none'); if (a.scene.rendering) swap(a.scene.rendering, 'fog', 'none'); } });
  };

  /* ---- other 3D games: the light they send to the graphics chip. Unity and PlayCanvas have fixed names for it ---- */
  const LIGHTS = [[/^(unity_SHA[rgb])$/, 4, b => [.12, .2, .07, .74].map(v => v * b / 2.2)], [/^(unity_SH(B[rgb]|C)|_LightColor0|_MainLightColor)$/, 4, () => [0, 0, 0, 0]], [/^(glstate_lightmodel_ambient|unity_Ambient(Sky|Equator|Ground))$/, 4, b => [b / 2.2, b / 2.2, b / 2.2, 1]], [/^unity_FogParams$/, 4, () => [0, 0, 0, 1]], [/^(light_globalAmbient|uAmbientColor|uAmbientLight|u_ambient(Light|Color)?|ambientLight)$/, 3, b => [b / 2.2, b / 2.2, b / 2.2]], [/^(fog_density|uFogDensity|u_fogDensity)$/, 1, () => [0]]], progs = new WeakMap(), touched = new Map(); let glLit = 0;
  K.tune = g => { // before something is drawn
    if (!st.bright || R.size) return; const p = g.getParameter(0x8B8D); if (!p) return; let l = progs.get(p); if (!l) { l = []; const n = g.getProgramParameter(p, 0x8B86); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i), m = a && LIGHTS.find(x => x[0].test(a.name)); if (m && a.type === [0, 0x1406, 0, 0x8B51, 0x8B52][m[1]]) { const at = g.getUniformLocation(p, a.name); if (at) l.push({ at, w: m[1], f: m[2] }); } } progs.set(p, l); if (l.length) glLit++; } if (!l.length) return;
    if (!touched.has(p)) touched.set(p, { g, l: l.map(u => ({ u, was: g.getUniform(p, u.at) })) }); for (const u of l) g[`uniform${u.w}fv`](u.at, u.f(st.bright)); lit = true;
  };
  const glBack = () => { for (const [p, { g, l }] of touched) safe(() => { const cur = g.getParameter(0x8B8D); g.useProgram(p); for (const { u, was } of l) g[`uniform${u.w}fv`](u.at, typeof was === 'number' ? [was] : was); g.useProgram(cur); }); touched.clear(); };

  /* ---- effects over the picture: blur, glow, shake, red flashes ---- */
  let sheet = null, fxT = 0; const OFF = 'data-glide-off';
  function passes(on) { handled = false;
    for (const c of comps) { if (!on) continue; const l = c.passes, base = p => p.scene && p.camera && ('overrideMaterial' in p && 'clearDepth' in p || p.isRenderPass || /^RenderPass$/.test(p.name || p.constructor?.name)), plain = p => p.isOutputPass || /Output|Gamma|FXAA|SMAA|Copy|ColorSpace/i.test((p.name || '') + (p.constructor?.name || '')) || p.uniforms && Object.keys(p.uniforms).every(k => /^(tDiffuse|resolution|opacity)$/.test(k)), keep = l.filter(p => base(p) || plain(p)); if (!keep.some(base)) continue; handled = true;
      tagged('fx', () => { for (const p of l) if (!keep.includes(p) && p.enabled !== false) swap(p, 'enabled', false); const last = keep.filter(p => p.enabled !== false).pop(); if (last && backs.some(b => b[0].renderToScreen === true && l.includes(b[0]) && b[0] !== last)) swap(last, 'renderToScreen', true); }); }
    if (on) tagged('fx', () => { for (const s of bab) swap(s, 'postProcessesEnabled', false); for (const a of pcs) for (const c of a.root.findComponents?.('camera') || []) if (c.postEffectsEnabled) swap(c, 'postEffectsEnabled', false); });
  }
  function overlays() { // see-through things that lie over the whole game and only colour it. Nothing with words, buttons or pictures you need
    const cv = [...document.querySelectorAll('canvas')].map(c => c.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; if (!cv || !cv.width) return; const X = [.12, .5, .88], hit = new Set(); let n = 0;
    for (const e of document.body?.getElementsByTagName('*') || []) { if (++n > 3000) break; if (e.hasAttribute(OFF) || e.tagName === 'CANVAS' || e.tagName === 'VIDEO' || e.tagName === 'IFRAME' || e.childElementCount > 6) continue; const r = e.getBoundingClientRect(); if (r.width < cv.width * .85 || r.height < cv.height * .85 || !X.every(x => r.left <= cv.left + cv.width * x && r.right >= cv.left + cv.width * x)) continue; const s = getComputedStyle(e); if (s.position === 'static' || s.display === 'none') continue; if (e.textContent.trim() || e.querySelector('canvas,video,button,input,a,svg,iframe') || e.contains(document.querySelector('canvas'))) continue; if (s.pointerEvents !== 'none' && !(+s.opacity < 1) && s.mixBlendMode === 'normal' && s.backdropFilter === 'none') continue; if (s.backgroundImage !== 'none' || !/^rgba\(0, 0, 0, 0\)$|transparent/.test(s.backgroundColor) || s.boxShadow !== 'none' || s.backdropFilter !== 'none' || e.tagName === 'IMG') hit.add(e); }
    for (const e of hit) e.setAttribute(OFF, '');
  }
  function effects(on) {
    own.ci.call(window, fxT); fxT = 0; if (!on) { words?.remove(); restore('fx'); if (sheet) sheet.replaceSync(''); for (const e of document.querySelectorAll(`[${OFF}]`)) e.removeAttribute(OFF); return; }
    if (!sheet) { sheet = new CSSStyleSheet(); document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets]; } sheet.replaceSync(`[${OFF}]{visibility:hidden!important}canvas{animation:none!important${st.fx ? ';filter:none!important' : ''}}`); const go = () => { passes(true); others(); overlays(); }; go(); fxT = own.si.call(window, go, 600);
  }

  /* ---- the player: what moves when you press the keys, together with the camera ---- */
  const down = new Set(), MOVE = /^(Key[WASDQZ]|Arrow(Up|Down|Left|Right))$/; let jumpT = -1e9, keyT = -1e9; const isMove = () => [...down].some(c => MOVE.test(c));
  addEventListener('keydown', e => { if (!e.isTrusted) return; down.add(e.code); if (MOVE.test(e.code)) keyT = now(); if (!e.repeat && /^(Space|ArrowUp|KeyW|KeyZ|KeyX)$/.test(e.code)) jumpT = now(); }, true); addEventListener('keyup', e => { down.delete(e.code); if (isMove() || MOVE.test(e.code)) keyT = now(); }, true); addEventListener('blur', () => down.clear());
  let gone = 0, learn = null, me = null, tries = 0, free = false, drift = null, loop = 0, lastT = 0, v0 = 0; const wants = () => st.fly || st.clip || st.walk !== 1 || st.jump !== 1;
  const camAt = () => { // where the camera is in the world, and which way it looks
    if (eye) { const e = eye.matrixWorld?.elements; if (!e) return null; const p = eye.parent && !eye.parent.isScene ? [e[12], e[13], e[14]] : [eye.position.x, eye.position.y, eye.position.z]; return { p, f: [-e[8], -e[9], -e[10]] }; }
    for (const s of bab) { const c = s.activeCamera, g = c && (c.globalPosition || c.position), m = c && safe(() => c.getWorldMatrix().m); if (g && m) return { p: [g.x, g.y, g.z], f: [m[8], m[9], m[10]] }; } for (const a of pcs) { const c = safe(() => (a.root.findComponents('camera') || []).find(x => x.enabled)?.entity); if (c) { const p = c.getPosition(), f = c.forward; return { p: [p.x, p.y, p.z], f: [f.x, f.y, f.z] }; } } return null;
  };
  const flat = () => !eye && !bab.size && !pcs.size, z = o => { const v = o.z; return num(v) ? v : 0; }, len = (a, b) => Math.hypot(a, b);
  function study(dt) { // watches everything with a place while you walk, and keeps what goes exactly where you go
    const n = vecs.length; if (!n) return; if (!learn) { learn = { a: new Float64Array(n * 3), b: new Float64Array(n * 3), idle: new Uint8Array(n), hit: new Uint16Array(n), vel: new Uint16Array(n), f: 0, i: 0, cam: null, cam0: null, t: 0, far: 0 }; mine.add(learn); for (let i = 0; i < n; i++) { const o = vecs[i]; learn.a[i * 3] = learn.b[i * 3] = o.x; learn.a[i * 3 + 1] = learn.b[i * 3 + 1] = o.y; learn.a[i * 3 + 2] = learn.b[i * 3 + 2] = z(o); } learn.cam = learn.cam0 = camAt()?.p || null; return; }
    const L = learn, mv = isMove(), still = now() - keyT > 700, two = flat(); if (!mv && !still) return; const C = camAt()?.p, dc = C && L.cam ? len(C[0] - L.cam[0], C[2] - L.cam[2]) : 0; if (mv && !L.f) { for (let i = 0; i < n; i++) { const o = vecs[i]; L.b[i * 3] = o.x; L.b[i * 3 + 1] = o.y; L.b[i * 3 + 2] = z(o); } L.cam0 = C; }
    for (let i = 0; i < n; i++) { const o = vecs[i], x = o.x, y = o.y, q = z(o), k = i * 3, dx = x - L.a[k], dq = q - L.a[k + 2], dy = y - L.a[k + 1]; L.a[k] = x; L.a[k + 1] = y; L.a[k + 2] = q; if (dx || dq || two && dy) { if (mv) L.hit[i]++; else if (L.idle[i] < 200) L.idle[i]++; } if (mv && dc && dt > .002) { const s = len(x, q) * dt; if (s > 1e-6 && Math.abs(s - dc) < dc * .16) L.vel[i]++; } }
    L.cam = C || null; if (!mv) { L.i++; return; } L.f++; L.t += dt; if (L.f >= 14 && L.t > .22) choose(two);
  }
  function choose(two) {
    const L = learn, n = vecs.length, D = L.cam && L.cam0 && [L.cam[0] - L.cam0[0], L.cam[2] - L.cam0[2]], far = D ? len(...D) : 0, groups = new Map(); let c = [];
    for (let i = 0; i < n; i++) { if (L.hit[i] < Math.min(6, L.f * .4) || L.idle[i] > Math.max(3, L.i * .1)) continue; const k = i * 3, dx = L.a[k] - L.b[k], dz = L.a[k + 2] - L.b[k + 2], dy = L.a[k + 1] - L.b[k + 1], m = two ? len(dx, dy) : len(dx, dz); if (m > 1e-4) c.push([i, dx, two ? dy : dz, m]); }
    const cp = eye?.position, near = c.filter(e => far > 1e-4 && len(e[1] - D[0], e[2] - D[1]) < far * .06); let pick = near.map(e => vecs[e[0]]); const others2 = pick.filter(o => o !== cp).length;
    if (others2 < 1 || two) { for (const e of c) { if (vecs[e[0]] === cp) continue; if (far > 1e-4 && !two && (e[1] * D[0] + e[2] * D[1] < e[3] * far * .85 || e[3] < far * .4 || e[3] > far * 2.5)) continue; const q = e[3] / 40 + 1e-6, key = Math.round(e[1] / q) + ',' + Math.round(e[2] / q) + ',' + Math.round(Math.log(e[3]) * 12); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(vecs[e[0]]); } const best = [...groups.values()].filter(g => g.length < 400).sort((a, b) => b.length - a.length)[0]; if (best && (two || best.length > 1 || !pick.length)) pick = best; }
    if (pick.length > 400) pick = pick.slice(0, 400); if (!pick.length) { if (L.f > 90) { learn = null; if (++tries >= 3) lose(); } return; }
    const ref = pick.includes(cp) ? cp : pick[0], /* what you see goes first: others can be a step behind */ set = new Set(pick), vel = []; for (let i = 0; i < n; i++) if (L.vel[i] > L.f * .6 && !set.has(vecs[i])) vel.push(vecs[i]); const vy = vys.filter(([o]) => set.has(o) || Object.keys(o).some(k => set.has(own1(o, k)))); v0 = Math.max(v0, (two ? L.hit && Math.max(...c.slice(0, 5000).filter(e => vecs[e[0]] === ref).map(e => e[3])) : far || 1) / Math.max(.05, L.t)); if (!Number.isFinite(v0) || v0 <= 0) v0 = 5;
    me = { all: pick, ref, vel: vel.slice(0, 8), vy: vy.slice(0, 8), two, up: two ? -1 : 1, p: [ref.x, ref.y, z(ref)], hold: null, asked: 0, back: 0, good: 0, rise: false }; mine.add(me); learn = null; vecs = []; vys = [];
  }
  const lose = () => { me = null; vecs = []; learn = null; free = !!eye; if (!free) gone++; }; // it can't be moved: then at least the camera can fly
  const add = (o, x, y, q) => { if (x) o.x += x; if (y) o.y += y; if (q && num(o.z)) o.z += q; };
  const steer = (two, up) => { const k = c => down.has(c) ? 1 : 0, f = k('KeyW') + k('ArrowUp') + (two ? 0 : 0) - k('KeyS') - k('ArrowDown'), r = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), u = k('Space') - k('ShiftLeft') - k('KeyC'); if (two) return [r, up * (f + k('Space') - k('ShiftLeft')), 0]; const c = camAt()?.f || [0, 0, -1], h = len(c[0], c[2]) || 1e-6, d = st.fly ? c : [c[0] / h, 0, c[2] / h]; const hand = bab.size && !eye ? -1 : 1, s = [d[0] * f - c[2] / h * r * hand, st.fly ? d[1] * f + u : 0, d[2] * f + c[0] / h * r * hand], m = Math.hypot(...s); return m > 1 ? s.map(v => v / m) : s; };
  function move(dt) {
    const M = me, o = M.ref, P = M.p; let g = [o.x, o.y, z(o)]; if (!g.every(num)) return lose(); let d = g.map((v, i) => v - P[i]); const dh = M.two ? Math.abs(d[0]) : len(d[0], d[2]), cap = Math.max(v0 * 6 * dt, 1e-3) * Math.max(1, st.walk);
    if (M.asked > cap * .2 && M.asked > 1e-4) { const undone = Math.hypot(d[0] + M.a[0], d[1] + M.a[1], d[2] + M.a[2]) < M.asked * .12; if (!undone) M.good++; M.back = undone && M.good < 10 ? M.back + 1 : 0; if (M.back > 12) return lose(); } // the game puts it straight back from the start: its real place is somewhere else. Later on that is only a wall
    let a = [0, 0, 0]; const key = isMove() || now() - keyT < 160, tele = Math.hypot(...d) > Math.max(v0 * dt * 40, v0);
    if (tele && !st.clip) M.hold = null; else if (st.fly || st.clip) {
      const s = steer(M.two, M.up), sp = v0 * (st.fly ? 1.5 : 1) * st.walk * dt; M.hold ||= P.slice(); const H = M.hold, base = st.clip ? H : [g[0], M.up * g[1] > M.up * H[1] ? g[1] : H[1], g[2]]; if (!st.clip) { base[0] = H[0] + (d[0] * d[0] + d[2] * d[2] > (sp * 3) ** 2 ? d[0] : pushed(d, s)[0]); base[2] = H[2] + (d[0] * d[0] + d[2] * d[2] > (sp * 3) ** 2 ? d[2] : pushed(d, s)[1]); }
      const t = [base[0] + s[0] * sp, base[1] + s[1] * sp, base[2] + s[2] * sp]; a = t.map((v, i) => v - g[i]); M.hold = t; for (const v of M.vel) safe(() => { v.y = 0; if (st.fly || st.clip) { v.x = 0; if (num(v.z)) v.z = 0; } }); for (const [w, k] of M.vy) w[k] = 0;
    } else { M.hold = null; if (st.walk !== 1 && key && dh > 1e-6) { const f = Math.min(st.walk - 1, cap / dh); a[0] = d[0] * f; if (!M.two) a[2] = d[2] * f; } const rise = d[1] * M.up; if (st.jump !== 1 && rise > 1e-6 && (M.rise || now() - jumpT < 260)) { M.rise = true; a[1] = d[1] * (st.jump - 1); } else M.rise = false; }
    { const C = camAt()?.p; if (C && M.cam) { const c = Math.hypot(C[0] - M.cam[0], C[1] - M.cam[1], C[2] - M.cam[2]); M.lost = key && (M.asked > 1e-4 ? c < 1e-7 : c > 1e-4 && dh < 1e-9) ? (M.lost || 0) + 1 : 0; if (M.lost > 100) { me = null; dug = Math.min(dug, 1); return; } } M.cam = C || null; } // another level, another player: look again
    M.a = a; M.asked = Math.hypot(...a); if (M.asked > 1e-7) for (const v of M.all) safe(() => add(v, a[0], a[1], a[2])); M.p = [o.x, o.y, z(o)];
  }
  const pushed = (d, s) => { const m = len(s[0], s[2]); if (m < .01) return [d[0], d[2]]; const x = s[0] / m, q = s[2] / m, t = d[0] * x + d[2] * q; return t < 0 ? [d[0], d[2]] : [d[0] - x * t, d[2] - q * t]; }; // a wall pushes back or sideways; the game's own steps forward are ours already
  function shift(c, on) { const p = c.position, w = [p.x, p.y, p.z]; const to = safe(() => { if (c.parent && !c.parent.isScene) { const e = c.matrixWorld.elements, v = p.clone(); v.set(e[12] + drift[0], e[13] + drift[1], e[14] + drift[2]); return c.parent.worldToLocal(v); } return { x: p.x + drift[0], y: p.y + drift[1], z: p.z + drift[2] }; }); if (!to || !on) return null; p.x = to.x; p.y = to.y; p.z = to.z; return () => { p.x = w[0]; p.y = w[1]; p.z = w[2]; }; }
  function beat() {
    loop = 0; const t = now(), dt = Math.min(.1, Math.max(.001, (t - lastT) / 1000)); lastT = t; if (!wants()) { me && (me.hold = null); return; } loop = own.raf.call(window, beat);
    try { if (me) move(dt); else if (free) { if (st.fly) { drift ||= [0, 0, 0]; const s = steer(false, 1); for (let i = 0; i < 3; i++) drift[i] += s[i] * (v0 || 8) * 1.5 * st.walk * dt; } else drift = null; } else study(dt); } catch { /* the next picture is another try */ }
  }

  /* ---- supplies that never run out: they can go up, but not down ---- */
  let gt = 0; const fill = () => { for (const g of goods) if (g.h !== null) { const v = safe(g.get); if (!num(v)) continue; if (v > g.h) g.h = v; else if (v < g.h) safe(() => g.set(g.h)); } }, start = g => { const v = safe(g.get); if (!num(v)) return; let h = v; if (g.o) { const b = g.n.replace(/^cur(rent)?_?/i, '').toLowerCase(); for (const k of Object.keys(g.o)) if (new RegExp(`^(max(imum)?_?${b}|${b}_?max|start(ing)?_?${b})$`, 'i').test(k) && num(own1(g.o, k)) && own1(g.o, k) > h) h = own1(g.o, k); } g.h = h > 0 ? h : VITAL.test(g.n) ? 1 : 99; };
  const stock = () => { const on = goods.some(g => g.h !== null); own.ci.call(window, gt); gt = on ? own.si.call(window, fill, 30) : 0; if (on) fill(); };
  const names = () => { const m = new Map(); for (const g of goods) { const k = g.n.toLowerCase().replace(/_/g, ''); const e = m.get(k) || { n: g.n.replace(/_+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim().slice(0, 24), v: null, on: false }; const v = safe(g.get); if (num(v)) e.v = e.v === null ? v : Math.max(e.v, v); e.on ||= g.h !== null; m.set(k, e); } return [...m].slice(0, 10); };
  K.keepup = (i, on) => { const e = names()[i]; if (!e) return; for (const g of goods) if (g.n.toLowerCase().replace(/_/g, '') === e[0]) { if (on) start(g); else g.h = null; } stock(); };

  /* ---- switching ---- */
  function apply() { others(); wrap3(clean(st) || wants()); if (clean(st)) effects(true); if (st.inf) { for (const g of goods) if (g.h === null && !g.no) start(g); stock(); } if (wants() && !loop) { lastT = now(); loop = own.raf.call(window, beat); } }
  K.deepset = s => {
    const was = st; st = { bright: s.bright || 0, fx: !!s.fx, walk: s.walk || 1, jump: s.jump || 1, fly: !!s.fly, clip: !!s.clip, inf: !!s.inf }; if (!st.bright && was.bright) { restore('lit'); glBack(); lit = false; } if (!clean(st) && clean(was)) { effects(false); fogBack(); } if (st.bright && was.bright && st.bright !== was.bright) restore('lit'); if (!st.fly) drift = null; if (!st.inf && was.inf) { for (const g of goods) g.h = null; stock(); } if (me && !wants()) me.hold = null; if (me && was.clip !== st.clip) me.hold = null; apply();
  };
  // "real": the light is in the game itself, so the picture as a whole doesn't have to be made brighter
  K.real = () => lit || !!st.bright && (backs.some(b => b[3] === 'lit') || R.size > 0 && (!scene3 || takes(scene3) && !!lamp(scene3)));
  K.seen = () => ({ dug, engine: R.size ? 'three' : bab.size ? 'babylon' : pcs.size ? 'playcanvas' : '', real: K.real(), me: me ? 'yes' : free ? 'camera' : gone > 1 ? 'none' : wants() ? 'learn' : '', fx: comps.size + bab.size > 0, goods: names().map(([, e]) => e) });
  K.where = () => ({ cam: camAt()?.p || null, me: me && me.p, n: me?.all.length || 0, vel: me?.vel.length || 0, v0, two: !!me?.two, learn: learn && [learn.f, learn.i], vecs: vecs.length, free, drift, gone, dug }); // for the tests
  let last = 0; K.need = () => { const any = st.bright || st.fx || st.inf || wants(); if (!any || dug > 7 || now() - last < 2200 * Math.min(dug, 4)) return false; const y = !dug || wants() && !me && !free && !vecs.length && gone < 2 || st.inf && !goods.length || (st.bright || st.fx) && !R.size && !bab.size && !pcs.size && !lit; if (y) last = now(); return y; }; // the game may still have been loading
}
module.exports = `(${deep})();`;
