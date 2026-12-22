// The bottom of the sidebar at every width: no button may sit on another one.
module.exports = async ({ js, shot, wait, ok }) => {
  await js('(S.settings.intro=false)'); await wait(1300);
  const lap = () => js(`(()=>{const b=[...document.querySelectorAll('#side footer button')].map(e=>e.getBoundingClientRect());let n=0;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++)if(b[i].right>b[j].left+.5&&b[j].right>b[i].left+.5&&b[i].bottom>b[j].top+.5&&b[j].bottom>b[i].top+.5)n++;const s=document.querySelector('#side').getBoundingClientRect();return [n,b.some(r=>r.right>s.right||r.left<s.left),document.querySelector('#side footer').classList.contains('two')]})()`);
  for (const [w, n, two] of [[252, 3, false], [208, 3, true], [208, 4, true], [230, 5, true], [380, 9, false], [208, 9, true]]) {
    await js(`(()=>{while(S.spaces.length<${n}){const o={id:'z'+S.spaces.length,name:'New',h:200,icon:S.spaces[0].icon,tabs:[],active:null};S.spaces.push(o);track.append(buildSpace(o))}while(S.spaces.length>${n}){track.lastChild.remove();S.spaces.pop()}S.sideW=${w};document.documentElement.style.setProperty('--sw','${w}px');paintDots()})()`); await wait(450);
    const l = await lap(); ok(`${n} spaces, ${w} wide: nothing overlaps`, l[0] === 0 && l[2] === two && !(n < 9 && l[1]) || (console.log(JSON.stringify(l)), false)); await shot(`${w}-${n}`);
  }
};
