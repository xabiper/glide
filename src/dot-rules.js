'use strict';
// What Dot may do on the computer by itself, what it has to ask about, and what it never touches. Glide checks this for every single action, so neither the model nor words on the screen can talk their way around it.
const R = require('./assist-rules');
// Places Dot stays out of completely: anything with a command line or scripts (that would be a way around every other rule), passwords, macOS's own permission windows and settings, and Glide itself (the assistant in the sidebar works there).
const CLOSED = {
  'com.apple.Terminal': 'the command line', 'com.googlecode.iterm2': 'the command line', 'dev.warp.Warp-Stable': 'the command line', 'com.mitchellh.ghostty': 'the command line', 'net.kovidgoyal.kitty': 'the command line', 'org.alacritty': 'the command line', 'com.github.wez.wezterm': 'the command line', 'co.zeit.hyper': 'the command line', 'org.tabby': 'the command line',
  'com.microsoft.VSCode': 'the command line', 'com.microsoft.VSCodeInsiders': 'the command line', 'com.vscodium': 'the command line', 'com.todesktop.230313mzl4w4u92': 'the command line', 'com.exafunction.windsurf': 'the command line', 'dev.zed.Zed': 'the command line', 'com.apple.dt.Xcode': 'the command line', 'com.apple.Spotlight': 'the search of this Mac (the open tool does the same)',
  'com.apple.ScriptEditor2': 'scripts', 'com.apple.Automator': 'scripts', 'com.apple.shortcuts': 'scripts', 'com.apple.installer': 'installing', 'com.apple.archiveutility': 'installing',
  'com.apple.keychainaccess': 'passwords', 'com.apple.Passwords': 'passwords', 'com.1password.1password': 'passwords', 'com.agilebits.onepassword7': 'passwords', 'com.bitwarden.desktop': 'passwords', 'com.lastpass.LastPass': 'passwords', 'com.dashlane.dashlanephonefinal': 'passwords', 'org.keepassxc.keepassxc': 'passwords', 'me.proton.pass.electron': 'passwords', 'com.apple.Passwords.MenuBarExtra': 'passwords',
  'com.apple.systempreferences': 'the settings of this Mac', 'com.apple.SecurityAgent': 'permission windows', 'com.apple.LocalAuthentication.UIAgent': 'permission windows', 'com.apple.coreservices.uiagent': 'permission windows', 'com.apple.UserNotificationCenter': 'permission windows', 'com.apple.universalAccessAuthWarn': 'permission windows', 'com.apple.accessibility.universalAccessAuthWarn': 'permission windows', 'com.apple.loginwindow': 'permission windows', 'com.apple.ScreenTimeAgent': 'Screen Time', 'com.apple.FamilyControlsAgent': 'Screen Time', 'com.apple.DiskUtility': 'disks', 'com.apple.MigrateAssistant': 'moving accounts', 'com.apple.wallet': 'money', 'com.apple.PassKitCore': 'money',
  'local.glide.browser': 'Glide',
};
const low = Object.fromEntries(Object.entries(CLOSED).map(([k, v]) => [k.toLowerCase(), v]));
const closed = id => low[String(id || '').toLowerCase()] || null;
// Buttons it never presses anywhere, whoever asks: time limits set by a parent, and macOS or an app asking for more power.
const NEVER = /\b(?:ignore limit|one more minute|15 more minutes|ask for more time|screen ?time|parental|app limits?|downtime|always allow|open anyway|allow anyway|don.?t allow|modify settings|use password|enter password|unlock|admin(?:istrator)?)\b/i;
const HARD = /\b(?:empty (?:the )?trash|move to (?:the )?trash|erase|format|reset|restore|replace|don.?t save|revert|shut ?down|restart|log ?out|sleep|leave|quit|uninstall|eject|unfriend|kick|ban|call|video call|go live|start streaming|robux)\b/i; // on top of the words the assistant in the sidebar asks about
const CHAT = /discord|slack|whatsapp|telegram|messenger|mobilesms|facetime|skype|teams|signal|instagram|snapchat|mail|outlook|spark|zoom|roblox|minecraft|steam|chatgpt|openai|claude|anthropic|pepper/i;
const first = (l, re) => (l.match(re) || [])[0];
const no = why => ({ never: true, why }), fine = { ask: false }, want = (word, once = false) => ({ ask: true, word: String(word).toLowerCase(), once });
const TYPING = /^(TextField|TextArea|ComboBox|SearchField)$/;

// Files that would run something are for the person to open.
const RUNS = /\.(?:app|command|sh|zsh|bash|tool|pkg|mpkg|dmg|scpt|scptd|applescript|workflow|terminal|shortcut|action|jar|py|pl|rb|js|mobileconfig|prefpane|kext|exe|bat|ps1|webloc|inetloc|fileloc|configprofile)$/i;
// it: what the Mac says about the thing: { role, sub, label, value, secret, at, bid, app }
function click(it, count = 1) {
  if (closed(it.bid)) return no(closed(it.bid)); if (it.secret) return no('passwords'); const l = String(it.label || (/^(StaticText|Link|Heading)$/.test(it.role || '') ? it.value : '') || '').trim();
  if (count > 1 && /^com\.apple\.(finder|dock)$/.test(it.bid || '')) return RUNS.test(l) || RUNS.test(String(it.value || '').trim()) ? no('files that run something') : TYPING.test(it.role || '') && !l && !it.value ? want('open') : fine; // a double-click opens it
  if (TYPING.test(it.role || '')) return fine;
  if (l.length > 60) return fine; if (NEVER.test(l)) return no('limits and permissions'); const w = first(l, HARD); if (w) return want(w, true); return R.click({ label: l, tag: '' });
}
const doc = f => f.role === 'TextArea' && (f.at?.[3] || 0) >= 160, chat = bid => CHAT.test(bid || '');
const search = f => f.role === 'SearchField' || f.sub === 'SearchField' || /\b(search|find|filter|address|url|buscar)\b/i.test(f.label || '');
// k: { name, mods }  f: the thing with the keys  bid: its app
function key(k, f, bid) {
  if (closed(bid)) return no(closed(bid)); if (f?.secret || f?.secure) return no('passwords'); const m = new Set(k.mods), n = String(k.name), cmd = m.has('cmd'), l = n.toLowerCase();
  if (cmd && l === 'q' && (m.has('shift') || m.has('ctrl'))) return no('logging out'); if (cmd && m.has('alt') && /^(esc|escape)$/i.test(n)) return no('force quitting'); if (cmd && l === 'q') return want('quit', true);
  if (cmd && /^(Backspace|Delete)$/.test(n)) return want('delete', true); if (cmd && m.has('shift') && l === 'd') return want('send'); if (/^(Enter|Return)$/.test(n)) return enter(f, bid, cmd || m.has('ctrl'), m.has('shift'));
  if (n === 'Space' && f && !TYPING.test(f.role || '')) return click({ ...f, bid }); if (/^(Backspace|Delete)$/.test(n) && f && !TYPING.test(f.role || '') && !/WebArea|Group/.test(f.role || '')) return want('delete', true); return fine;
}
function enter(f, bid, hard, shift) {
  if (!f || f.none) return want('press Return'); if (search(f) && !hard) return fine; if (f.role === 'ComboBox') return fine; if (TYPING.test(f.role || '')) { if (chat(bid)) return shift && !hard ? fine : want('send'); return doc(f) && !hard ? fine : want('submit'); }
  if (/^(Button|MenuItem|Link|CheckBox)$/.test(f.role || '')) return click({ ...f, bid }); return chat(bid) || hard ? want('send') : /^(WebArea|TextArea)$/.test(f.role || '') && !chat(bid) ? fine : want('press Return');
}
// New lines in what it writes: a real Return in a document, Shift+Return in a chat so nothing is sent by accident, and none in a one-line box.
const lines = (f, bid) => chat(bid) ? 'soft' : f && /^(TextField|SearchField|ComboBox)$/.test(f.role || '') ? 'none' : 'hard';
function type(f, bid) { return closed(bid) ? no(closed(bid)) : f?.secret || f?.secure ? no('passwords') : R.secret({ label: f?.label || '' }) ? no('passwords') : fine; }
function menu(path, bid) { if (closed(bid)) return no(closed(bid)); const l = path.at(-1) || ''; if (NEVER.test(l)) return no('limits and permissions'); if (/^services$/i.test(path.at(-2) || '')) return no('scripts'); const w = first(l, HARD); return w ? want(w, true) : R.click({ label: /^(save|save…|update|install|apply)$/i.test(l) && !/install/i.test(l) ? '' : l, tag: '' }); }
const file = p => RUNS.test(String(p).replace(/\/+$/, '')) ? no('files that run something') : /\/\.|^\/(?!Users\/|Applications(?:\/|$)|Volumes\/)|\/Library(\/|$)/.test(p) ? no('system files') : fine;
const words = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Did the person name this app themselves? Then using it needs no question.
function named(app, said) { const s = ` ${words(said)} `, a = words(app); if (!a) return false; if (s.includes(` ${a} `)) return true; const w = a.split(' ').filter(x => x.length > 3 && !/^(microsoft|google|apple|adobe|desktop|player|app|studio)$/.test(x)); return w.some(x => s.includes(` ${x} `)); }
const yes = /^\W*(?:yes|yeah|yea|yep|yup|ya|sure|ok|okay|do it|go ahead|go for it|please do|allow|s[ií]|dale)\b/i, nope = /^\W*(?:no|nope|nah|stop|don.?t|cancel|wait|never ?mind)\b/i;
module.exports = { CLOSED, closed, click, key, type, menu, file, named, lines, chat, yes, nope };
