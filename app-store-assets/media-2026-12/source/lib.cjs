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
module.exports={chromium,open,go,tidy,ins:(p,d)=>go(p,"insights",{insightDomain:d})};
