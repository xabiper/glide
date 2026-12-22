'use strict';
/* Search looks: the results still come from Google, DuckDuckGo or Bing, straight from their own page. Only the styling changes, so they all match
   the calm look of Brave Search. Nothing on the page is moved or removed. Brave's own page already looks like this, so it stays as it is. */
const FONT = `system-ui,"Segoe UI Variable","Segoe UI",Inter,Helvetica,Arial,sans-serif`;
const LIGHT = '--gl:#434fcf;--gt:#000;--g2:#5b5b5f;--g3:#78787c;--gc:#f5f5f7;--gb:#fff;--gs:#fff;--gn:#e4e4e8;--gh:0 0 0 1px rgba(0,0,0,.06),0 2px 2px rgba(0,0,0,.03),0 8px 24px rgba(0,0,0,.05)';
const DARK = '--gl:#bcc6f3;--gt:#fff;--g2:#b4b4b8;--g3:#909093;--gc:#29292b;--gb:#1c1c1d;--gs:#39393b;--gn:#3a3a3d;--gh:none';
// one set of rules, told where each thing is on each site
const look = s => `
${s.fonts}{font-family:${FONT}!important;letter-spacing:0!important}
body{color:var(--gt)!important;-webkit-font-smoothing:antialiased}
${s.box}{background:var(--gs)!important;border:0!important;border-radius:26px!important;box-shadow:var(--gh)!important}
${s.input}{font:400 16px/24px ${FONT}!important;color:var(--gt)!important}
${s.tab}{font-size:14px!important;font-weight:500!important;color:var(--g2)!important}
${s.tabOn}{font-weight:650!important;color:var(--gt)!important}
${s.title}{font-size:21px!important;line-height:26px!important;font-weight:400!important;color:var(--gl)!important;text-decoration:none!important}
${s.title.split(',').map(x => x + ':hover').join()}{text-decoration:underline!important;text-underline-offset:3px;text-decoration-thickness:1px!important}
${s.site}{font-size:12px!important;line-height:17px!important;font-weight:600!important;color:var(--gt)!important}
${s.url}{font-size:12px!important;line-height:17px!important;font-weight:400!important;color:var(--g2)!important}
${s.text}{font-size:14.5px!important;line-height:22px!important;color:var(--gt)!important}
${s.card}{background:var(--gc)!important;border:0!important;border-radius:16px!important;box-shadow:none!important}
${s.pill}{border-radius:999px!important}
${s.more || ''}`;
const FIX = 'html{filter:invert(.89) hue-rotate(180deg)!important;background:#fff!important}img,video,picture,canvas,iframe,embed,object,svg image,[style*="background-image"],[style*="background:url"]{filter:invert(1) hue-rotate(180deg)!important}picture img{filter:none!important}';
const SITES = [
  { name: 'google', at: u => /^www\.google\.[a-z.]{2,6}$/.test(u.hostname) && u.pathname === '/search', noDark: true, css: look({
    fonts: 'body,#searchform *,#cnt :not(svg):not(path):not(.google-material-icons):not(.google-symbols):not([class*="material-icon"]):not(code):not(pre)', box: '.RNNXgb', input: 'textarea.gLFyf,input.gLFyf', tab: '.HTOhZ [role=listitem] *,.HTOhZ a *', tabOn: '.HTOhZ [aria-current=page] *,.HTOhZ [aria-disabled=true] *,.HTOhZ [selected] *', title: '#cnt a h3', site: '#rso .VuuXrf', url: '#rso cite,#rso cite *', text: '#rso .VwiC3b,#rso .VwiC3b span,#rso .VwiC3b em', card: '#rhs .kp-wholepage,#rhs .I6TXqe', pill: '#bres a[href^="/search"],.oIk2Cb a',
    more: '#fbar,#footcnt>div>div{background:transparent!important}#fbar{border-top:1px solid var(--gn)!important}#rso .MjjYud{margin-bottom:6px!important}.HTOhZ .R1QWuf{border-color:transparent!important}' }) },
  { name: 'duckduckgo', at: u => /^(www\.|noai\.|start\.)?duckduckgo\.com$/.test(u.hostname) && u.searchParams.has('q'), css: look({
    fonts: 'body,button,input,#header_wrapper *,#react-layout *', box: '#search_form>div>div', input: '#search_form_input', tab: '#react-duckbar nav li>a', tabOn: '#react-duckbar nav li>a[aria-current],#react-duckbar nav ul:first-of-type li:first-child>a', title: '[data-testid=result-title-a],[data-testid=result-title-a] *', site: '[data-testid=result] [data-testid=result-extras-site-search-link] p,[data-testid=result] a+div p', url: '[data-testid=result-extras-url-link],[data-testid=result-extras-url-link] *', text: '[data-result=snippet],[data-result=snippet] *', card: '[data-testid=sidebar] .react-module>div', pill: '[data-testid=sidebar] button',
    more: 'body,#header_wrapper{background:var(--gb)!important}#header_wrapper{box-shadow:0 1px 0 var(--gn)!important}#react-duckbar nav li>a::after{background:transparent!important}' }) },
  { name: 'bing', at: u => /^(www|cn)\.bing\.com$/.test(u.hostname) && u.pathname === '/search', noDark: true, css: look({
    fonts: 'body,#b_header *,#b_content *,#b_footer *', box: '.b_searchboxForm', input: '#sb_form_q', tab: '.b_scopebar li a', tabOn: '.b_scopebar li.b_active a', title: '#b_results .b_algo h2 a,#b_results .b_algo h2 a *', site: '.tptt', url: '.b_attribution cite,.b_attribution cite *', text: '#b_results .b_algo .b_caption p,#b_results .b_algo .b_caption p *', card: '#b_context .b_ans,#b_context .b_entityTP', pill: '.b_rs a,.b_vList .b_suggest a',
    more: '#b_header{border-bottom:1px solid var(--gn)!important}.b_scopebar li.b_active,.b_scopebar li.b_active a{border-color:transparent!important}.b_scopebar li.b_active::after,.b_scopebar li.b_active a::after{background:transparent!important}' }) },
];
const skinFor = url => { try { const u = new URL(url); return u.protocol === 'https:' && SITES.find(s => s.at(u)) || null; } catch { return null; } };
// dark: Glide is dark. own: the page is already dark by itself, so it only needs light text.
const cssFor = (site, dark, own) => `:root{${own || dark && !site.noDark ? DARK : LIGHT}}` + site.css + (dark && site.noDark && !own ? FIX : '');
const OWN = `(()=>{for(const q of ['#b_content','body']){const e=document.querySelector(q),m=e&&getComputedStyle(e).backgroundColor.match(/[\\d.]+/g);if(m&&(m[3]===undefined||+m[3]>.5))return .3*m[0]+.6*m[1]+.1*m[2]<110}return false})()`;
// Dresses a page as soon as it arrives, and again when the setting or light/dark changes.
function dress(wc, now) {
  const own = dress.own ||= {}; let key = null, want = '', turn = 0, sets = 0;
  const put = async (known) => {
    const { look, dark } = now(), s = look === 'Brave' && skinFor(wc.getURL()), me = ++turn; let css = '';
    if (s) { if (s.noDark && !known) { const o = await wc.executeJavaScript(OWN).catch(() => null); if (me !== turn || o === null) return; own[s.name] = o; } if (s.noDark && known && own[s.name] === undefined) return; css = cssFor(s, dark, s.noDark && own[s.name]); }
    if (css === want) return; want = css; const mine = ++sets, old = key; key = null; if (css) { const k = await wc.insertCSS(css, { cssOrigin: 'user' }).catch(() => null); if (mine === sets) key = k; else if (k) wc.removeInsertedCSS(k).catch(() => {}); } if (old) wc.removeInsertedCSS(old).catch(() => {});
  };
  wc.on('did-navigate', () => { key = null; want = ''; sets++; put(true); }); wc.on('dom-ready', () => put()); return () => { if (!wc.isDestroyed() && wc.getURL()) put(); };
}
// Every kind of result page (web, pictures, news, answers), for the Glide look.
const siteOf = url => { let u; try { u = new URL(url); } catch { return null; } const h = u.hostname, p = u.pathname; if (u.protocol !== 'https:') return null; return /^www\.google\.[a-z.]{2,6}$/.test(h) && p === '/search' ? 'google' : /^(www|cn)\.bing\.com$/.test(h) && /^\/(search|copilotsearch|(images|videos|news|shop)\/search)$/.test(p) ? 'bing' : /^(www\.|noai\.|start\.)?duckduckgo\.com$/.test(h) && u.searchParams.has('q') ? 'duckduckgo' : h === 'search.brave.com' && /^\/(search|images|news|videos|ask)$/.test(p) ? 'brave' : null; };
module.exports = { skinFor, siteOf, cssFor, dress, names: ['Glide', 'Brave', 'Original'] };
