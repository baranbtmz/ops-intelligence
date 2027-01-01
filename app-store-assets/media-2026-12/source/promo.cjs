// node promo.cjs ROOT from to step  -> frames
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const [R,a,b,s]=process.argv.slice(2);const OUT=R+'/pro/'+(process.env.FD||'f');fs.mkdirSync(OUT,{recursive:true});
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1920,height:1080}});
await p.route('http://promo.local/**',r=>{const u=new URL(r.request().url()).pathname;const f=u==='/'?__dirname+'/promo.html':u.startsWith('/c/')?R+'/pro'+u:u.startsWith('/fonts/')?'/home/user/ops-intelligence/assets'+u:R+u;r.fulfill(fs.existsSync(f)?{path:f,headers:{'access-control-allow-origin':'*'}}:{status:404,body:''})});
await p.goto('http://promo.local/');await p.evaluate(()=>Promise.all(['580 40px Newsreader','600 40px "DM Sans"','700 40px "DM Sans"','400 40px "DM Sans"'].map(f=>document.fonts.load(f))));const T=Date.now();let n=0;
for(let i=+a;i<+b;i+=+(s||1)){await p.evaluate(t=>seek(t),i/30);await p.screenshot({path:`${OUT}/${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:94});n++}
console.log(a,b,n,Math.round((Date.now()-T)/n)+'ms');await br.close()})().catch(e=>{console.error(e.message);process.exit(1)});
