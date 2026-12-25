'use strict';
/* The auto optimizer's eyes and hands in the main process: what every page costs, pausing hidden pages that work hard, and whether memory runs short.
   Which page gets what is decided in ui/smooth.js. How a page itself is made lighter is in src/guest.js. */
const { app } = require('electron'), { execFile } = require('child_process'), os = require('os');
let H = null, last = null, at = 0, timer = null; const watchers = new Map(), still = new Set();

const pidsOf = wc => { const s = new Set(); try { for (const f of wc.mainFrame.framesInSubtree) if (f.osProcessId > 0) s.add(f.osProcessId); } catch { /* it just went away */ } return s; };
function look() {
  const m = new Map(app.getAppMetrics().map(x => [x.pid, x])), now = Date.now(), dt = (now - at) / 1000, use = pid => { const a = last?.get(pid), b = m.get(pid); return a && b && dt > .3 ? Math.max(0, (b.cpu.cumulativeCPUUsage - a.cpu.cumulativeCPUUsage) / dt * 100) : 0; }, mb = pid => (m.get(pid)?.memory.workingSetSize || 0) / 1024;
  const pages = H.pages().map(wc => ({ id: wc.id, shell: H.shellOf(wc.id), pids: pidsOf(wc) })), share = new Map(); for (const p of pages) for (const k of p.pids) share.set(k, (share.get(k) || 0) + 1);
  const list = pages.map(p => { const o = { id: p.id, shell: p.shell, cpu: 0, mb: 0, alone: true, still: still.has(p.id) }; for (const k of p.pids) { const n = share.get(k); o.cpu += use(k); o.mb += mb(k) / n; if (n > 1) o.alone = false; } o.cpu = Math.round(o.cpu); o.mb = Math.round(o.mb); return o; }); // pages of one site can share a process, then what it uses can't be told apart
  let all = 0, size = 0; for (const [pid] of m) { all += use(pid); size += mb(pid); }
  const fresh = !!last; last = m; at = now; if (fresh) for (const [id] of watchers) H.tell(id, { type: 'load', dt, all: Math.round(all), mb: Math.round(size), list: list.filter(x => x.shell === id).map(({ shell, ...x }) => x) });
}
function watch(shell, ms) {
  if (ms) watchers.set(shell, Math.max(1000, Math.min(60000, ms | 0))); else watchers.delete(shell); clearInterval(timer); timer = null; const l = [...watchers.values()]; if (!l.length) { last = null; return; }
  timer = setInterval(() => { try { look(); } catch (e) { console.error('smooth', e.message); } }, Math.min(...l)); if (!last) look();
}

// Frozen means exactly that: the page stands still with everything in it, and goes on when somebody looks at it. Chromium does the waking by itself then.
async function command(wc, state) { const d = wc.debugger, had = d.isAttached(); if (!had) d.attach('1.3'); try { await d.sendCommand('Page.setWebLifecycleState', { state }); } finally { if (!had) try { d.detach(); } catch { /* already gone */ } } }
async function freeze(wc) {
  if (still.has(wc.id)) return true; if (wc.isCurrentlyAudible() || wc.isLoading() || wc.isDevToolsOpened()) return 'busy'; if (H.trusted(wc)) return 'trusted'; // it may ring, notify, or be a call
  const id = wc.id; still.add(id); wc.once('destroyed', () => still.delete(id)); try { await command(wc, 'frozen'); return true; } catch { still.delete(id); return 'no'; }
}
function wake(wc, quiet) { if (!wc || !still.delete(wc.id)) return false; if (!wc.isDestroyed()) command(wc, 'active').catch(() => {}); if (!quiet) H.tell(H.shellOf(wc.id), { type: 'woke', id: wc.id }); return true; }

const tight = () => new Promise(r => { // is the computer running out of memory?
  if (process.platform === 'darwin') return execFile('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { timeout: 2000 }, (e, o) => r(!e && +o >= 2)); r(os.freemem() / os.totalmem() < .08);
});
module.exports = { start(h) { H = h; }, watch, freeze, wake, tight, still, gone: id => watch(id, 0) };
