// Captures the real OPS screens (sample workspace, English, USD) that the listing images are built from.
// Needs the local sample server: python app-store-assets/listing-2026-12/source/sample_store_usd.py   Run: for j in desktop insights planning business mobile; do node capture.cjs $j & done; wait
const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const OUT=process.env.OUT||path.join(__dirname,'captures'); fs.mkdirSync(OUT,{recursive:true});
const LIVE='https://ops-intelligence-production.up.railway.app', SITE='http://127.0.0.1:18441', API='http://127.0.0.1:18442';
async function open(b,o){
 const c=await b.newContext({deviceScaleFactor:2,locale:'en-US',...o}); const p=await c.newPage();
 await p.route('https://cdn.shopify.com/**',r=>r.abort());
 await p.route(LIVE+'/**',async r=>{const x=await r.fetch({url:r.request().url().replace(LIVE,API)}).catch(()=>null); if(!x)return;
  await r.fulfill({response:x}).catch(()=>{});});
 await p.addInitScript(()=>{localStorage.setItem('ops-language','en');localStorage.setItem('ops-currency','USD');});
 await p.goto(SITE+'/app.html?demo=1'); await p.locator('#exp2-demo-reset-btn').waitFor({timeout:30000});
 await p.waitForFunction(()=>window.opsGetLiveProfitSnapshot?.()?.skus?.length>0); await p.waitForTimeout(2500);
 return p;
}
const go=async(p,r,o={})=>{await p.evaluate(([r,o])=>window.OPS_EXP2.navigate(r,o),[r,o]); await p.waitForTimeout(2600);};
// The sample bar and the round shortcut buttons are hidden: a merchant with a store does not see the first, and both cover figures.
const TIDY='#exp2-demo-bar,.exp2-demo-bar{display:none!important}*{animation:none!important;transition:none!important;caret-color:transparent!important}';
async function tidy(p){ await p.mouse.move(700,2).catch(()=>{}); await p.addStyleTag({content:TIDY}); await p.evaluate(()=>{
  const bar=document.querySelector('#exp2-demo-reset-btn'); let e=bar; while(e&&e.parentElement&&!/synthetic data/.test(e.innerText||''))e=e.parentElement; if(e)e.style.setProperty('display','none','important');
  document.querySelectorAll('body *').forEach(x=>{const s=getComputedStyle(x); if(s.position==='fixed'&&x.getBoundingClientRect().width<90&&x.getBoundingClientRect().right>innerWidth-90&&s.display!=='none')x.style.setProperty('visibility','hidden','important');});
  // The setup reminder leaves once a store is set up; the listing shows a store that is.
  [...document.querySelectorAll('button,a')].filter(x=>/^(Continue setup|Arrange this screen)$/.test(x.innerText.trim())).forEach(x=>{let e=x; while(e.parentElement&&e.parentElement.offsetHeight<90)e=e.parentElement; e.style.setProperty('display','none','important');});
 });}
// The white or tinted card around a heading, or its nth card-like ancestor.
async function card(p,text,name,up=0){ await tidy(p);
 const h=await p.evaluateHandle(([t,up])=>{ const all=[...document.querySelectorAll('body *')].filter(e=>e.offsetParent&&(e.innerText||'').trim()===t); let e=all[all.length-1],n=up;
  while(e){const s=getComputedStyle(e); if(parseFloat(s.borderTopLeftRadius)>=14&&e.offsetHeight>110&&(n--===0))return e; e=e.parentElement;} return null;},[text,up]);
 const el=h.asElement(); if(!el){console.log('MISSING',name,text);return;} await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
 await el.screenshot({path:`${OUT}/${name}.png`,omitBackground:true}); const b=await el.boundingBox(); console.log(name,Math.round(b.width),Math.round(b.height)); }
const ins=(p,d)=>go(p,'insights',{insightDomain:d});
const jobs={
 async desktop(b){ const p=await open(b,{viewport:{width:1360,height:860}}); await p.locator('[data-tip="Collapse side panel"]').click(); await p.waitForTimeout(800); await tidy(p); await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(300); await p.screenshot({path:OUT+'/overview.png'});
  await go(p,'actions'); await card(p,'Expected effect','action-detail'); await p.locator('[data-tip="Expand side panel"]').evaluate(e=>{e.blur();e.removeAttribute('data-tip')}).catch(()=>{}); await tidy(p); await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(300); await p.screenshot({path:OUT+'/actions.png'});
  await go(p,'memory'); await card(p,'Knows 2 of 9 topics','memory-topics'); { const r=p.getByText('Lead time 10 to 14 days').first(); await r.evaluate(e=>e.scrollIntoView({block:'center'})); await p.waitForTimeout(300); const bb=await r.evaluate(e=>{while(e.offsetHeight<70)e=e.parentElement; const q=e.getBoundingClientRect(); return {x:q.x,y:q.y,width:q.width,height:q.height};}); await p.screenshot({path:OUT+'/memory-row.png',clip:bb}); console.log('memory-row',JSON.stringify(bb)); }
  await go(p,'brief'); await card(p,'The most important thing today','brief-focus'); await tidy(p); await p.evaluate(()=>scrollTo(0,0)); await p.screenshot({path:OUT+'/brief.png'}); },
 async insights(b){ const p=await open(b,{viewport:{width:1440,height:1000}});
  await ins(p,'financial'); await card(p,'Where each sale goes','where-each-sale-goes'); await card(p,'What is happening?','finance-answers');
  await ins(p,'product'); await card(p,'What one sale leaves you','one-sale'); await card(p,'Products that carry your revenue','revenue-share');
  await ins(p,'marketing'); await card(p,'What your ad money brings back','ad-towers'); await card(p,'What is happening?','ad-answers'); await card(p,'Channel Spend vs Revenue','ad-channels'); },
 async planning(b){ const p=await open(b,{viewport:{width:1440,height:1000}});
  await ins(p,'inventory'); await card(p,'How long will each product last?','stock-days'); await card(p,'What is happening?','stock-answers'); await card(p,'Your shelf today','shelf');
  await ins(p,'forecasting'); await card(p,'The next 30 days','forecast'); await card(p,'What is happening?','forecast-answers');
  await go(p,'ask'); await p.getByText('Which products').first().click(); await p.getByText('How many days will stock last?').first().waitFor({timeout:20000}); await p.waitForTimeout(800); await card(p,'How many days will stock last?','ask-answer'); },
 async business(b){ const p=await open(b,{viewport:{width:1440,height:1000}});
  await ins(p,'stage3d'); await card(p,'Your business at a glance','building');
  for(const [t,n] of [['Mind map','mind-map'],['Growth steps','steps'],['Vault','vault'],['Money towers','towers']]){ await p.getByRole('button',{name:t,exact:true}).or(p.getByRole('tab',{name:t,exact:true})).first().click(); await p.waitForTimeout(1200); await card(p,'Your business at a glance',n);} },
 async mobile(b){ const p=await open(b,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const s=async n=>{await tidy(p); await p.waitForTimeout(300); await p.screenshot({path:`${OUT}/mobile-${n}.png`});};
  await p.evaluate(()=>scrollTo(0,0)); await s('overview');
  await p.getByText('Your business at a glance').first().evaluate(e=>{e.scrollIntoView();scrollBy(0,-34)}); await s('building');
  await go(p,'actions'); await s('actions'); await ins(p,'inventory'); await p.getByText('How long will each product last?').first().evaluate(e=>{e.scrollIntoView();scrollBy(0,-100)}); await s('inventory');
  await go(p,'brief'); await s('brief'); },
};
(async()=>{const b=await chromium.launch(); await jobs[process.argv[2]](b); await b.close();})().catch(e=>{console.error(e.message);process.exit(1)});
