// Every interface test in all.mjs also has to be in the Windows list, or it would quietly never run there.
const fs = require('fs'), path = require('path');
const all = fs.readFileSync(path.join(__dirname, 'all.mjs'), 'utf8').match(/: \[('core'[^\]]*?), \.\.\./)[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
const runs = fs.readFileSync(path.join(__dirname, '../.github/workflows/windows.yml'), 'utf8').matchAll(/node test\/all\.mjs ([a-z0-9 ]+)/g), listed = new Set([...runs].flatMap(m => m[1].trim().split(/\s+/)));
const missing = all.filter(n => !listed.has(n) || !fs.existsSync(path.join(__dirname, n + '.js')));
console.log(missing.length ? 'Not in the Windows list: ' + missing.join(', ') : `All ${all.length} interface tests run on Windows`); process.exit(missing.length ? 1 : 0);
