// Walks the running app and writes what the screen showed, step by step. The cursor, zoom and voice are added in edit.py.
const {chromium}=require('playwright');const fs=require('fs');const {acc}=require('./acc.cjs');const {openEmb}=require('./emb.cjs');const L=require('./lib.cjs');
const seg=process.argv[2],DIR=process.argv[3]+'/'+seg;fs.mkdirSync(DIR,{recursive:true});
const beats=[];let p,n=0,ev;const V={viewport:{width:1440,height:810},deviceScaleFactor:2};
const beat=id=>{ev=[];beats.push({id,ev})};
const snap=async(d=0)=>{const f=`${String(n++).padStart(4,'0')}.jpg`;await p.screenshot({path:DIR+'/'+f,type:'jpeg',quality:88});ev.push({t:'img',f,d})};
const wait=ms=>p.waitForTimeout(ms);
const hold=d=>ev.push({t:'hold',d});
const box=async l=>{const b=await l.boundingBox();return{x:b.x+b.width/2,y:b.y+b.height/2,...{w:b.width,h:b.height,l:b.x,t:b.y}}};
const move=async(l,o={})=>{const b=await box(l);const x=b.l+b.w*(o.fx??.5),y=b.t+b.h*(o.fy??.5);await p.mouse.move(x,y);await wait(120);ev.push({t:'cur',x,y,d:o.d||700});await snap();return[x,y]};
const click=async(l,o={})=>{const[x,y]=await move(l,o);ev.push({t:'click'});await p.mouse.click(x,y);for(const w of o.quick?[80]:[60,150,350,900]){await wait(w);await snap(60)}if(o.wait){await wait(o.wait);await snap()}};
const zoom=(b,d=900)=>ev.push({t:'zoom',...(b?{x:b.x,y:b.y,z:b.z||1.35}:{x:720,y:405,z:1}),d});
const zoomTo=async(l,z=1.35)=>{const b=await box(l);zoom({x:b.x,y:b.y,z})};
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const scroll=async(dy,o={})=>{const f=o.frame||p.mainFrame();const y0=await f.evaluate(()=>scrollY),mx=await f.evaluate(()=>document.documentElement.scrollHeight-innerHeight);const y1=Math.max(0,Math.min(mx,o.to!==undefined?o.to:y0+dy));if(Math.abs(y1-y0)<3)return;const N=Math.round((o.d||1100)/33.3);for(let i=1;i<=N;i++){await f.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y0+(y1-y0)*ease(i/N));await snap(33.3)}await wait(250);await snap()};
const topOf=(t,f)=>(f||p.mainFrame()).evaluate(t=>{const a=[...document.querySelectorAll('body *')].filter(e=>e.offsetParent&&(e.innerText||'').trim()===t);const e=a[a.length-1];return e?e.getBoundingClientRect().top+scrollY:null},t);
const scrollText=async(t,off=90,o={})=>{const y=await topOf(t,o.frame);if(y===null)throw Error('no text '+t);await scroll(0,{...o,to:y-off})};
const nav=async(r,o={})=>{await L.go(p,r,o)};
const side=t=>p.locator('aside,nav').getByText(t,{exact:true}).first();
const demo=async b=>{p=await L.open(b,V);await wait(500)};
const tile=t=>p.getByRole('button',{name:t,exact:true}).locator('visible=true').last();
const btn=t=>p.getByRole('button',{name:t,exact:true}).or(p.getByRole('tab',{name:t,exact:true})).first();
const S={
async b(b){let f;[p,f]=await openEmb(b);beat('b1');await snap();ev.push({t:'cur',x:900,y:600,d:0});hold(1500);await move(f.locator('h1'),{fx:.5});
 beat('b2');{const l=f.getByText('How ready your profit figure is');await zoomTo(l,1.4);await move(f.getByText('Store connected').first());await move(f.getByText('8 products read').first());await move(f.getByText('Real costs: 7 of 8').first());hold(900);}
 beat('b3');zoom(null);await scroll(360,{frame:f});await move(f.getByText('Contribution profit').first());
 beat('b4');await scrollText('Store connection',60,{frame:f,d:1800});const g=f.locator('.sh-src');await zoomTo(g.nth(2),1.3);for(const i of [0,1,2,5])await move(g.nth(i),{d:520});await move(f.getByRole('button',{name:'Refresh permissions'}));hold(500);zoom(null);},
async c(b){await demo(b);beat('c1');await snap();ev.push({t:'cur',x:700,y:560,d:0});hold(2600);await move(p.getByText('Start with these today').first());await move(p.getByText('Consider reordering 3 products that sell').first());
 beat('c2');await scrollText('Revenue',140);for(const t of ['Contribution profit','Profit margin','Orders'])await move(p.getByText(t,{exact:true}).first(),{d:600});
 beat('c3');await scroll(0,{to:0,d:700});await click(side('Insights'));await click(tile('Sales Forecast'),{wait:900});const g=p.getByText('Overall Business Health Gauge').first();await scrollText('Details and tools',90);await click(g,{wait:600});const h=await box(p.locator('#ops-insights-charts').first());zoom({x:h.x-120,y:h.t+120,z:1.4});await move(p.locator('#ops-insights-charts h3').first());hold(1500);},
async d(b){await demo(b);await nav('overview');beat('d1');await snap();ev.push({t:'cur',x:900,y:500,d:0});await click(side('3D Business'),{wait:900});await scrollText('Your business at a glance',50);hold(800);
 beat('d2');await click(p.getByRole('button',{name:/^Advertising/}).last());hold(900);await click(p.getByRole('button',{name:/^Tax vault/}).last());hold(600);
 beat('d3');await click(btn('Mind map'),{wait:700});hold(700);const r=p.locator('input[type=range]').first();const bb=await r.boundingBox();await move(r,{fx:.02});ev.push({t:'click'});for(let i=1;i<=24;i++){const k=ease(i/24);await r.evaluate((e,k)=>{e.value=+e.min+(+e.max-+e.min)*k*.6;e.dispatchEvent(new Event('input',{bubbles:true}))},k);ev.push({t:'cur',x:bb.x+bb.width*(.02+.58*k),y:bb.y+bb.height/2,d:0});await snap(60)}await wait(600);await snap();hold(900);
 beat('d4');await click(btn('Money towers'),{wait:900});hold(700);},
async e(b){await demo(b);beat('e1');await snap();ev.push({t:'cur',x:900,y:500,d:0});await click(side('Finance'),{wait:800});await scrollText('Where each sale goes',60);for(const t of ['Product cost','Advertising','Payment fees'])await move(p.locator('main').getByText(t,{exact:true}).last(),{d:480}).catch(()=>{});await move(p.getByText('Contribution profit you keep').first(),{d:600}).catch(()=>{});
 beat('e2');await scrollText('Your profit statement',60);await move(p.getByRole('button',{name:'Download for Excel (CSV)'}).first());hold(500);
 beat('e3');await scroll(0,{to:0,d:900});await click(tile('Product Profitability'),{wait:900});await scrollText('What one sale leaves you',60);const s=p.locator('select').filter({hasText:'Obsidian Gua Sha'}).first();await move(s);ev.push({t:'click'});await s.selectOption({label:'Obsidian Gua Sha'});await wait(700);await snap();await zoomTo(p.getByText('What one sale leaves you').first(),1.3);hold(1500);
 beat('e4');zoom(null,700);await scrollText('Products that carry your revenue',60);hold(400);
 beat('e5');await scroll(0,{to:0,d:900});await click(tile('Inventory'),{wait:900});await scrollText('How long will each product last?',60);for(const t of ['Shea Lip Balm','Amino Gel Cleanser','Peptide Serum 30 ml'])await move(p.getByText(t,{exact:true}).first(),{d:500});hold(500);},
async f(b){await demo(b);beat('f1');await snap();ev.push({t:'cur',x:900,y:500,d:0});await click(side('Ask OPS'),{wait:900});await click(p.getByText('Which products').first());
 beat('f2');await p.getByText('How many days will stock last?').first().waitFor({timeout:20000});await wait(800);await snap();await scrollText('How many days will stock last?',330);await move(p.getByText('Next step',{exact:true}).first());hold(600);
 beat('f3');await scroll(0,{to:0,d:500});await click(side('Insights'));await click(tile('Sales Forecast'),{wait:900});await scrollText('The next 30 days',60);await move(p.getByText('expected sales').first());await move(p.getByText('What is happening?').first());hold(500);
 beat('f4');await scroll(0,{to:0,d:700});await click(tile('What-if Simulator'),{wait:900});await scrollText('You decide, OPS does the maths',60);const i=p.locator('input[placeholder="Today 69"]').first();await click(i,{quick:1});for(const c of '75'){await p.keyboard.type(c);await wait(150);await snap(220)}await i.blur();await wait(700);await snap();await move(p.getByText('Kept per sale').first());hold(1400);},
async g(b){await demo(b);beat('g0');await snap();ev.push({t:'cur',x:900,y:500,d:0});await click(p.getByText('Daily brief',{exact:false}).locator('visible=true').first(),{wait:900});await move(p.getByText(/Yesterday brought/).locator('visible=true').first());await move(p.getByText('The most important thing today').locator('visible=true').first());hold(600);beat('g1');await click(side('Action Center'),{wait:900});await scroll(80,{d:500});for(const t of ['What is happening?','Why it matters','What to do'])await move(p.getByText(t,{exact:true}).last(),{d:600});
 beat('g2');await click(btn('Start'),{wait:900});await wait(500);await snap();hold(1500);
 beat('g3');await scroll(0,{to:0,d:300});await click(side('Insights'));await click(tile('Reports'),{wait:900});const d=p.waitForEvent('download',{timeout:15000});await scrollText('The first page of your report',70);await click(btn('PDF'));const x=await d;console.log('downloaded',x.suggestedFilename());await wait(800);await snap();await move(btn('Excel'));hold(700);},
async h(b){p=await acc(b,'qa-standard@ops-verify.local',V);
 // the test account's sign-in name is blurred, a login is never shown
 await p.evaluate(()=>{const f=()=>{for(const e of document.querySelectorAll('body *'))if(!e.children.length&&/ops-verify\.local|^qa-standard$/.test((e.textContent||'').trim()))e.style.filter='blur(6px)'};f();new MutationObserver(f).observe(document.body,{subtree:true,childList:true})});await wait(300);beat('h1');await snap();ev.push({t:'cur',x:900,y:560,d:0});await scrollText('Revenue',200);await move(p.getByText('Last 30 days',{exact:true}).first());hold(500);
 beat('h2');await scroll(0,{to:0,d:500});await click(side('Finance'),{wait:900});await move(p.getByText('Sample data',{exact:true}).last());await move(p.getByText('How does it open?').first());hold(300);
 beat('h3');await click(p.locator('[data-door-plans]').first(),{wait:900});await p.getByText('Your analyses',{exact:true}).first().waitFor();await move(p.getByText('you can use').first());await scroll(430,{d:1300});hold(1200);await scroll(330,{d:1200});hold(600);
 beat('h4');await scroll(0,{to:0,d:900});await move(p.getByText('One store analysis uses 1').first(),{fx:.3});hold(400);
 let f;[p,f]=await openEmb(b);beat('h5');await f.evaluate(()=>{const e=document.querySelector('.sh-plan');scrollTo(0,e.getBoundingClientRect().top+scrollY-190)});await wait(500);await snap();ev.push({t:'cur',x:720,y:300,d:0});hold(900);const pl=f.locator('.sh-plan').nth(3).locator('button,a');await move(pl);hold(400);},
async i(b){await demo(b);beat('i1');await snap();ev.push({t:'cur',x:900,y:500,d:0});await click(side('Settings & store'),{wait:900});await click(p.getByText('Preferences and Theme').first(),{wait:700});const t=await topOf('Deutsch');await scroll(0,{to:t-330});await move(p.getByRole('button',{name:'English',exact:true}));await move(p.getByRole('button',{name:'Deutsch',exact:true}));hold(300);
 beat('i2');await scroll(0,{to:0,d:900});await click(p.getByText('Data and Privacy').first(),{wait:700});await move(p.getByRole('button',{name:/account records/}));await move(p.getByRole('button',{name:/workspace data/}));await move(p.getByRole('link',{name:'Privacy policy'}).or(p.getByRole('button',{name:'Privacy policy'})).last());
 const q=await(await b.newContext(V)).newPage();beat('i3');p=q;await p.goto('https://opsintelligence.org/privacy.html');await wait(900);await snap();ev.push({t:'cur',x:720,y:600,d:0});await scroll(500,{d:1500});hold(300);await p.goto('https://opsintelligence.org/support.html');await wait(900);await snap();hold(1500);},
};
(async()=>{const b=await chromium.launch();const t=Date.now();await S[seg](b);await b.close();fs.writeFileSync(DIR+'/seg.json',JSON.stringify(beats));console.log(seg,'ok',n,'shots',Math.round((Date.now()-t)/1000)+'s')})().catch(e=>{console.error(seg,'FAIL',e.message.slice(0,300));process.exit(1)});
