// Saves images.html and icon.svg as the PNG files that are uploaded, and fails when a text leaves its frame or touches a screen.
const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const OUT=path.join(__dirname,'..'), F={feature:'00-feature-image',f1:'01-business-at-a-glance',f2:'02-3d-business',f3:'03-contribution-profit',f4:'04-ad-spend',f5:'05-stock-and-forecast',f6:'06-next-action',mobile:'07-mobile'};
(async()=>{const b=await chromium.launch(), p=await b.newPage({viewport:{width:1600,height:900}}); await p.goto('file://'+path.join(__dirname,'images.html')); await p.evaluate(()=>document.fonts.ready);
 const bad=await p.evaluate(()=>{const r=e=>e.getBoundingClientRect(), hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1, out=[];
  document.querySelectorAll('img').forEach(i=>{if(!i.naturalWidth)out.push('missing '+i.src)});
  document.querySelectorAll('.frame').forEach(f=>{const R=r(f), T=[...f.querySelectorAll('.say>*,.sample')].map(e=>{const g=document.createRange();g.selectNodeContents(e);return[e,g.getBoundingClientRect()]});
   T.forEach(([e,x],i)=>{ if(x.left<R.left+30||x.right>R.right-30||x.top<R.top+20||x.bottom>R.bottom-20)out.push(f.id+' text near edge: '+e.textContent); f.querySelectorAll('.shot').forEach(s=>{if(hit(x,r(s)))out.push(f.id+' text on screen: '+e.textContent)}); T.slice(i+1).forEach(([q,y])=>{if(hit(x,y))out.push(f.id+' texts overlap: '+e.textContent+' / '+q.textContent)}); });
   const S=[...f.querySelectorAll('.shot')]; S.forEach((s,i)=>S.slice(i+1).forEach(q=>{if(hit(r(s),r(q)))out.push(f.id+' screens overlap')})); });
  return out;});
 for(const id in F) await p.locator('#'+id).screenshot({path:`${OUT}/${F[id]}.png`});
 await p.setViewportSize({width:1200,height:1200}); await p.setContent('<style>*{margin:0}svg{display:block}</style>'+fs.readFileSync(path.join(__dirname,'icon.svg'),'utf8')); await p.screenshot({path:OUT+'/icon-1200.png'});
 await b.close(); console.log(bad.length?bad.join('\n'):'layout clean'); process.exit(bad.length?1:0);
})();
