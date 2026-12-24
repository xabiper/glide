// Makes one of Glide's own pages fail to open the first few times, the way Windows now and then does. The function it gives back ends that and says how many were left.
const { BrowserWindow } = require('electron');
module.exports = (times, page) => {
  const real = BrowserWindow.prototype.loadFile; let left = times;
  BrowserWindow.prototype.loadFile = function (file, ...more) { if (left > 0 && file.includes(page)) { left--; return Promise.reject(Object.assign(new Error('ERR_FAILED (-2), on purpose'), { code: 'ERR_FAILED' })); } return real.call(this, file, ...more); };
  return () => { BrowserWindow.prototype.loadFile = real; return left; };
};
