'use strict';
// Runs isolated inside each page. Only job: notice sideways two-finger swipes the page itself doesn't use.
const { ipcRenderer } = require('electron');
let sum = 0, timer = null, blocked = false;
const canScroll = (el, dx) => {
  for (; el && el.nodeType === 1; el = el.parentElement || el.getRootNode()?.host) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const o = getComputedStyle(el).overflowX, root = el === document.documentElement || el === document.body;
      if ((o === 'auto' || o === 'scroll' || root && o !== 'hidden') && (dx < 0 ? el.scrollLeft > 0 : el.scrollLeft < el.scrollWidth - el.clientWidth - 1)) return true;
    }
  }
  return false;
};
window.addEventListener('wheel', e => {
  if (!e.isTrusted || e.ctrlKey) return;
  if (sum === 0 && !blocked && (e.defaultPrevented || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.6 || canScroll(e.composedPath()[0], e.deltaX))) blocked = true;
  clearTimeout(timer);
  timer = setTimeout(() => { if (!blocked && sum) ipcRenderer.sendToHost('swipe-end', sum); sum = 0; blocked = false; }, 110);
  if (blocked) return;
  sum += e.deltaX;
  ipcRenderer.sendToHost('swipe', sum);
}, { passive: true });
