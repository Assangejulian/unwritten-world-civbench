// Real desktop server, saved-player world, and the normal city production panel.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn}=require('node:child_process'),assert=require('node:assert/strict');
const runtime=require('./browser-runtime.cjs'),{chromium}=runtime.load('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const out=process.env.CIV_REPEAT_OUT||fs.mkdtempSync(path.join(os.tmpdir(),'civ-repeat-evidence-'));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'civ-repeat-server-'));
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const base='http://127.0.0.1:'+port;
 for(const k of ['package.json','server.mjs'])fs.copyFileSync(path.join(root,k),path.join(dir,k));
 const link=(src,dest)=>fs.symlinkSync(src,dest,fs.statSync(src).isDirectory()?(process.platform==='win32'?'junction':'dir'):'file');
 for(const k of ['src','players','sdk','tools'])link(path.join(root,k),path.join(dir,k));
 fs.mkdirSync(path.join(dir,'web'));fs.mkdirSync(path.join(dir,'saves'));
 for(const k of fs.readdirSync(path.join(root,'web')))link(k==='assets'&&process.env.CIV_REPEAT_ASSETS||path.join(root,'web',k),path.join(dir,'web',k));
 const {field}=await import('./imperial-fixture.mjs'),{serialize,applyAction}=await import('../src/engine.mjs');
 const {g,p,home,tile}=field();g.seed='REPEAT-PROJECT-WORKSHOP';
 p.techs.push('pottery','writing');const near=tile(4,3);near.territoryCity=home.id;
 applyAction(g,p,{type:'produce',city:home.id,item:'campus',tile:near.id});
 home.production=null;home.buildings.push('campus');home.districts.push({item:'campus',tile:near.id});near.district={item:'campus',city:home.id,kind:'district'};
 fs.writeFileSync(path.join(dir,'saves','autosave.json'),serialize(g));
 const child=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:dir,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});
 let log='',browser;child.stderr.on('data',b=>{log+=b;});
 try{
  const url=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server startup: '+log)),25000);child.on('message',m=>{if(m?.type==='desktop-setup'){clearTimeout(timer);resolve(m.url);}});child.once('exit',code=>{clearTimeout(timer);reject(Error('Server exited '+code));});});
  browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1400,height:950},reducedMotion:'reduce'});
  const errors=[],actions=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&r.url()===base+'/api/action')actions.push(r.postDataJSON());});
  await page.goto(url);await page.waitForFunction(()=>window.__civ?.menuShown);await page.locator('#menu-continue').click();
  await page.waitForFunction(()=>!window.__civ?.menuShown&&window.__civ?.game?.seed==='REPEAT-PROJECT-WORKSHOP');
  const task=page.locator('.pt-main.k-production');
  for(let i=0;i<16&&!await task.count();i++)await page.locator('[data-pt-cycle="1"]').click();
  await task.click();
  const workshop=page.locator('dialog[data-workshop]');
  const search=workshop.locator('.cw-search');
  await search.fill('科研资助');
  await workshop.getByRole('button',{name:'重复此项目'}).click();
  await workshop.getByRole('button',{name:'停止重复',pressed:true}).waitFor();
  const active=async()=>page.evaluate(()=>window.__civ.game.cities.find(c=>c.owner===0).production);
  const on=await active();assert.equal(on.item,'research');assert.equal(on.repeat,true);
  const repeat=workshop.getByRole('button',{name:'停止重复',pressed:true});
  fs.mkdirSync(out,{recursive:true});
  for(const [width,height,tag] of [[1400,950,'workshop'],[390,844,'mobile']]){
   await page.setViewportSize({width,height});
   const box=await repeat.boundingBox();
   assert(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
   assert.equal(await repeat.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(223, 193, 129)');
   await workshop.screenshot({path:path.join(out,'repeat-project-'+tag+'.png')});
  }
  await page.setViewportSize({width:1400,height:950});
  await workshop.getByRole('button',{name:'停止重复',pressed:true}).click();
  await workshop.getByRole('button',{name:'重复此项目',pressed:false}).waitFor();
  const off=await active();assert.equal(off.item,'research');assert.equal(off.progress,on.progress);assert.equal(off.repeat,undefined);
  await search.fill('侦察兵');assert.equal(await workshop.locator('.cw-detail [data-cw-repeat]').count(),0);
  await workshop.locator('.cw-submit').click();
  await page.waitForFunction(()=>window.__civ.game.cities.find(c=>c.owner===0).production?.item==='scout');
  assert.deepEqual(actions.map(a=>a.action?.repeat),[true,false,undefined]);
  assert.deepEqual(errors,[]);
  console.log('PASS normal workshop starts/stops repeat and starts the ordinary order without it; screenshot '+out);
 }finally{await browser?.close();child.kill();await new Promise(resolve=>child.exitCode!==null||child.signalCode!==null?resolve():child.once('exit',resolve));fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
