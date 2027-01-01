// Films OPS's own 3D scene frame by frame. node clip.cjs OUT name frames storyFrom storyTo swayFrom swayTo warm
const {chromium}=require('playwright');const fs=require('fs');const [O,name,N,s0,s1,w0,w1,warm]=process.argv.slice(2).map((x,i)=>i<2?x:+x);
(async()=>{fs.mkdirSync(`${O}/${name}`,{recursive:true});const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});const base='http://127.0.0.1:18441';await p.goto(base+'/robots.txt');
await p.setContent(`<link rel="stylesheet" href="${base}/ops-design.css"><body style="margin:0;background:#FBF7EF"><canvas id="c" style="position:absolute;inset:0;width:100vw;height:100vh"></canvas></body>`);
await p.evaluate(()=>Promise.all([document.fonts.load('600 40px "DM Sans"'),document.fonts.load('600 40px Newsreader')]));await p.addScriptTag({url:base+'/home-model.js'});
await p.evaluate(async()=>{let now=1000,q=[];window.requestAnimationFrame=f=>(q.push(f),q.length);window.cancelAnimationFrame=()=>{};performance.now=()=>now;window.tick=()=>{now+=1000/30;const c=q;q=[];c.forEach(f=>f(now))};
 const {createScene}=await import('/home-scene.js'),H=window.OPS_HOME_MODEL,m=H.compute({});const ch=[['meta',14814,57870],['google',8303,28663],['tiktok',4366,5182]];
 m.channels=ch.map(([id,spend,sales])=>({id,name:id,spend:spend*2.8,full:spend*2.8,sales:sales*2.8,roas:sales/spend}));m.taxPct=71;m.lights=[100,83,71,100,0];
 const s=window.S=createScene({canvas:document.getElementById('c'),still:false});s.resize(innerWidth,innerHeight);
 s.setState(m,{names:['Sales','Advertising','Tax vault','Contribution profit','Profit goal'],values:['$241,663','3.3× ROAS','71% full','$113,504','Set yours']});});
await p.evaluate(([s0,w0,warm])=>{S.setStory(s0);S.setSway(w0,0);for(let i=0;i<warm;i++)tick()},[s0,w0,warm]);
const e=t=>t*t*(3-2*t);const t=Date.now();for(let i=0;i<N;i++){const k=i/(N-1);await p.evaluate(([s,w])=>{S.setStory(s);S.setSway(w,0);tick()},[s0+(s1-s0)*e(k),w0+(w1-w0)*k]);await p.screenshot({path:`${O}/${name}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92})}
console.log(name,N,((Date.now()-t)/N).toFixed(0)+'ms/frame');await b.close()})().catch(e=>{console.error(name,e.message);process.exit(1)});
