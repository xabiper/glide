// A pretend YouTube Music search page for the tests. Like the real one it opens on a mixed list, and only shows songs or videos after a press on Songs or Videos.
// Each result: { id, t, by, d, k } with k ATV (the plain song), OMV (official music video) or UGC (somebody's upload).
const len = d => `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`;
module.exports = (songs, videos) => `<!doctype html><meta charset=utf-8><title>Search</title><ytmusic-chip-cloud-chip-renderer><a>Videos</a></ytmusic-chip-cloud-chip-renderer><ytmusic-chip-cloud-chip-renderer><a>Songs</a></ytmusic-chip-cloud-chip-renderer><main></main><script>
const L=${JSON.stringify({ Songs: songs, Videos: videos }).replace(/</g, '\\u003c')},main=document.querySelector('main'),el=(n,c,t)=>{const e=document.createElement(n);e.className=c||'';if(t)e.textContent=t;return e},len=${len};
const show=(of,l)=>{main.replaceChildren();const s=el('ytmusic-shelf-renderer');s.append(el('h2','',of));for(const x of l){const r=el('ytmusic-responsive-list-item-renderer'),a=el('a');a.href='/watch?v='+x.id;r.append(a,el('div','title',x.t),el('div','secondary-flex-columns',x.k==='ATV'?x.by+' • The LP • '+len(x.d)+' 12M plays':x.by+' • 3M views • '+len(x.d)));r.data={v:'MUSIC_VIDEO_TYPE_'+x.k};s.append(r)}main.append(s)};
for(const c of document.querySelectorAll('ytmusic-chip-cloud-chip-renderer'))c.querySelector('a').onclick=()=>setTimeout(()=>show(c.textContent,L[c.textContent]),120);
show('Top result',L.Videos);</script>`;
