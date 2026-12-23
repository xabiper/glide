'use strict';
// Decides who answers: Claude or Codex, and how hard they should think. Runs on this computer, takes no time, and looks at the words, the files, the page and how much of each plan is left.
// Claude gets reading, writing, research and working on pages. Codex gets code, the terminal and tables of data. Either one covers for the other when it is missing, switched off or used up.
const LEVELS = ['quick', 'normal', 'deep'], SET = { Quick: 'quick', Balanced: 'normal', Deep: 'deep' }; // what the person can set it to; anything else means it decides by itself
const NAMED = [['codex', /\b(?:use|using|with|ask|try|switch to|let|via|through)\s+(?:the\s+)?(?:codex|chat\s?gpt|gpt[\w.-]*|openai)\b|^\W*(?:codex|chat\s?gpt)\b[\s,:]/i], ['claude', /\b(?:use|using|with|ask|try|switch to|let|via|through)\s+(?:the\s+)?(?:claude|opus|sonnet|haiku)\b|^\W*claude\b[\s,:]/i]];
const HARDER = /\bthink (?:hard|harder|deep|deeply|carefully)\b|\btake your time\b|\bin[- ]depth\b|\bstep by step\b|\bbe (?:really |very )?(?:careful|thorough)\b/i, LIGHTER = /\b(?:quick(?:ly)? (?:question|answer)|real quick|just quickly|tl;?dr)\b/i;
const CODE = /```|\b(?:code|coding|codes|coder|script|scripts|scripting|program(?:ming)?|python|javascript|typescript|node\.?js|html|css|luau?|c\+\+|c#|java|kotlin|swift|rust|golang|sql|regex|json|yaml|api|debug|debugging|compile|compiler|stack ?trace|traceback|syntax|exception|git|github|repo|repository|pull request|commit|npm|pip|terminal|command line|shell|powershell|arduino|algorithm|unit tests?|backend|frontend|webhook)\b|\b(?:undefined|null) (?:is not|reference)|\berror(?:s)? (?:on line|at line|code)\b|=>|\bfunction\s*\w*\(|\bdef \w+\(|#include/i;
const CODEHOST = /(^|\.)(?:github\.com|gitlab\.com|stackoverflow\.com|replit\.com|codepen\.io|jsfiddle\.net|codesandbox\.io|stackblitz\.com|leetcode\.com|colab\.research\.google\.com|vscode\.dev|create\.roblox\.com|devforum\.roblox\.com|npmjs\.com|pypi\.org|developer\.mozilla\.org)$/, LOCAL = /^(?:localhost|127\.0\.0\.1)$/;
const DATA = /\b(?:spreadsheets?|excel|google sheets?|csv|pivot|formulas?|vlookup|xlookup|columns?|rows?|cells?|data ?set|average of|sum of|calculate|regression|statistics)\b/i, SHEET = /docs\.google\.com\/spreadsheets|excel\.(?:new|cloud)|sheets\.new|\.(?:csv|tsv)\b/i;
const DO = /^\W*(?:(?:hey|hi|ok|okay|yo|pls|please|can you|could you|can u|just|now|and|also|then)\W+)*(?:open|close|go|play|pause|mute|unmute|skip|switch|pin|unpin|bookmark|save this|scroll|remind|set|start|stop|turn|change|make (?:it|the|my) (?:dark|light|louder|quieter|bigger|smaller|full)|put|move|show|hide|reload|refresh|new tab|find the tab|click|press|search|look up|google|zoom|remember|forget|undo|redo)\b/i;
const HARD = /\b(?:compare|comparison|research|investigate|analy[sz]e|analysis|evaluate|critique|feedback|proof ?read|review|plan (?:out|my|a|the|for)|study (?:plan|guide)|strategy|pros and cons|figure out|find out why|explain why|prove|summari[sz]e (?:all|every|these|the whole)|every (?:tab|page|email|one)|all (?:of )?my|whole (?:document|book|chapter|page|thing)|essay|report|thesis|argument|sources|organi[sz]e everything|which (?:one )?(?:is|should)|best (?:way|option|choice))\b/i;
const PICTURE = /\b(?:draw|paint|sketch|make|create|generate|design)\b[\s\S]{0,60}\b(?:picture|pic|image|photo|drawing|painting|logo|wallpaper|sticker|icon|poster|cartoon|avatar|art)s?\b|^\W*(?:please\s+|can you\s+|could you\s+)?(?:draw|paint|sketch)\b/i;
const TALK = /^\W*(?:hi|hey|hello|yo|thanks?|thank you|thx|ty|ok|okay|cool|nice|lol|good (?:morning|night)|bye)\b[\s\S]{0,20}$/i;
const MORE = /^\W*(?:yes|yeah|yep|yup|ya|sure|no|nope|nah|ok(?:ay)?|do (?:it|that|both|all)|go (?:ahead|on|for it)|continue|keep going|more|again|try again|the (?:first|second|third|last|other) one|why|how|what about|and|also|but|now|then|wait|actually|instead|make it|change (?:it|that)|undo that|fix (?:it|that)|shorter|longer|that one|it|this|that)\b/i;
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const count = s => (s.match(/\S+/g) || []).length;

// have: { claude: { ok, week }, codex: { ok, week } }   week is the used share of the weekly plan, 0 to 1
function pick({ text = '', files = [], url = '', terminal = false, last = null, effort = '', prefer = '', have }) {
  const t = String(text).trim(), n = count(t), host = hostOf(url), ok = w => !!have[w]?.ok, named = NAMED.find(([, re]) => re.test(t))?.[0] || null, pdf = files.some(f => f.type === 'document');
  let who = 'claude', level = 'normal', why = 'everyday things';
  const code = CODE.test(t) || files.some(f => /\.(?:js|mjs|ts|tsx|jsx|py|lua|luau|html|css|java|c|cpp|cs|h|rs|go|swift|sh|ps1|json|sql|rb|php)$/i.test(f.name || '')), data = SHEET.test(url) && !DO.test(t) || files.some(f => /\.(?:csv|tsv)$/i.test(f.name || '')) || DATA.test(t);
  const steps = (t.match(/\b(?:then|after that|and then|finally|next)\b|\n\s*(?:\d+[.)]|[-*])\s/gi) || []).length + (t.match(/[.;?!]\s+\S/g) || []).length, simple = DO.test(t) && n <= 14 && !steps && !HARD.test(t) && !files.length;
  if (TALK.test(t)) { level = 'quick'; why = 'a quick reply'; }
  else if (last && n <= 9 && MORE.test(t) && !CODE.test(t) && !(DO.test(t) && n > 3)) { who = last.who; level = last.level === 'quick' && HARD.test(t) ? 'normal' : last.level; why = 'keeps going with the same one'; }
  else if (PICTURE.test(t) && !CODE.test(t) && n <= 60 && steps < 2) { level = 'quick'; why = 'Codex draws the picture either way'; }
  else if (simple && !/```/.test(t)) { level = 'quick'; why = 'a quick job'; }
  else if (code || terminal && /\b(?:run|install|folder|files?|disk|process|computer|mac|desktop|downloads)\b/i.test(t) || (CODEHOST.test(host) || LOCAL.test(host)) && /\b(?:bug|error|fix|broken|works?|build|issue|why|write|change|explain)\b/i.test(t)) { who = 'codex'; why = 'code and the terminal'; level = n > 60 || steps > 2 || /\b(?:build|refactor|debug|architecture|rewrite|from scratch|why (?:does|is|do|won))/i.test(t) ? 'deep' : 'normal'; }
  else if (data) { who = 'codex'; why = 'tables and numbers'; level = HARD.test(t) || steps > 2 ? 'deep' : 'normal'; }
  else if (HARD.test(t) || pdf && n > 5 || n > 90 || steps > 3) { level = 'deep'; why = 'needs more thinking'; }
  if (SET[effort]) level = SET[effort];
  if (HARDER.test(t)) { level = 'deep'; why = 'you asked for more thinking'; } else if (LIGHTER.test(t) && level === 'normal' && !SET[effort]) level = 'quick';
  if (pdf) who = 'claude'; // Codex can't open PDFs
  const chosen = named || (have[prefer] ? prefer : ''); // said in this message, or set in the menu
  if (named) { who = named; why = 'you asked for it'; } else if (chosen && pdf && chosen === 'codex') why = 'Codex can’t open PDFs'; else if (chosen) { who = chosen; if (why !== 'you asked for more thinking') why = 'you chose it'; }
  const other = who === 'claude' ? 'codex' : 'claude';
  if (!ok(who) && ok(other)) { who = other; why = 'the other one isn’t available'; }
  else if (!chosen && !pdf && ok(other) && (have[who].week ?? 0) >= .85 && (have[other].week ?? 0) <= have[who].week - .15) { who = other; why = 'more of its plan is left'; }
  return { who, level, why };
}
module.exports = { pick, LEVELS, SET };
