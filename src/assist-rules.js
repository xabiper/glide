'use strict';
// What the assistant has to ask about first. Glide enforces this itself: a web page (or the model) can't talk its way around it.
const NEVER_REMEMBER = /\b(buy|pay|purchase|order|checkout|donate|transfer|delete|remove|erase|trash)\b/i;
const RISKY = /\b(send|submit|post|publish|tweet|reply|share|comment|message|invite|buy|pay|purchase|place order|order|checkout|donate|transfer|subscribe|unsubscribe|delete|remove|erase|trash|discard|deactivate|cancel|confirm|accept|agree|approve|allow|authori[sz]e|grant|sign ?up|register|join|follow|install|download|upload|log ?out|sign ?out|save|update|apply|report|block|enviar|publicar|comprar|pagar|eliminar|borrar|aceptar|confirmar)\b/i;
const isWeb = u => /^https?:\/\//i.test(u || '');

// el: { label, tag, type, href, editable, form: { search, secret } | null }
function click(el) {
  const label = (el.label || '').trim(), short = label.length <= 40, word = short && (label.match(RISKY) || [])[0];
  if (word) return { ask: true, word: word.toLowerCase(), once: NEVER_REMEMBER.test(label) };
  if (el.tag === 'a' && isWeb(el.href)) return { ask: false };
  if (el.type === 'submit' && el.form && !el.form.search) return { ask: true, word: 'submit', once: el.form.secret };
  return { ask: false };
}
// Pressing Return: fine in a search box, a question anywhere it could send something.
function enter(el) {
  if (!el) return { ask: false };
  if (el.type === 'search' || el.form?.search) return { ask: false };
  if (el.editable || el.tag === 'textarea') return { ask: true, word: 'send', once: false };
  if (el.tag === 'input') return el.form ? { ask: true, word: 'submit', once: el.form.secret } : { ask: true, word: 'submit', once: false };
  return click(el);
}
// Keys. In a document they are just writing. Anywhere else a key can be a shortcut that sends or deletes, so those are a question.
function keys(k, el, doc) { // k: { name, ch, mods, hard } from assist-write.js
  if (k.name === 'Enter' && k.hard) return doc ? { ask: false } : { ask: true, word: 'send', once: false };
  if (k.name === 'Enter') return doc ? { ask: false } : k.mods.has('Shift') && el?.editable ? { ask: false } : enter(el);
  const field = !!el && (el.editable || el.tag === 'textarea' || el.tag === 'input' && !/^(button|submit|checkbox|radio|reset|file|image|range|color)$/.test(el.type));
  if (doc || field) return { ask: false };
  if (k.name === 'Space') return el ? click(el) : { ask: false };
  if (/^(Delete|Backspace)$/.test(k.name || '') || !k.hard && /^[#!]$/.test(k.ch)) return { ask: true, word: 'delete', once: true };
  return !k.name && !k.hard ? { ask: true, word: 'press keys', once: false } : { ask: false };
}
// A place for writing, not for sending: known document sites, or a big editor that isn't a chat. There, Return is only a new line.
const CHAT = /(^|\.)(discord\.com|slack\.com|messenger\.com|facebook\.com|instagram\.com|whatsapp\.com|telegram\.org|teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft|x\.com|twitter\.com|reddit\.com|tiktok\.com|snapchat\.com|roblox\.com|chat\.google\.com|messages\.google\.com|chatgpt\.com|claude\.ai|gemini\.google\.com|linkedin\.com|twitch\.tv)$/i;
const document_ = ({ app, host, h, editable, code }) => !!app || !CHAT.test(host || '') && !code && !!editable && h >= 200;
// Dropping something: fine, unless the place it lands (or the slider being slid) deletes, sends or pays.
const BIN = /(^|[^a-z])(trash|bin|recycle|delete|remove|discard|erase)([^a-z]|$)/i;
function drop({ from, to, on }) {
  const spaced = String(to?.words || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' '), bin = (spaced.match(BIN) || (to?.label || '').length <= 40 && (to?.label || '').match(BIN) || [])[2];
  if (bin) return { ask: true, word: 'delete', once: true };
  const word = on && (to?.label || '').length <= 40 && ((to?.label || '').match(RISKY) || [])[0] || from?.slider && ((from.label || '').match(RISKY) || [])[0];
  return word ? { ask: true, word: word.toLowerCase(), once: NEVER_REMEMBER.test(word) } : { ask: false };
}
// Passwords and card numbers are for the person to type, never the assistant.
const secret = el => !!el && (el.type === 'password' || /cc-|card.?num|cvc|cvv|security.?code|one-time-code|passw|\bssn\b|\biban\b/i.test(`${el.autocomplete || ''} ${el.name || ''} ${el.label || ''}`));
// A long address to a site nobody mentioned could be smuggling out something the assistant read.
function visit(url, { known, seen }) {
  let u; try { u = new URL(url); } catch { return { bad: true }; }
  if (!isWeb(u.href) || u.username || u.password) return { bad: true };
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i.test(u.hostname)) return { ask: true };
  if (seen(u.href) || known(u.hostname)) return { ask: false };
  if (/(^|\.)(google|bing|duckduckgo|brave|youtube|wikipedia)\.(com|org)$/i.test(u.hostname)) return { ask: false };
  return { ask: (u.search + u.hash).length > 100 || u.pathname.length > 180 || u.hostname.length > 70 };
}
module.exports = { drop, click, enter, keys, document: document_, secret, visit };
