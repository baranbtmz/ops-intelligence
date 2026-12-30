// Draws the home page's own 3D scene (home-scene.js) with the sample store's figures, for the feature image.
// Run while sample_store_usd.py is up:  node render-scene.cjs
const { chromium } = require('playwright'); const path=require('path');
const OUT=process.env.OUT||path.join(__dirname,'captures'), W=+(process.env.W||1600), H=+(process.env.H||620), NAME=process.env.NAME||'scene', P=+(process.env.P||0);
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2});
 const base='http://127.0.0.1:18441'; await p.goto(base+'/robots.txt');
 await p.setContent(`<link rel="stylesheet" href="${base}/ops-design.css"><body style="margin:0;background:#FBF7EF"><canvas id="c" style="position:absolute;inset:0;width:100vw;height:100vh"></canvas></body>`);
 await p.evaluate(()=>Promise.all([document.fonts.load('600 40px "DM Sans"'),document.fonts.load('600 40px Newsreader')]));
 await p.addScriptTag({url:base+'/home-model.js'});
 await p.evaluate(async P=>{
  const {createScene}=await import('/home-scene.js'), H=window.OPS_HOME_MODEL, m=H.compute({});
  // Figures of the sample store (see captures/overview.png and building.png). No goal is saved there, so the top floor stays dark.
  const ch=[['meta',15006,59342],['google',8070,27904],['tiktok',4386,5244]];
  m.channels=ch.map(([id,spend,sales])=>({id,name:id,spend:spend*2.8,full:spend*2.8,sales:sales*2.8,roas:sales/spend}));
  m.taxPct=72; m.lights=[100,84,72,100,0];
  const s=createScene({canvas:document.getElementById('c'),still:true}); s.resize(innerWidth,innerHeight);
  s.setState(m,{names:['Sales','Advertising','Tax vault','Contribution profit','Profit goal'],values:['$241,322','3.4× ROAS','72% full','$113,339','Set yours']}); s.setStory(P);
 },P);
 await p.waitForTimeout(3500); await p.locator('#c').screenshot({path:`${OUT}/${NAME}.png`}); await b.close();
})();
