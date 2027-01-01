// signs the QA account in on the local harness; same reroute as the specs
const LIVE='https://ops-intelligence-production.up.railway.app',SITE='http://127.0.0.1:18441',API='http://127.0.0.1:18442';
exports.acc=async(b,email,o={})=>{const c=await b.newContext({viewport:{width:1440,height:810},deviceScaleFactor:1,locale:'en-US',serviceWorkers:'block',acceptDownloads:true,...o});const p=await c.newPage();
 await p.route('https://cdn.shopify.com/**',r=>r.abort());await p.route(LIVE+'/**',async r=>{const x=await r.fetch({url:r.request().url().replace(LIVE,API)}).catch(()=>null);if(x)await r.fulfill({response:x}).catch(()=>{})});
 const l=await(await fetch(API+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'OpsQaLocalPass!2026'})})).json();
 await p.addInitScript(([d])=>{localStorage.setItem('ops_token',d.token);localStorage.setItem('ops_user',JSON.stringify(d.user));localStorage.setItem('ops-language','en');localStorage.setItem('ops-currency','USD')},[l]);
 await p.goto(SITE+'/app.html');await p.waitForFunction(()=>window.OPS_EXP2?.state?.bundle?.kpis,null,{timeout:40000});await p.waitForTimeout(2500);return p};
