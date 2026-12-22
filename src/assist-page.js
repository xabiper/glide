'use strict';
// Runs in its own isolated world inside a page, so the page's scripts can't see or change it. Finds what can be clicked and typed into.
module.exports = `(() => {
  if (globalThis.__glide) return;
  const R = new Map(); let n = 0;
  const SEL = 'a[href],button,input,textarea,select,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=option],[role=textbox],[role=combobox],[contenteditable=""],[contenteditable=true],[onclick]';
  const clean = s => (s || '').replace(/\\s+/g, ' ').trim();
  const all = (root, out = []) => { for (const e of root.querySelectorAll('*')) { if (e.matches(SEL)) out.push(e); if (e.shadowRoot) all(e.shadowRoot, out); } return out; };
  const seen = e => { const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) return null; const s = getComputedStyle(e); return s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .05 ? null : r; };
  const label = e => clean(e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') || '').split(' ').map(i => document.getElementById(i)?.textContent || '').join(' ')) || clean(e.labels?.[0]?.innerText) || clean(e.tagName === 'INPUT' && /submit|button|reset/.test(e.type) ? e.value : '') || clean(e.innerText) || clean(e.placeholder) || clean(e.title) || clean(e.querySelector?.('img[alt]')?.alt) || clean(e.name);
  const info = e => { if (!e || e === document.body) return null; const f = e.form || e.closest?.('form'), tag = e.tagName.toLowerCase();
    return { label: label(e).slice(0, 160), tag, type: (e.getAttribute('type') || (tag === 'button' && f ? 'submit' : '')).toLowerCase(), role: e.getAttribute('role') || '', href: e.href?.toString?.() || e.closest?.('a[href]')?.href || '', name: e.name || e.id || '', autocomplete: e.autocomplete || '', editable: !!e.isContentEditable,
      form: f ? { search: f.getAttribute('role') === 'search' || !!f.querySelector('input[type=search],[role=searchbox],input[name=q],input[name=search_query],input[name=search]'), secret: !!f.querySelector('input[type=password],[autocomplete^=cc-]') } : null }; };
  const get = ref => { const e = R.get(ref); return e?.isConnected ? e : null; };
  const deep = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
  globalThis.__glide = {
    read(from) {
      const t = (document.body?.innerText || '').replace(/[ \\t]+/g, ' ').replace(/\\n{3,}/g, '\\n\\n'), vh = innerHeight, list = [];
      for (const e of all(document)) { const r = seen(e); if (!r) continue; list.push([e, r]); }
      list.sort((a, b) => (a[1].top < 0) - (b[1].top < 0) || a[1].top - b[1].top || a[1].left - b[1].left);
      const items = list.slice(0, 170).map(([e, r]) => { let id = e.__gref; if (!id) { id = e.__gref = ++n; R.set(id, e); } const i = info(e), kind = i.editable || i.tag === 'textarea' || i.tag === 'input' && !/^(submit|button|checkbox|radio|reset|file|image)$/.test(i.type) ? 'field' : i.role || (i.tag === 'a' ? 'link' : i.type === 'submit' ? 'button' : i.type || i.tag), v = i.type === 'password' ? '' : clean(e.value ?? '').slice(0, 60);
        return '[' + id + '] ' + kind + ' "' + i.label.slice(0, 90) + '"' + (kind === 'field' && v ? ' = "' + v + '"' : '') + (e.tagName === 'SELECT' ? ' options: ' + [...e.options].slice(0, 25).map(o => clean(o.text)).join(' | ') : '') + (e.checked || e.getAttribute('aria-checked') === 'true' || e.getAttribute('aria-selected') === 'true' ? ' (on)' : '') + (e.disabled ? ' (disabled)' : '') + (kind === 'link' && i.href.startsWith('http') ? ' -> ' + i.href.slice(0, 200) : '') + (r.top > vh || r.bottom < 0 ? '' : ' *'); });
      return { url: location.href, title: document.title, text: t.slice(from, from + 14000), total: t.length, items, more: list.length - items.length, links: list.map(([e]) => e.href).filter(h => typeof h === 'string'), y: Math.round(scrollY), h: document.documentElement.scrollHeight, vh };
    },
    info: ref => info(get(ref)), active: () => info(deep()),
    async at(ref) { const e = get(ref); if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); await new Promise(r => setTimeout(r, 120)); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 200); let top = document.elementFromPoint(x, y); while (top?.shadowRoot?.elementFromPoint(x, y) && top.shadowRoot.elementFromPoint(x, y) !== top) top = top.shadowRoot.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, covered: !!top && top !== e && !e.contains(top) && !top.contains(e) }; },
    focus(ref) { const e = get(ref); if (!e) return false; e.focus(); if (e.select && e.tagName !== 'SELECT') e.select(); else if (e.isContentEditable) { const s = getSelection(), g = document.createRange(); g.selectNodeContents(e); s.removeAllRanges(); s.addRange(g); } return true; },
    choose(ref, text) { const e = get(ref); if (e?.tagName !== 'SELECT') return false; const o = [...e.options].find(o => clean(o.text).toLowerCase() === text.toLowerCase()) || [...e.options].find(o => clean(o.text).toLowerCase().includes(text.toLowerCase())); if (!o) return false; e.value = o.value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; },
    scroll(d) { const k = innerHeight * .85, m = { down: k, up: -k, top: -1e7, bottom: 1e7 }[d] ?? k; let e = document.scrollingElement; if (e.scrollHeight <= innerHeight + 4) e = [...document.querySelectorAll('*')].filter(x => x.scrollHeight > x.clientHeight + 40 && x.clientHeight > innerHeight * .4 && /auto|scroll/.test(getComputedStyle(x).overflowY)).sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0] || e; e.scrollBy({ top: m, behavior: 'instant' }); return [Math.round(e.scrollTop), e.scrollHeight]; },
  };
})()`;
