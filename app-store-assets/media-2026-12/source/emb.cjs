const {createHmac}=require('crypto');const {chromium}=require('playwright');
const API='http://127.0.0.1:18442',SHOP='qa-sandbox-store.myshopify.com',ADMIN=API+'/qa-shopify-admin.html';
const part=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function tok(){const n=Math.floor(Date.now()/1000);const b=`${part({alg:'HS256',typ:'JWT'})}.${part({iss:`https://${SHOP}/admin`,dest:`https://${SHOP}`,aud:'qa-shopify-key',sub:'1',nbf:n-5,iat:n-5,exp:n+600})}`;return b+'.'+createHmac('sha256','qa-shopify-secret-not-a-real-one-32b').update(b).digest('base64url')}
exports.openEmb=async(b,W=1440,H=810,d=2)=>{const p=await(await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:d})).newPage();
 await p.route('https://cdn.shopify.com/**',r=>r.fulfill({contentType:'text/javascript',body:`window.shopify={idToken:async()=>${JSON.stringify(tok())}};`}));
 await p.route(API+'/shopify/app?**',async r=>{const x=await r.fetch(),h={...x.headers()};delete h['content-security-policy'];await r.fulfill({response:x,headers:h})});
 await p.route(ADMIN,r=>r.fulfill({contentType:'text/html',body:`<body style="margin:0"><iframe name="ops" style="width:100%;height:${H}px;border:0;display:block" src="${API}/shopify/app?shop=${SHOP}&embedded=1&locale=en"></iframe>`}));
 await p.goto(ADMIN);const f=p.frame('ops');await f.waitForFunction(()=>document.querySelector('#sh-kpis')?.getAttribute('aria-busy')==='false');await p.waitForTimeout(1500);return [p,f]};
if(require.main===module)(async()=>{const b=await chromium.launch();const[p,f]=await exports.openEmb(b,1440,810,1);const h=await f.evaluate(()=>document.documentElement.scrollHeight);await p.locator('iframe').evaluate((e,h)=>e.style.height=h+'px',h);await p.setViewportSize({width:1440,height:h});await p.waitForTimeout(800);await p.screenshot({path:process.argv[2]});console.log(h);await b.close()})();
