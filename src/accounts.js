'use strict';
// Notices which Google accounts the person signs in to, so Glide can list them and switch between them. Only the address, name and picture are
// kept, on this computer. The sign-in itself stays where every browser keeps it (cookies), and passwords are never read.
const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
// The account button Google shows at the top right of its own pages.
const BUTTON = `(() => { const a = document.querySelector('a[href*="accounts.google.com/SignOutOptions"]'); if (!a) return null; const l = a.getAttribute('aria-label') || a.title || '', i = a.querySelector('img'); return { label: l.slice(0, 300), pic: i ? i.currentSrc || i.src : '' }; })()`;
// While signing in: the address shown above the password box.
const TYPED = `(() => { const e = document.querySelector('[data-profile-identifier],#profileIdentifier,[data-email],#hiddenEmail,input[name=identifier]'); return e ? String(e.getAttribute('data-email') || e.getAttribute('data-profile-identifier') || e.value || e.textContent || '').slice(0, 200) : ''; })()`;
const WORLD = 7322, hostOf = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.hostname : ''; } catch { return ''; } };
const isGoogle = h => (h === 'google.com' || h.endsWith('.google.com')) && !/^(sites|translate|script)\./.test(h), isSignIn = h => h === 'accounts.google.com';
function parse({ label, pic }) { // "Google Account: Sam Lee  \n(sam@example.com)", in any language
  const m = (label || '').match(MAIL); if (!m) return null; const name = label.slice(0, m.index).replace(/[(\s]+$/, '').replace(/^[^:：]*[:：]\s*/, '').replace(/\s+/g, ' ').trim();
  return { email: m[0].toLowerCase(), name: name.slice(0, 60), pic: /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(pic || '') ? pic.slice(0, 500) : '' };
}
function watch(wc, found) {
  let typed = null; const run = code => wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]).catch(() => null);
  const key = async () => (await wc.session.cookies.get({ url: 'https://accounts.google.com/' }).catch(() => [])).filter(c => /^(SID|LSID|__Host-1PLSID)$/.test(c.name)).map(c => c.name + c.value).sort().join();
  const look = async () => {
    if (wc.isDestroyed()) return; const h = hostOf(wc.getURL());
    if (isSignIn(h)) { const m = String(await run(TYPED) || '').match(MAIL); if (m) typed = { email: m[0].toLowerCase(), before: typed?.before ?? await key() }; else if (!typed) typed = { email: '', before: await key() }; return; }
    if (typed?.email && h) { const t = typed; typed = null; if (await key() !== t.before) found({ email: t.email, name: '', pic: '', fresh: true }); }
    if (isGoogle(h)) for (const ms of [0, 1500]) { await new Promise(r => setTimeout(r, ms)); if (wc.isDestroyed() || hostOf(wc.getURL()) !== h) return; const b = await run(BUTTON), a = b && parse(b); if (a) return found(a); }
  };
  wc.on('did-stop-loading', look); wc.on('did-navigate-in-page', (_e, _u, main) => { if (main) setTimeout(look, 600); });
}
module.exports = { watch, parse };
