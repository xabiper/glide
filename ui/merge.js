'use strict';
/* Brings two computers together. Everything Glide keeps for you is turned into lists (each thing in them has a key, k) and single values.
   Three versions are compared: this computer, the one in your account, and the last one both of them knew (base). That way something you
   added here and something you removed there both come out right, in one go. Used by the window and by the app itself. */
const Merge = (() => {
  const tidy = (_k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v, str = v => v === undefined ? undefined : JSON.stringify(v, tidy), same = (a, b) => a === b || str(a) === str(b);
  // one value. first: this computer joins the account, so what is in the account wins
  function value(b, l, r, first) { if (same(l, r)) return l; if (same(l, b)) return r; if (same(r, b)) return l; if (l === undefined) return r; if (r === undefined) return l; if (l && r && typeof l === 'object' && typeof l.l === 'number' && typeof r.l === 'number') return l.l >= r.l ? l : r; return first ? r : l; }
  const byKey = list => { const m = new Map(); for (const x of list || []) if (x && x.k !== undefined && !m.has(x.k)) m.set(x.k, x); return m; };
  function list(b, l, r, first) {
    const B = byKey(b), L = byKey(l), R = byKey(r), keep = new Map();
    for (const k of new Set([...L.keys(), ...R.keys()])) {
      const x = L.get(k), y = R.get(k), was = B.get(k);
      if (x && y) keep.set(k, value(was, x, y, first)); else if (!was || !same(x || y, was)) keep.set(k, x || y); // new on one side, or changed there after the other side removed it
    }
    // the order: whoever moved things decides, and the rest slots in behind its neighbour
    const all = [...L.keys()].filter(k => R.has(k) && B.has(k)), was = [...B.keys()].filter(k => L.has(k) && R.has(k)), mine = !first && !same(all, was), A = (mine ? [...L.keys()] : [...R.keys()]).filter(k => keep.has(k)), other = (mine ? [...R.keys()] : [...L.keys()]).filter(k => keep.has(k)), out = [...A], has = new Set(A);
    let after = -1; for (const k of other) { if (has.has(k)) { after = out.indexOf(k); continue; } out.splice(++after, 0, k); has.add(k); }
    return out.map(k => keep.get(k));
  }
  // parts: { name: { vals: {}, lists: {} } }
  function parts(base, mine, theirs, first) {
    const out = {}; base ||= {}; theirs ||= {};
    for (const p of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const l = mine[p], r = theirs[p], b = base[p] || {}; if (!l || !r) { out[p] = l || r; continue; } // switched off here, or never sent before
      const o = out[p] = { vals: {}, lists: {} };
      for (const k of new Set([...Object.keys(l.vals || {}), ...Object.keys(r.vals || {})])) { const x = l.vals?.[k], y = r.vals?.[k], v = k.startsWith('s.') && (x === undefined || y === undefined) ? x ?? y : value(b.vals?.[k], x, y, first); if (v !== undefined) o.vals[k] = v; } // a setting that is missing was never removed: that Glide is older and doesn't know it
      for (const k of new Set([...Object.keys(l.lists || {}), ...Object.keys(r.lists || {})])) { const v = list(b.lists?.[k], l.lists?.[k], r.lists?.[k], first); if (v.length || l.lists?.[k] && r.lists?.[k]) o.lists[k] = v; } // an album that is gone leaves nothing behind
    }
    return out;
  }
  // Puts things that only exist on this computer (like a song file) back next to the neighbour they had
  function weave(merged, local, only) { const out = [...merged]; local.forEach((x, i) => { if (!only(x)) return; let at = i ? out.length : 0; for (let j = i - 1; j >= 0; j--) { const n = out.findIndex(y => y === local[j] || y.id !== undefined && y.id === local[j].id); if (n >= 0) { at = n + 1; break; } } out.splice(at, 0, x); }); return out; }
  return { value, list, parts, weave, same };
})();
if (typeof module !== 'undefined') module.exports = Merge;
