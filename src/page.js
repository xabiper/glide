'use strict';
// Opens one of Glide's own pages in a window. On Windows that now and then fails for no reason (ERR_FAILED), and the next try works.
const wait = ms => new Promise(r => setTimeout(r, ms));
module.exports = async (win, file, tries = 6) => {
  for (let n = 1; ; n++) {
    try { const hash = module.exports.look(); return await (hash ? win.loadFile(file, { hash }) : win.loadFile(file)); } catch (e) { if (win.isDestroyed() || n >= tries) throw e; console.warn('page', n, e.code || e.message); await wait(150 * n); if (win.isDestroyed()) throw e; }
  }
};
module.exports.look = () => ''; // 'pepper' while Pepper mode is on, so these windows can dress for it (set in main.js)
