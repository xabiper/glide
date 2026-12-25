'use strict';
// Talks to the Codex app already installed on this computer, with its own sign-in. Codex normally comes with a terminal, file access and the person's own add-ons.
// Here it gets none of that: no environment to work in, add-ons off, and only Glide's own tools, which ask first. If anything else shows up anyway, it is stopped.
const { spawn } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const WIN = process.platform === 'win32', HOME = os.homedir(), OURS = 'glide_browser';
const OFF = 'shell_tool unified_exec apps plugins remote_plugin plugin_sharing hooks multi_agent multi_agent_v2 browser_use browser_use_external browser_use_full_cdp_access in_app_browser computer_use image_generation goals tool_suggest skill_mcp_dependency_install workspace_dependencies worktrees view_image shell_snapshot sleep_tool daemon_auto_start tool_search_always_defer_mcp_tools'.split(' ');
const first = l => l.find(p => p && fs.existsSync(p)) || null;

function find() {
  if (!require('electron').app.isPackaged && process.env.GLIDE_TEST) return process.env.GLIDE_CODEX || null; // tests never use the real one by accident
  const L = process.env.LOCALAPPDATA || '', A = process.env.APPDATA || '', arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64', short = process.arch === 'arm64' ? 'arm64' : 'x64', bin = WIN ? 'codex.exe' : 'codex';
  const inNpm = root => { const v = `vendor/${arch}-${WIN ? 'pc-windows-msvc' : 'apple-darwin'}`, p = `codex-${WIN ? 'win32' : 'darwin'}-${short}`; return [`@openai/codex/node_modules/@openai/${p}/${v}`, `@openai/${p}/${v}`, `@openai/codex/${v}`].flatMap(d => [path.join(root, d, 'codex', bin), path.join(root, d, 'bin', bin)]); };
  return first(WIN ? [path.join(HOME, '.local/bin/codex.exe'), path.join(L, 'Programs/OpenAI/Codex/bin/codex.exe'), path.join(L, 'Microsoft/WinGet/Links/codex.exe'), ...inNpm(path.join(A, 'npm/node_modules'))]
    : [path.join(HOME, '.local/bin/codex'), '/opt/homebrew/bin/codex', '/usr/local/bin/codex', ...['/Applications', path.join(HOME, 'Applications')].flatMap(a => [`${a}/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`, `${a}/ChatGPT.app/Contents/Resources/codex`, `${a}/Codex.app/Contents/Resources/codex`])])
    || first((process.env.PATH || '').split(path.delimiter).filter(Boolean).map(d => path.join(d, bin)));
}

// Which of its models: the newest it offers for everyday work, and its most capable one for hard things. Names change, so they come from Codex itself.
function choose(models, level) {
  const l = models.filter(m => !m.hidden), best = l.find(m => m.isDefault) || l[0], v = m => (m.model.match(/(\d+(?:\.\d+)?)/) || [, 0])[1], fast = l.filter(m => /sol|mini|fast/i.test(m.model)).sort((a, b) => v(b) - v(a))[0] || best, m = level === 'deep' ? best : fast; if (!m) return {};
  const want = { quick: 'low', swift: 'low', normal: 'medium', deep: 'high' }[level], can = (m.supportedReasoningEfforts || []).map(e => e.reasoningEffort || e.effort || e); return { model: m.model, ...(!can.length || can.includes(want) ? { effort: want } : {}) };
}
const why = e => { const c = typeof e?.codexErrorInfo === 'string' ? e.codexErrorInfo : Object.keys(e?.codexErrorInfo || {})[0] || '', t = String(e?.message || ''); return Object.assign(new Error(t || c), { kind: /usageLimit|SpendLimit|rateLimit/i.test(c) || /usage limit|rate limit/i.test(t) ? 'limit' : /unauthorized/i.test(c) || /log ?in|sign ?in|401/i.test(t) ? 'signin' : /Overloaded|Capacity/i.test(c) ? 'busy' : /Connection|Disconnected|TooManyFailed/i.test(c) ? 'net' : '' }); };

class Codex {
  // draw: only for making one picture, with its picture tool switched on and nothing else. Then on() also gets {t:'picture',data,limit}
  // on(event): {t:'block',kind} {t:'text',text} {t:'search',id,text,urls,done} {t:'usage',week,resets} {t:'done',error,stopped} {t:'gone',error}
  constructor({ exe, cwd, env, on, draw = false }) {
    Object.assign(this, { on, n: 0, calls: new Map(), buf: '', err: '', models: [], thread: null, turnId: null, dead: false });
    const js = /\.[cm]?js$/.test(exe), args = ['app-server', ...OFF.filter(f => !(draw && f === 'image_generation')).flatMap(f => ['--disable', f]), '-c', 'notify=[]', '-c', draw ? 'web_search="disabled"' : 'web_search="live"', '-c', 'project_doc_max_bytes=0', '-c', 'history.persistence="none"'];
    this.proc = spawn(js ? process.execPath : exe, js ? [exe, ...args] : args, { cwd, env: { ...env, ...(js ? { ELECTRON_RUN_AS_NODE: '1' } : {}) }, windowsHide: true, stdio: 'pipe' }); this.cwd = cwd;
    this.proc.stdin.on('error', () => {}); this.proc.stderr.on('data', d => { this.err = (this.err + d).slice(-2000); }); this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', d => { this.buf += d; let i; while ((i = this.buf.indexOf('\n')) >= 0) { const l = this.buf.slice(0, i); this.buf = this.buf.slice(i + 1); if (!l.trim()) continue; let m; try { m = JSON.parse(l); } catch { continue; } this.got(m); } });
    const gone = e => { if (this.dead) return; this.dead = true; for (const c of this.calls.values()) c.no(new Error(e)); this.calls.clear(); this.on({ t: 'gone', error: e }); }; this.proc.on('error', e => gone(e.message)); this.proc.on('close', () => gone('Codex stopped unexpectedly.'));
  }
  write(o) { if (!this.dead) this.proc.stdin.write(JSON.stringify(o) + '\n'); }
  call(method, params, ms = 30000) { return new Promise((yes, no) => { const id = ++this.n, t = setTimeout(() => { this.calls.delete(id); no(new Error('Codex did not answer.')); }, ms); this.calls.set(id, { yes: v => { clearTimeout(t); yes(v); }, no: e => { clearTimeout(t); no(e); } }); this.write({ id, method, params }); }); }
  async start({ system, tools }) {
    await this.call('initialize', { clientInfo: { name: 'glide', title: 'Glide', version: require('electron').app.getVersion() }, capabilities: { experimentalApi: true } }, 75000); this.write({ method: 'initialized' });
    const a = await this.call('account/read', { refreshToken: false }); if (!a.account && a.requiresOpenaiAuth !== false) throw Object.assign(new Error('Codex needs you to sign in.'), { kind: 'signin' });
    const [ml, cf] = await Promise.all([this.call('model/list', {}), this.call('config/read', { includeLayers: false, cwd: this.cwd })]); this.models = ml.data || []; this.call('account/rateLimits/read', {}).then(r => this.limits(r.rateLimits), () => {});
    const servers = Object.fromEntries(Object.keys(cf.config?.mcp_servers || {}).map(n => [n, { enabled: false }])); this.tools = !!tools;
    if (tools) servers[OURS] = { url: tools.url, http_headers: { Authorization: 'Bearer ' + tools.token }, tool_timeout_sec: 1800, startup_timeout_sec: 20, default_tools_approval_mode: 'approve' };
    const t = await this.call('thread/start', { cwd: this.cwd, approvalPolicy: 'never', sandbox: 'read-only', ephemeral: true, environments: [], baseInstructions: system, config: { mcp_servers: servers } });
    if (t.thread?.environments?.length !== 0) throw Object.assign(new Error('This version of Codex is too old for Glide. Update it and try again.'), { kind: 'old' }); this.thread = t.thread.id;
    const st = await this.call('mcpServerStatus/list', { threadId: this.thread }); for (const s of st.data || []) if (s.name !== OURS && Object.keys(s.tools || {}).length) this.foul(s.name); return this;
  }
  foul(what) { this.kill(); throw Object.assign(new Error(`Codex came with something Glide doesn’t allow (${what}), so Glide stopped it.`), { kind: 'old' }); }
  limits(r) { const w = [r?.primary, r?.secondary].find(x => x?.windowDurationMins >= 7 * 1440); if (w) this.on({ t: 'usage', week: w.usedPercent / 100, resets: w.resetsAt }); }
  got(m) {
    if (m.id !== undefined && !m.method) { const c = this.calls.get(m.id); this.calls.delete(m.id); if (c) m.error ? c.no(Object.assign(new Error(m.error.message || 'Codex said no.'), { kind: /experimental|unknown|invalid/i.test(m.error.message || '') ? 'old' : '' })) : c.yes(m.result); return; }
    if (m.id !== undefined) return this.write({ id: m.id, error: { code: -32601, message: 'Not available in Glide. Ask in your answer instead.' } });
    const p = m.params || {}, it = p.item; if (p.threadId && this.thread && p.threadId !== this.thread) return;
    if (m.method === 'account/rateLimits/updated') return this.limits(p.rateLimits);
    if (m.method === 'item/agentMessage/delta') return this.on({ t: 'text', text: p.delta });
    if (m.method === 'item/started' || m.method === 'item/completed') {
      const done = m.method === 'item/completed'; if (it.type === 'commandExecution' || it.type === 'fileChange' || it.type === 'mcpToolCall' && it.server !== OURS) { try { this.foul(it.type === 'mcpToolCall' ? it.server : it.type); } catch (e) { this.dead = true; this.on({ t: 'gone', error: e.message, kind: 'old' }); } return; }
      if (it.type === 'imageGeneration') { if (!done) return; const own = path.join(process.env.CODEX_HOME || path.join(HOME, '.codex'), 'generated_images') + path.sep; let data = it.result ? Buffer.from(it.result, 'base64') : null; if (it.savedPath && path.resolve(it.savedPath).startsWith(own)) { try { data ||= fs.readFileSync(it.savedPath); fs.rmSync(it.savedPath); fs.rmdirSync(path.dirname(it.savedPath)); } catch { /* the folder has others in it */ } } return this.on({ t: 'picture', data, limit: it.failure?.type === 'usageLimitExceeded', resets: it.failure?.resetsAt }); } // Codex keeps a copy of its own: Glide has one, so that one goes
      if (it.type === 'agentMessage' && !done) return this.on({ t: 'block', kind: 'text' }); if (it.type === 'reasoning' && !done) return this.on({ t: 'block', kind: 'thinking' });
      if (it.type === 'webSearch') { const a = it.action || {}, q = a.query || a.queries?.[0] || it.query || ''; return this.on({ t: 'search', id: it.id, done, open: a.type === 'openPage' || a.type === 'findInPage' ? a.url : null, text: q, urls: JSON.stringify(it).match(/https?:\/\/[^\s"'\\)<>]+/g) || [] }); }
      return;
    }
    if (m.method === 'turn/started') { this.turnId = p.turn.id; if (this.halt) this.interrupt(); return; }
    if (m.method === 'turn/completed') { this.turnId = null; this.halt = false; return this.on({ t: 'done', stopped: p.turn.status === 'interrupted', error: p.turn.status === 'failed' ? why(p.turn.error) : null }); }
  }
  async turn({ text, blocks = [], level }) {
    const input = [...blocks.map(b => b.type === 'image' ? { type: 'image', url: `data:${b.source.media_type};base64,${b.source.data}` } : b.type === 'text' ? { type: 'text', text: b.text, text_elements: [] } : { type: 'text', text: '(The person attached a PDF, which can’t be opened here. Tell them.)', text_elements: [] }), { type: 'text', text, text_elements: [] }];
    await this.call('turn/start', { threadId: this.thread, input, ...choose(this.models, level) });
  }
  interrupt() { if (!this.turnId) { this.halt = true; return; } this.call('turn/interrupt', { threadId: this.thread, turnId: this.turnId }).catch(() => {}); }
  kill() { this.dead = true; this.calls.clear(); this.proc.stdin.destroy(); this.proc.kill(); }
}
module.exports = { find, Codex, choose };
