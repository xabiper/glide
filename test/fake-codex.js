// Stands in for Codex in tests: speaks its app-server language and follows the same scripts as fake-claude.js, using Glide's real tools. Costs nothing.
const fs = require('fs'), rl = require('readline').createInterface({ input: process.stdin }), wait = ms => new Promise(r => setTimeout(r, ms)), out = o => process.stdout.write(JSON.stringify(o) + '\n'), note = (m, params) => out({ method: m, params });
let srv = null, n = 0, halt = false, turns = [], sys = ''; const T = { threadId: 'th-1', turnId: 'tu-1' }, bad = process.env.FAKE_CODEX || '';
const rpc = async (method, params) => (await (await fetch(srv.url, { method: 'POST', headers: { ...srv.http_headers, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) })).json()).result;
const say = async t => { note('item/started', { ...T, item: { type: 'agentMessage', id: 'm' + ++n, text: '' } }); for (const w of t.match(/\S+\s*/g)) { note('item/agentMessage/delta', { ...T, delta: w }); await wait(6); } };
const keep = () => fs.writeFileSync('codex.json', JSON.stringify({ turns, args: process.argv.slice(2), sys, servers: T.servers }));
const FLAG = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
async function turn(p) {
  const text = p.input.at(-1).text, mode = FLAG('fake-codex.txt') || bad; turns.push({ text, model: p.model, effort: p.effort, kinds: p.input.map(i => i.type) }); keep(); halt = false; note('turn/started', { threadId: T.threadId, turn: { id: 'tu-1' } });
  const end = (status, error = null) => note('turn/completed', { threadId: T.threadId, turn: { id: 'tu-1', status, error } }); note('account/rateLimits/updated', { rateLimits: { primary: { usedPercent: 1, windowDurationMins: 300 }, secondary: { usedPercent: 23, windowDurationMins: 10080, resetsAt: 1 } } });
  if (mode === 'limit') return end('failed', { message: 'You have hit your usage limit.', codexErrorInfo: 'usageLimitExceeded' }); if (mode === 'command') return note('item/started', { ...T, item: { type: 'commandExecution', id: 'c', command: 'ls' } });
  note('item/started', { ...T, item: { type: 'webSearch', id: 'w', query: '', action: null } }); note('item/completed', { ...T, item: { type: 'webSearch', id: 'w', query: 'foxes', action: { type: 'search', query: 'foxes', queries: null } } });
  if (!srv) { await say('# How plants make food\n\nFrom Codex.\n\n## Key points\n- ★ Plants make sugar [0:15]'); return end('completed'); }
  const s = /<already_started/.test(text) ? null : [...text.replace(/<chat_so_far[\s\S]*<\/chat_so_far>/, "").matchAll(/RUN (\[.*\])\n/g)].at(-1); if (!s) { await say(`Codex here. ${p.model} ${p.effort}.`); return end('completed'); }
  for (const [k, a] of JSON.parse(s[1])) { if (halt) return end('interrupted'); if (k === 'say') await say(a); else if (k === 'wait') { for (let i = 0; i < a / 50 && !halt; i++) await wait(50); } else await rpc('tools/call', { name: k, arguments: a }); } end(halt ? 'interrupted' : 'completed');
}
rl.on('line', async l => { const m = JSON.parse(l), R = result => out({ id: m.id, result }); if (m.id === undefined) return;
  if (m.method === 'initialize') return R({}); if (m.method === 'account/read') return R((FLAG('fake-codex.txt') || bad) === 'signin' ? { account: null, requiresOpenaiAuth: true } : { account: { type: 'chatgpt', planType: 'plus' }, requiresOpenaiAuth: true });
  if (m.method === 'model/list') return R({ data: [{ model: 'gpt-9-astra', isDefault: true, hidden: false, supportedReasoningEfforts: ['low', 'medium', 'high'].map(reasoningEffort => ({ reasoningEffort })) }, { model: 'gpt-8.2-sol', hidden: false, supportedReasoningEfforts: [] }, { model: 'gpt-8.1-sol', hidden: false }] });
  if (m.method === 'config/read') return R({ config: { mcp_servers: { node_repl: { command: 'x' }, mine: {} } } }); if (m.method === 'account/rateLimits/read') return R({ rateLimits: {} });
  if (m.method === 'thread/start') { const c = m.params.config.mcp_servers; T.servers = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.enabled !== false])); srv = c.glide_browser || null; sys = m.params.baseInstructions; if (srv) { await rpc('initialize', {}); T.tools = (await rpc('tools/list', {})).tools.map(t => t.name); } keep(); return R({ thread: { id: T.threadId, environments: m.params.environments } }); }
  if (m.method === 'mcpServerStatus/list') return R({ data: [{ name: 'glide_browser', tools: { a: 1 } }, { name: 'node_repl', tools: bad === 'extra' ? { js: 1 } : {} }] });
  if (m.method === 'turn/interrupt') { halt = true; return R({}); } if (m.method === 'turn/start') { R({ turn: { id: 'tu-1' } }); return turn(m.params); } out({ id: m.id, error: { code: -32601, message: 'unknown method' } });
});
