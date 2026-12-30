// Two computers, one account: nothing may get lost or come back from the dead. Run: node test/merge.js
const M = require('../ui/merge'), assert = require('assert'); let n = 0;
const ok = (what, a, b) => { n++; try { assert.deepStrictEqual(a, b); } catch { console.log('FAIL', what, '\n  got ', JSON.stringify(a), '\n  want', JSON.stringify(b)); process.exitCode = 1; } };
const L = s => s.split('').map(k => ({ k })), S = l => l.map(x => x.k).join('');
const go = (b, l, r, f) => S(M.list(L(b), L(l), L(r), f));

ok('nothing changed', go('abc', 'abc', 'abc'), 'abc');
ok('added here', go('abc', 'xabc', 'abc'), 'xabc'); ok('added there', go('abc', 'abc', 'xabc'), 'xabc'); ok('added on both', go('abc', 'xabc', 'abcy').split('').sort().join(''), 'abcxy');
ok('removed here', go('abc', 'ac', 'abc'), 'ac'); ok('removed there', go('abc', 'abc', 'ac'), 'ac'); ok('removed on both', go('abc', 'b', 'bc'), 'b');
ok('added here while another went there', go('abc', 'xabc', 'ab'), 'xab'); ok('moved here', go('abc', 'cab', 'abc'), 'cab'); ok('moved there', go('abc', 'abc', 'cab'), 'cab'); ok('moved here, added there', go('abc', 'cab', 'abxc'), 'cabx');
ok('everything removed here', go('abc', '', 'abc'), ''); ok('first time: both together', go('', 'ab', 'cd', true).split('').sort().join(''), 'abcd'); ok('first time: the account’s order counts', go('', 'ba', 'ab', true), 'ab');
ok('changed there after it was removed here: it stays', M.list([{ k: 'a', v: 1 }], [], [{ k: 'a', v: 2 }]), [{ k: 'a', v: 2 }]);
ok('changed on one side', M.list([{ k: 'a', v: 1 }], [{ k: 'a', v: 1 }], [{ k: 'a', v: 2 }]), [{ k: 'a', v: 2 }]);
ok('changed on both: this computer', M.value(1, 2, 3), 2); ok('changed on both, joining: the account', M.value(1, 2, 3, true), 3); ok('visited on both: the latest', M.value({ l: 1 }, { l: 5 }, { l: 9 }), { l: 9 });
ok('a value that went away there', M.value(1, 1, undefined), undefined); ok('a default gives way to the account', M.value('def', 'def', 'mine', true), 'mine'); ok('something changed here stays when the account never heard of it', M.value(undefined, 5, undefined, true), 5);
ok('a part that is off here is left alone', M.parts({}, { a: { vals: { x: 1 }, lists: {} } }, { a: { vals: { x: 1 }, lists: {} }, b: { vals: { y: 2 }, lists: {} } }).b, { vals: { y: 2 }, lists: {} });
ok('a song file keeps its place', M.weave([{ id: 1 }, { id: 3 }, { id: 4 }], [{ id: 1 }, { id: 'f', own: 1 }, { id: 3 }], x => x.own).map(x => x.id), [1, 'f', 3, 4]);

// many random days on three computers that sync whenever they like: in the end they agree, whatever was added is there and whatever was removed is gone
let seed = 7; const rnd = k => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
for (let round = 0; round < 400; round++) {
  let cloud = { rev: 0, seen: [], list: [] }, rev = 0, id = 0; const gone = new Set(), born = new Set(), pcs = [0, 1, 2].map(() => ({ list: [], bases: [] }));
  const sync = (pc, lost) => { const b = pc.bases.find(b => b.rev === cloud.rev || cloud.seen.includes(b.rev)), m = M.list(b?.list || [], pc.list, cloud.list, !b), changed = !M.same(m, cloud.list); let r = cloud.rev; if (changed) { r = ++rev; if (!lost) cloud = { rev: r, seen: [cloud.rev, ...cloud.seen].slice(0, 40), list: m }; } pc.list = m; pc.bases = [{ rev: r, list: m }, ...pc.bases].slice(0, 6); };
  for (let i = 0; i < 40; i++) { const pc = pcs[rnd(3)], w = rnd(10); if (w < 4) { const k = 'n' + id++; pc.list = [{ k }, ...pc.list]; born.add(k); } else if (w < 5 && pc.list.length) { const at = rnd(pc.list.length); gone.add(pc.list[at].k); pc.list = pc.list.filter((_, j) => j !== at); } else sync(pc, w === 9); /* now and then another computer saved over it */ }
  for (let i = 0; i < 3; i++) for (const pc of pcs) sync(pc); const want = [...born].filter(k => !gone.has(k)).sort();
  for (const pc of pcs) ok('after a wild week (' + round + ')', pc.list.map(x => x.k).sort(), want); ok('same order everywhere', S(pcs[0].list), S(pcs[1].list)); if (process.exitCode) break;
}
console.log(process.exitCode ? 'broken' : `${n} merges came out right`);
