// Stands in for Claude in tests: follows a script from the message, using Glide's real tools. Costs nothing.
// Message: RUN [["say","text"],["tool",{args}],...]   An arg {"$":"Send"} becomes the ref of the item with that label.
const fs = require('fs'), rl = require('readline').createInterface({ input: process.stdin }), cfg = JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--mcp-config') + 1])).mcpServers.glide;
const out = o => process.stdout.write(JSON.stringify({ session_id: 'fake-1', ...o }) + '\n'), wait = ms => new Promise(r => setTimeout(r, ms)); let n = 0, seen = '', halt = false, init = false; const results = [];
const rpc = async (method, params) => (await (await fetch(cfg.url, { method: 'POST', headers: { ...cfg.headers, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) })).json()).result;
async function say(t) { out({ type: 'stream_event', event: { type: 'content_block_start', content_block: { type: 'text' } } }); for (const w of t.match(/\S+\s*/g)) { out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: w } } }); await wait(8); } }
const fill = a => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v && v['+'] ? v['+'].join('') : v && v.$ ? +(seen.match(new RegExp(`\\[(\\d+)\\] \\S+ "${v.$}`)) || [])[1] : v]));
rl.on('line', async l => { const m = JSON.parse(l); if (m.type === 'control_request') { halt = true; return out({ type: 'result', is_error: true, subtype: 'error_during_execution' }); } halt = false;
  if (!init) { init = true; await rpc('initialize', {}); const t = await rpc('tools/list', {}); out({ type: 'system', subtype: 'init', mcp_servers: [{ name: 'glide', status: 'connected' }], tools: t.tools.map(x => x.name) }); }
  const c = m.message.content, text = c.at(-1).text, s = text.match(/RUN (\[.*\])\n/); if (!s) { await say(`I got ${c.length - 1} files: ${c.slice(0, -1).map(b => b.type).join(', ')}.`); return out({ type: 'result', result: '' }); }
  out({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { seven_day: { utilization: .18 } } } });
  for (const [k, a] of JSON.parse(s[1])) { if (halt) return; if (k === 'say') { await say(a); continue; } if (k === 'wait') { await wait(a); continue; } out({ type: 'stream_event', event: { type: 'content_block_start', content_block: { type: 'tool_use' } } }); const r = await rpc('tools/call', { name: k, arguments: fill(a) }), t = r.content.map(x => x.text || x.type).join('\n'); if (/\[\d+\] /.test(t)) seen = t; results.push([k, !!r.isError, t]); fs.writeFileSync('results.json', JSON.stringify(results)); }
  if (!halt) out({ type: 'result', result: 'ok' });
});
