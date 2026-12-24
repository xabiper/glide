'use strict';
// Everything Glide does with the clipboard. In this Electron, reading and writing it are promises: forget to wait for one and you compare with nothing.
const { app, clipboard, ClipboardItem } = require('electron');
const TESTING = process.env.GLIDE_TEST && !app.isPackaged, OFF = TESTING && !process.env.CI && !process.env.CLIP; // tests on somebody's own computer leave their clipboard alone
const wait = ms => new Promise(r => setTimeout(r, ms));

const picture = async img => { if (OFF) return false; await clipboard.write([new ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })]); return true; };

// What is on it now, in every form, and a function that puts it all back
async function keep() {
  const items = []; for (const it of await clipboard.read().catch(() => [])) { const o = {}; for (const t of it.types) { const v = await it.getType(t).catch(() => null); if (v != null) o[t] = v; } if (Object.keys(o).length) items.push(o); }
  const put = l => clipboard.write(l.map(o => new ClipboardItem(o))), plain = o => Object.fromEntries(Object.entries(o).filter(([t]) => /^(text\/(plain|html|rtf)|image\/png)$/.test(t)));
  return async () => { if (!items.length) return clipboard.clear(); try { await put(items); } catch { const l = items.map(plain).filter(o => Object.keys(o).length); if (l.length) await put(l); } };
}

// Pastes a picture into a page, then puts back what the person had copied
async function paste(wc, img) {
  if (OFF) return; const back = await keep(); await picture(img); wc.paste();
  wait(2500).then(async () => { if (!await clipboard.readText().catch(() => '')) await back(); }).catch(() => {}); // words on it now mean they copied something new in the meantime
}

/* A password only stays for a short time */
let mine = null, timer = 0;
async function forget() { clearTimeout(timer); const was = mine; mine = null; if (was && await clipboard.readText().catch(() => was) === was) clipboard.clear(); }
async function secret(v, ms = TESTING ? 1500 : 30e3) { if (OFF) return; await clipboard.writeText(v); mine = v; clearTimeout(timer); timer = setTimeout(forget, ms); }
app.on('before-quit', () => { clearTimeout(timer); if (mine) clipboard.clear(); mine = null; }); // no time left to look what is on it, and a password must not stay

module.exports = { picture, paste, secret, keep, OFF };
