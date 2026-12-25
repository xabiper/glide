'use strict';
// What Dot makes of what it heard: words, or a groan, a laugh, a sigh, and how the words sounded. And how its own words should sound. Only plain functions, checked by test/dot-ears.js.
const HINT = 'Dot, Glide, YouTube, Roblox, Spotify.'; // names the speech model should expect

/* ---------- hearing ---------- */
// The sound detector knows 527 sounds; these are the ones people make.
const KIND = { Groan: 'groan', 'Wail, moan': 'groan', Grunt: 'groan', Roar: 'groan', Sigh: 'sigh', Gasp: 'gasp', Screaming: 'scream', Yell: 'yell', Shout: 'yell', Bellow: 'yell', Whoop: 'cheer', Cheering: 'cheer', Laughter: 'laugh', Giggle: 'laugh', Snicker: 'laugh', 'Belly laugh': 'laugh', 'Chuckle, chortle': 'laugh', 'Crying, sobbing': 'cry', Whimper: 'cry', Cough: 'cough', 'Throat clearing': 'cough', Sneeze: 'sneeze', Whistling: 'whistle', Humming: 'hum', Clapping: 'clap', Snoring: 'snore' };
const SPEECH = /^(?:Speech|.*speech.*|.*speaking.*|Conversation|Narration, monologue|Whispering)$/i;
// Written-out sounds. Letters people stretch are allowed to repeat.
const SAID = [['groan', /^(?:[aou]+r*g+h*|a+u+g*h+|u+g+h*|u+r+g+h*|g+r{2,}[a-z]*|r{3,}[a-z]*|r{2,}[aou]+h*|u+h{4,}|m+[pr]+h+|b+l+e+c*h+|o{2,}f+|n+g+h+|groan(?:s|ing)?|moan(?:s|ing)?)$/], ['laugh', /^(?:(?:[bmw]*[ha]?h+[aeio]+h*){2,}|(?:h+[aeio]+){2,}h*|laugh(?:s|ing|ter)?|giggl(?:es|ing))$/], ['sigh', /^(?:sigh(?:s|ing)?|p+h+e+w+|w+h+e+w+|h+a+h+)$/], ['cough', /^(?:a+h+e+m+|cough(?:s|ing)?)$/], ['scream', /^(?:a{3,}h*|a+h{5,}|e{4,}k*|scream(?:s|ing)?)$/], ['cheer', /^(?:y+a+y+|w+o{2,}h*o*|y+e+s{3,}|w+o{2,}w+|w+o+w{3,})$/], ['think', /^(?:h+m+|m{2,}|m+h+m*)$/], ['ahh', /^(?:a+h{1,4}|o+h{2,}|o{3,}h*)$/]];
const EMPTY = /^\W*(?:you|thank you(?: (?:so|very) much)?|thanks(?: for watching)?|bye(?:[- ]?bye)?|i'm sorry|so|the|hi|oh|okay)?\W*$/i; // what the speech model writes when there were no words
const KEEP = /^\W*(?:(?:hey |ok |okay )?dot\W+)?(?:please\W+)?(?:stop|cancel|wait|no|nope|help|never ?mind|hold on|enough|shut up)\b/i; // always taken as words, however loud
const tokens = t => t.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) || [];
const echo = t => { const w = tokens(t), h = tokens(HINT); return w.length > 1 && w.every(x => h.includes(x)); };

// text: from the speech model. tags: [[name, 0-1], …] from the sound detector, or none without it. Gives { text, sound, feel }
function mean(text, tags = []) {
  text = String(text || '').replace(/\[[^\]]*\]|\([^)]*\)|♪[^♪]*♪?/g, ' ').replace(/\s+/g, ' ').trim(); const w = tokens(text), of = Object.create(null); let speech = 0, other = 0;
  for (const [n, v] of tags) { const k = KIND[n]; if (k) of[k] = Math.max(of[k] || 0, v); else if (SPEECH.test(n)) speech = Math.max(speech, v); else other = Math.max(other, v); }
  const [top, score] = Object.entries(of).sort((a, b) => b[1] - a[1])[0] || [null, 0], kinds = w.length > 1 && w.every(x => /^h+[aeio]+h*$/.test(x)) && w.every(x => x[1] === w[0][1]) ? w.map(() => 'laugh') : w.map(x => SAID.find(([, re]) => re.test(x))?.[0]);
  if (w.length && kinds.every(Boolean)) { // only sounds, no words
    let k = kinds.find(x => x !== 'ahh') || 'ahh'; if (k === 'ahh') k = score > .12 && top !== 'cough' ? top : 'sigh'; if (k === 'think') return { text: '', sound: null, feel: null }; return { text: '', sound: k, feel: null };
  }
  const kept = KEEP.test(text) && !echo(text), blank = !w.length || !kept && ( EMPTY.test(text) && (!tags.length || speech < .5) || echo(text));
  if (blank) return { text: '', sound: score > .15 && score > speech * .5 ? top : null, feel: null };
  if (!kept && tags.length && score > .35 && score > speech * 1.4 && w.length < 4) return { text: '', sound: top, feel: null };
  if (!kept && tags.length && speech < .05 && (score > .3 || other > .4 || w.length < 3)) return { text: '', sound: score > .3 ? top : null, feel: null }; // nobody spoke: a door, music, a dog. The speech model still makes up whole sentences then
  const whisper = tags.find(([n]) => n === 'Whispering')?.[1] || 0, feel = of.laugh > .15 ? 'laughing' : of.cry > .2 ? 'crying' : whisper > .25 ? 'whispering' : Math.max(of.yell || 0, of.scream || 0) > .25 ? 'shouting' : of.sigh > .3 || of.groan > .2 || ['groan', 'sigh'].includes(kinds[0]) ? 'sighing' : null;
  return { text, sound: null, feel };
}
const DID = { groan: 'groaned', sigh: 'sighed', gasp: 'gasped', scream: 'screamed', yell: 'yelled', cheer: 'cheered', laugh: 'laughed', cry: 'sounded like they were crying', cough: 'coughed', sneeze: 'sneezed', whistle: 'whistled', hum: 'hummed', clap: 'clapped', snore: 'snored' };
const SHOWN = { groan: 'groan', sigh: 'sigh', gasp: 'gasp', scream: 'scream', yell: 'yell', cheer: 'cheer', laugh: 'laugh', cry: 'crying', cough: 'cough', sneeze: 'sneeze', whistle: 'whistle', hum: 'humming', clap: 'clap', snore: 'snore' };
const told = m => m.sound ? `(They ${DID[m.sound]}. No words.)` : (m.feel ? `(${m.feel}) ` : '') + m.text; // for the brain
const shown = m => m.sound ? `*${SHOWN[m.sound]}*` : `“${m.text}”`; // for the bubble

/* ---------- speaking ---------- */
// speed, pitch and loudness for each tone. Small steps: the voice stays the same person.
const TONE = { normal: [1.05, 1, 1], happy: [1.1, 1.035, 1], excited: [1.17, 1.06, 1.08], playful: [1.09, 1.05, 1], curious: [1.04, 1.03, 1], proud: [1.04, 1.015, 1.04], calm: [.97, .985, .92], gentle: [.95, .99, .84], sorry: [.96, .97, .88], sad: [.9, .955, .82], serious: [.98, .965, 1], tired: [.88, .95, .8] };
const TAG = new RegExp(`\\[\\s*(${Object.keys(TONE).join('|')})\\s*\\]`, 'gi'), NOISE = /<\s*\/?\s*(?:laugh|sigh|breath)\s*\/?\s*>/gi;
const plain = t => t.replace(TAG, '').replace(NOISE, '').replace(/[[<][a-z /]*$/i, '').replace(/[*_`#]+/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/ {2,}/g, ' ').replace(/ +([,.!?])/g, '$1').trim(); // what the bubble shows, also while half a tag is still on its way
// Cuts the answer into sentences as it comes in. from: how far it got. Gives what is ready and how far it is now.
function ready(t, from = 0, all = false, tone = 'normal') {
  const out = []; let i = from; const END = /[.!?…]+["'”’)\]]*(?=\s)|\n+/g; END.lastIndex = from; let m;
  const push = s => { const l = [...s.matchAll(TAG)]; if (l.length) tone = l.at(-1)[1].toLowerCase(); const say = s.replace(TAG, ' ').replace(NOISE, x => ` <${x.match(/laugh|sigh|breath/i)[0].toLowerCase()}> `).replace(/https?:\/\/\S+/g, 'the link').replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim(); if (/[\p{L}\p{N}]|<(?:laugh|sigh)>/u.test(say)) out.push({ text: say, tone }); };
  while ((m = END.exec(t))) { const e = m.index + m[0].length, s = t.slice(i, e); if (/\b(?:mr|mrs|ms|dr|st|vs|etc|e\.g|i\.e)\.$/i.test(s) || /\d\.$/.test(s) && /^\s*\d/.test(t.slice(e))) continue; push(s); i = e; }
  if (all) { push(t.slice(i).replace(/[[<][a-z /]*$/i, '')); i = t.length; } return { out, at: i, tone };
}
const LANGS = [['ko', /[\uac00-\ud7af]/], ['ja', /[\u3040-\u30ff]/], ['ru', /[\u0400-\u04ff]/], ['ar', /[\u0600-\u06ff]/], ['hi', /[\u0900-\u097f]/], ['el', /[\u0370-\u03ff]/], ['es', /[¿¡ñ]|\b(?:el|los|las|una|está|pero|para|con|qué|tus|aquí|hola|listo|quieres)\b.*\b(?:de|la|el|en|que|y|tus|algo|más|está|una|un|a)\b/i], ['fr', /\b(?:c'est|vous|je|les|une|est|avec|pour|j'ai)\b.*\b(?:de|la|le|et|que|à|dans|un|pas)\b/i], ['de', /[ß]|\b(?:ich|der|das|ist|nicht|und|dein)\b.*\b(?:ich|der|die|das|ist|und|zu|auf|nicht|in)\b/i], ['pt', /[ãõ]|\b(?:você|não|está|uma)\b/i], ['it', /\b(?:il|sono|che|gli|della|ho|è)\b.*\b(?:di|la|il|e|che|un|una|per)\b/i]];
const langOf = t => LANGS.find(([, re]) => re.test(t))?.[0] || 'en';
const same = (a, b) => { const x = tokens(a), y = new Set(tokens(b)); return x.length > 0 && x.filter(w => y.has(w)).length / x.length >= .6; }; // did it only hear itself?

/* ---------- being talked to in the middle of a job ---------- */
const LEAD = '(?:(?:no|ok|okay|please|just|hey|oh|um|uh|and|dot)\\W+)*', TAIL = w => `(?:\\W+(?:${w}))*\\W*$`;
const STOP = new RegExp(`^\\W*${LEAD}(?:stop|cancel|never ?mind|enough|shut up|that[’']?s enough|forget (?:it|that|about it)|abort|para|detente|alto)${TAIL('it|that|this|now|right|please|dot|doing|everything|working|there|stop|enough|all|of')}`, 'i');
const PAUSE = new RegExp(`^\\W*${LEAD}(?:wait|hold on|hold up|hang on|pause|(?:give me |just )?(?:a|one) (?:sec|second|moment|minute)|not yet|espera)${TAIL('wait|please|now|dot|up|there|for|a|one|me|it|just|sec|second|moment|minute|on|hold|un|momento')}`, 'i');
const GO = new RegExp(`^\\W*${LEAD}(?:(?:you can )?(?:go on|go ahead|continue|carry on|keep going|resume|go|proceed)|sigue|contin[uú]a)${TAIL('now|please|dot|then|with|it|that|on')}`, 'i');
const TURN = /^\W*(?:(?:hey|ok|okay|oh|um|uh|dot|please|and|but)\W+)*(?:no|nope|nah|not|don[’']?t|stop|wait|hold on|hang on|undo|go back|cancel)\b|\b(?:instead|actually|wrong|i meant|i said|not that|not this|the other|rather|undo|go back|changed my mind)\b/i; // changes what it is about to do, so the next step waits
const aside = t => STOP.test(t) ? 'stop' : PAUSE.test(t) ? 'pause' : GO.test(t) ? 'go' : TURN.test(t) ? 'turn' : 'more';

const VOICES = { F1: ['Nora', 'warm'], F2: ['Zoe', 'bright'], F3: ['Maya', 'calm'], F4: ['Lily', 'light'], F5: ['June', 'soft'], M1: ['Leo', 'light'], M2: ['Max', 'deepest'], M3: ['Theo', 'deep'], M4: ['Sam', 'clear'], M5: ['Gus', 'round'] };
module.exports = { HINT, mean, told, shown, TONE, plain, ready, langOf, same, aside, VOICES };
