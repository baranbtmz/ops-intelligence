const L=require('./lib.cjs');(async()=>{const b=await L.chromium.launch();const p=await L.open(b,{viewport:{width:414,height:736},isMobile:true,hasTouch:true,deviceScaleFactor:1});
await L.go(p,'overview');
const items=await p.evaluate(()=>[...document.querySelectorAll('nav button,nav a')].map((e,i)=>[i,e]).filter(([i,e])=>{const r=e.getBoundingClientRect();return r.width&&r.top>innerHeight-110&&r.bottom<=innerHeight+2}).map(([i,e])=>{const r=e.getBoundingClientRect();return[e.innerText.replace(/\s+/g,' ').trim(),r.x+r.width/2,r.y+r.height/2]}));
for(const [t,x,y] of items){await p.touchscreen.tap(x,y);await p.waitForTimeout(2500);console.log(t,'->',await p.evaluate(()=>{const v=e=>{const r=e.getBoundingClientRect();return e.offsetParent&&r.width>40&&r.top<innerHeight&&r.bottom>0};return[...document.querySelectorAll('h1,h2,h3,[role=dialog]')].filter(v).map(e=>e.innerText.trim().slice(0,30)).slice(0,3).join(' / ')+' | top: '+(document.elementFromPoint(90,22)?.innerText||'').slice(0,40)+' | overflow '+(document.documentElement.scrollWidth-innerWidth)}));
 await p.keyboard.press('Escape');}
await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
