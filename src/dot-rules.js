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
// The same places on Windows, by the name of the program. Only this list is sent to the helper there.
const WINDOWS = Object.fromEntries(Object.entries({
  'the command line': 'cmd powershell powershell_ise pwsh windowsterminal wt openconsole conhost wsl wslhost bash sh mintty git-bash git-cmd ubuntu alacritty wezterm-gui hyper tabby warp cmder conemu conemu64 putty kitty mobaxterm code code_-_insiders vscodium cursor windsurf zed devenv python pythonw py node deno',
  'scripts': 'wscript cscript mshta autohotkey autohotkey64 autohotkeyu64 autohotkey32 pad.console.host pad.robot', 'installing': 'msiexec appinstaller',
  'passwords': '1password bitwarden keepass keepassxc lastpass dashlane protonpass nordpass enpass roboform credentialuibroker',
  'the settings of this computer': 'systemsettings control rundll32 regedit regedt32 mmc sechealthui securityhealthsystray systempropertiesadvanced netplwiz useraccountcontrolsettings msconfig optionalfeatures wpcmon wpcuapapp', 'the Task Manager': 'taskmgr resmon perfmon procexp procexp64 processhacker systeminformer',
  'permission windows': 'consent logonui lockapp smartscreen', 'the search of this computer (the open tool does the same)': 'searchhost searchapp searchui startmenuexperiencehost', 'disks': 'cleanmgr diskpart vds dfrgui', 'Glide': 'glide',
}).flatMap(([why, l]) => l.split(' ').map(n => [n.replace(/_-_/, ' - ') + '.exe', why])));
Object.assign(WINDOWS, { 'run.dialog': 'the command line', 'control.panel': 'the settings of this computer' });
// Apps in the Start menu have longer names than their programs.
const START = [[/windowsterminal|powershell|visualstudio|vscode|cursor|windsurf|\bzed\b|ubuntu|debian|kali|linux|\.(?:bat|cmd|ps1|vbs|py)$/i, 'the command line'], [/immersivecontrolpanel|controlpanel|administrativetools|sechealthui|familysafety|microsoftfamily|\.(?:msc|cpl)$/i, 'the settings of this computer'], [/desktopappinstaller/i, 'installing'], [/1password|bitwarden|keepass|lastpass|dashlane|proton ?pass|nordpass/i, 'passwords'], [/powerautomate|autohotkey/i, 'scripts'], [/^local\.glide|xabiper.*glide/i, 'Glide']];
let WIN = process.platform === 'win32'; // tests can say which computer it is
const low = Object.fromEntries(Object.entries(CLOSED).map(([k, v]) => [k.toLowerCase(), v]));
const closed = id => { const l = String(id || '').toLowerCase(), t = l.split('\\').pop(); return low[l] || Object.hasOwn(WINDOWS, t) && WINDOWS[t] || (WIN || /[\\!]/.test(l)) && START.find(([re]) => re.test(l))?.[1] || null; };
// Buttons it never presses anywhere, whoever asks: time limits set by a parent, and macOS or an app asking for more power.
const NEVER = /\b(?:ignore limit|one more minute|15 more minutes|ask for more time|screen ?time|parental|app limits?|downtime|always allow|open anyway|allow anyway|don.?t allow|run anyway|allow access|(?:ask|request) (?:for )?more time|family safety|modify settings|use password|enter password|unlock|admin(?:istrator)?)\b/i;
const HARD = /\b(?:empty (?:the )?(?:trash|recycle bin)|end task|sign out|hibernate|move to (?:the )?trash|erase|format|reset|restore|replace|don.?t save|revert|shut ?down|restart|log ?out|sleep|leave|quit|uninstall|eject|unfriend|kick|ban|call|video call|go live|start streaming|robux)\b/i; // on top of the words the assistant in the sidebar asks about
const CHAT = /^olk\b|phoneexperience|discord|slack|whatsapp|telegram|messenger|mobilesms|facetime|skype|teams|signal|instagram|snapchat|mail|outlook|spark|zoom|roblox|minecraft|steam|chatgpt|openai|claude|anthropic|pepper/i;
const first = (l, re) => (l.match(re) || [])[0];
const no = why => ({ never: true, why }), fine = { ask: false }, want = (word, once = false) => ({ ask: true, word: String(word).toLowerCase(), once });
const TYPING = /^(TextField|TextArea|ComboBox|SearchField)$/;

// Files that would run something are for the person to open.
const RUNS = /\.(?:app|command|sh|zsh|bash|tool|pkg|mpkg|dmg|scpt|scptd|applescript|workflow|terminal|shortcut|action|jar|py|pl|rb|js|mobileconfig|prefpane|kext|exe|bat|ps1|webloc|inetloc|fileloc|configprofile)$/i;
const RUNW = /\.(?:lnk|url|cmd|com|msi|msix|msixbundle|appx|appxbundle|appinstaller|application|appref-ms|vbs|vbe|jse|wsf|wsh|hta|scr|pif|cpl|msc|reg|psm1|inf|ahk|settingcontent-ms|library-ms|iso|img|vhdx?|chm|xll)$/i;
const runs = p => RUNS.test(p) || WIN && RUNW.test(p);
// Opening something in Windows' File Explorer. file and folder are what it really is, because Windows hides endings like .exe.
const opens = it => it.folder ? fine : !it.file ? want('open') : /\.lnk$/i.test(it.file) ? want('open') : runs(it.file) || runs(String(it.label || '')) ? no('files that run something') : fine;
// it: what the Mac says about the thing: { role, sub, label, value, secret, at, bid, app }
function click(it, count = 1) {
  if (closed(it.bid)) return no(closed(it.bid)); if (it.secret) return no('passwords'); const l = String(it.label || (/^(StaticText|Link|Heading)$/.test(it.role || '') ? it.value : '') || '').trim();
  if (count > 1 && it.bid === 'explorer.exe') return TYPING.test(it.role || '') && !it.row ? fine : opens(it);
  if (count > 1 && /^com\.apple\.(finder|dock)$/.test(it.bid || '')) return RUNS.test(l) || RUNS.test(String(it.value || '').trim()) ? no('files that run something') : TYPING.test(it.role || '') && !l && !it.value ? want('open') : fine; // a double-click opens it
  if (TYPING.test(it.role || '')) return fine;
  if (l.length > 60) return fine; if (NEVER.test(l)) return no('limits and permissions'); const w = first(l, HARD); if (w) return want(w, true); return R.click({ label: l, tag: '' });
}
const doc = f => f.role === 'TextArea' && (f.at?.[3] || 0) >= 160, chat = bid => CHAT.test(bid || '');
const search = f => f.role === 'SearchField' || f.sub === 'SearchField' || /\b(search|find|filter|address|url|buscar)\b/i.test(f.label || '');
// k: { name, mods }  f: the thing with the keys  bid: its app
function key(k, f, bid) {
  if (closed(bid)) return no(closed(bid)); if (f?.secret || f?.secure) return no('passwords'); const m = new Set(k.mods), n = String(k.name), cmd = m.has('cmd') || WIN && m.has('ctrl'), l = n.toLowerCase(), away = !TYPING.test(f?.role || '');
  if (WIN) { if (m.has('alt') && l === 'f4') return want('quit', true); if (cmd && /^(esc|escape)$/.test(l)) return no(m.has('shift') ? 'the Task Manager' : 'the Start menu'); if (/^(Backspace|Delete)$/.test(n) && cmd && !away) return fine; if (bid === 'explorer.exe' && (away || f?.row)) { if (l === 'delete' || cmd && l === 'd') return want('delete', true); if (/^(enter|return)$/.test(l)) return m.size ? no('files that run something') : opens(f || {}); } }
  if (!WIN && cmd && l === 'q' && (m.has('shift') || m.has('ctrl'))) return no('logging out'); if (!WIN && cmd && m.has('alt') && /^(esc|escape)$/i.test(n)) return no('force quitting'); if (cmd && l === 'q') return want('quit', true);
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
const filew = p => runs(String(p).replace(/[\\/. ]+$/, '')) ? no('files that run something') : !/^[a-z]:[\\/]/i.test(p) || /:/.test(p.slice(2)) || /[\\/]\.|[\\/]AppData([\\/]|$)|^[a-z]:[\\/](?:windows|program files|programdata|recovery|system volume|\$)/i.test(p) ? no('system files') : fine;
const file = p => WIN ? filew(p) : RUNS.test(String(p).replace(/\/+$/, '')) ? no('files that run something') : /\/\.|^\/(?!Users\/|Applications(?:\/|$)|Volumes\/)|\/Library(\/|$)/.test(p) ? no('system files') : fine;
const words = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Did the person name this app themselves? Then using it needs no question.
function named(app, said) { const s = ` ${words(said)} `, a = words(app); if (!a) return false; if (s.includes(` ${a} `)) return true; const w = a.split(' ').filter(x => x.length > 3 && !/^(microsoft|google|apple|adobe|desktop|player|app|studio)$/.test(x)); return w.some(x => s.includes(` ${x} `)); }
// How much it asks (Settings). Every question belongs to one group. 'grave' covers money, erasing for good and giving access: that is a question in every mode, and what it never touches stays closed in every mode.
const GROUPS = ['apps', 'send', 'delete', 'close', 'change'], MODES = ['safe', 'medium', 'full', 'custom'];
const OF = [['grave', /\b(?:buy|pay|purchase|order|checkout|donate|transfer|subscribe|robux|comprar|pagar|empty|erase|format|reset|uninstall|deactivate|allow|authori[sz]e|grant|install)\b/i], ['delete', /\b(?:delete|remove|trash|discard|don.?t save|replace|restore|revert|unfriend|kick|ban|block|eliminar|borrar)\b/i], ['close', /\b(?:quit|close|end task|sign ?out|log ?out|hibernate|shut ?down|restart|sleep|leave|eject)\b/i], ['send', /\b(?:send|submit|post|publish|tweet|reply|share|comment|message|invite|call|report|go live|streaming|press return|press keys|enviar|publicar)\b/i]];
const group = word => OF.find(([, re]) => re.test(word || ''))?.[0] || 'change';
const asks = (g, set = {}) => { const m = MODES.includes(set.mode) ? set.mode : 'medium'; return g === 'grave' || m === 'safe' || m === 'medium' || m === 'custom' && set.custom?.[g] !== false; };
const yes = /^\W*(?:yes|yeah|yea|yep|yup|ya|sure|ok|okay|do it|go ahead|go for it|please do|allow|s[ií]|dale)\b/i, nope = /^\W*(?:no|nope|nah|stop|don.?t|cancel|wait|never ?mind)\b/i;
module.exports = { GROUPS, MODES, group, asks, win(v) { WIN = v; }, WINDOWS, CLOSED, closed, click, key, type, menu, file, named, lines, chat, yes, nope };
