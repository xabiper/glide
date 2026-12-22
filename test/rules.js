// node test/rules.js : what must be asked about, and what must not
const r = require('../src/assist-rules'), a = require('assert'); const b = (label, o = {}) => ({ label, tag: 'button', type: '', ...o }), f = { search: false, secret: false };
for (const l of ['Send', 'Buy now', 'Place order', 'Delete account', 'Post', 'Unsubscribe', 'Sign up', 'Confirm', 'Enviar', 'Log out', 'Accept all']) a(r.click(b(l)).ask, l);
for (const l of ['Next', 'Inbox', 'Show more', 'Compose', 'Archive', 'Sort by date', 'Close']) a(!r.click(b(l)).ask, l);
a(r.click(b('Continue', { type: 'submit', form: f })).ask); a(!r.click(b('Go', { type: 'submit', form: { search: true } })).ask); a(r.click(b('Buy now')).once && r.click(b('Delete')).once && !r.click(b('Send')).once);
a(!r.click({ label: 'How to buy a used car without getting ripped off', tag: 'a', href: 'https://x.org/a' }).ask); a(r.click({ label: 'Unsubscribe', tag: 'a', href: 'https://x.org/u' }).ask);
a(!r.enter({ tag: 'input', type: 'search' }).ask); a(r.enter({ tag: 'textarea' }).ask); a(r.enter({ tag: 'div', editable: true }).ask); a(r.enter({ tag: 'input', type: 'text', form: f }).ask); a(!r.enter({ tag: 'input', type: 'text', form: { search: true } }).ask);
for (const e of [{ type: 'password' }, { autocomplete: 'cc-number' }, { name: 'cvv' }, { autocomplete: 'one-time-code' }]) a(r.secret(e)); a(!r.secret({ type: 'text', name: 'q', label: 'Search' }));
const k = { known: h => h === 'known.com', seen: u => u === 'https://a.org/?' + 'x'.repeat(200) }, v = u => r.visit(u, k), long = '?d=' + 'x'.repeat(150);
a(v('https://evil.com/' + long).ask); a(!v('https://known.com/' + long).ask); a(!v('https://new-site.com/page').ask); a(!v('https://a.org/?' + 'x'.repeat(200)).ask); a(!v('https://www.google.com/search?q=' + 'x'.repeat(150)).ask); a(v('file:///etc/passwd').bad); a(v('javascript:alert(1)').bad); a(v('http://127.0.0.1:99/').ask); a(v('http://192.168.1.1/').ask); a(v('https://user:pw@x.com').bad); a(v('https://google.com.evil.com/' + long).ask);
console.log('rules: all good');
