const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs/promises'),path=require('node:path');
const audit=require('./browser-runtime.cjs'),{chromium}=audit.load('playwright');
(async()=>{
 const port=Number(process.env.CIV_UI_TEST_PORT)||43906,base='http://127.0.0.1:'+port;
 const {compileDriver}=await import('../src/drivers.mjs');
 for(const file of ['01_astra.cpp','02_legion.cpp'])await compileDriver(file);
 const launch=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
 let browser,serverLog='';
 for(const stream of [launch.stdout,launch.stderr])stream.on('data',b=>{serverLog+=b.toString();serverLog=serverLog.slice(-8000);});
 const out=path.resolve(process.env.CIV_UI_OUTPUT||'output/native-turn-mode-ui');await fs.mkdir(out,{recursive:true});
 try{
  let ready=false;for(let i=0;i<100;i++){if(await fetch(base+'/health').then(r=>r.ok).catch(()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,120));}assert(ready,serverLog);
  browser=await chromium.launch({headless:true,executablePath:audit.chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1380,height:965},reducedMotion:'no-preference'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.waitForFunction(()=>window.__civ?.game,{timeout:45000});
  await page.locator('#menu-new').click();
  await page.locator('#setup-mode-switch').waitFor();
  const left=page.locator('#setup-mode-realtime'),right=page.locator('#setup-mode-turns'),label=value=>page.locator('label[for="setup-mode-'+value+'"]');
  assert(await right.isChecked()&&await left.isDisabled(),'Human seat must lock to serial');
  await page.locator('#setup-size').selectOption('small');
  await page.locator('#setup-count').selectOption('2');
  for(const mode of ['agent','api','human']){
   await page.locator('[data-controller="0"]').selectOption(mode);
   assert(await right.isChecked()&&await left.isDisabled(),mode+' seat must lock to serial');
   assert.match(await page.locator('#setup-mode-detail').innerText(),/只能串行/);
  }
  await page.locator('#setup-all-native').click();
  assert(await left.isChecked()&&!await left.isDisabled(),'All-native defaults to realtime');
  assert(await page.locator('#create-world').isEnabled());
  assert(await page.locator('#setup-observer').isHidden(),'Local native matches start from the spectator view');
  await left.press('ArrowRight');
  assert(await right.isChecked(),'Arrow keys change the radio selection');
  await page.locator('.world-advanced summary').click();
  await page.locator('#setup-seed').fill('NATIVE-TURN-UI-MOVEMENT');
  await page.locator('.world-advanced summary').click();
  await page.locator('#setup-game-speed').selectOption('quick');
  const screenshots=process.env.CIV_UI_SKIP_SCREENSHOTS!=='1';
  if(screenshots)await page.screenshot({path:path.join(out,'selector-desktop.png')});
  await page.setViewportSize({width:390,height:844});
  const pick=await page.locator('#setup-mode-switch').boundingBox();
  assert(pick&&pick.x>=0&&pick.x+pick.width<=391,'Selector must fit the small layout');
  if(screenshots)await page.screenshot({path:path.join(out,'selector-mobile.png')});
  await page.setViewportSize({width:1380,height:965});
  let posted=page.waitForRequest(r=>r.url()===base+'/api/new'&&r.method()==='POST');
  await page.locator('#create-world').click();
  let data=(await posted).postDataJSON();assert.equal(data.playMode,'turns');assert.equal(data.nativeTurns,true);
  await page.waitForFunction(()=>window.__civ.session?.autonomous===true&&!window.__civ.menuShown,null,{timeout:120000});
  assert.match(await page.locator('#play').innerText(),/继续模拟/);
  assert.match(await page.locator('#step').innerText(),/推进一轮/);
  // The spectator only animates actions in view. Fit the two-seat world and let the camera settle before stepping.
  await page.keyboard.press('f');
  await page.waitForFunction(()=>{
   const r=window.__civ.renderer;
   return r.renderedFrames>=4&&r.modelsReady&&!r.targetCam&&Math.abs(r.zoom-r.minimumZoom)<.01;
  },null,{timeout:30000});
  const before=await page.evaluate(()=>({turn:window.__civ.game.turn,epoch:window.__civ.game.visuals.epoch,sequence:window.__civ.game.visuals.sequence}));
  await page.evaluate(sequence=>{
   const renderer=window.__civ.renderer,render=renderer.render.bind(renderer);let lastRender=-Infinity;
   renderer.render=()=>{
    // Reproduce a slow device in the real browser: at most six draw attempts
    // per second during this assertion, using the renderer's real frame clock.
    if(renderer.time-lastRender<1/6-.001)return;
    lastRender=renderer.time;
    const frames=renderer.renderedFrames,clock=renderer.spectatorMotion.clock,result=render();
    if(renderer.renderedFrames===frames||renderer.spectatorMotion.clock<=clock)return result;
    for(const [id,track] of renderer.spectatorMotion.tracks){
     const active=track.active,unit=renderer.unitsById.get(id),pose=unit&&renderer.unitPose(unit);
     if(!active?.clip.refs.some(([event])=>event>sequence)||pose?.stage!=='move')continue;
     const sprite=renderer.unitHits.find(h=>h.unit.id===id&&h.kind==='sprite'&&
       h.x<renderer.width&&h.x+h.width>0&&h.y<renderer.height&&h.y+h.height>0);
     if(!sprite)continue;
     const start=active.journey.points[0],end=active.journey.points.at(-1);
     if(Math.hypot(pose.position.x-start.x,pose.position.y-start.y)<=1||
        Math.hypot(pose.position.x-end.x,pose.position.y-end.y)<=1)continue;
     window.__nativeTurnMotionObserved={id,clock:renderer.spectatorMotion.clock,
       frames:renderer.renderedFrames,position:pose.position,start,end};
     renderer.render=render;break;
    }
    return result;
   };
  },before.sequence);
  await page.locator('#step').click();
  await page.waitForFunction(turn=>window.__civ.game.turn===turn+1&&!window.__civ.session.busy,before.turn,{timeout:30000});
  assert(await page.evaluate(()=>window.__civ.game.players.every(p=>!p.manual&&p.driver.calls>0)));
  const visuals=await page.evaluate(()=>window.__civ.game.visuals);
  assert.equal(visuals.epoch,before.epoch,'Round snapshots must keep the same presentation journal');
  assert(visuals.events.some(event=>event.id>before.sequence&&event.kind==='move'&&event.path.length>1),'The observer must receive the movements executed by the native drivers');
  try{await page.waitForFunction(()=>window.__nativeTurnMotionObserved,null,{timeout:15000});}
  catch(error){
   const motion=await page.evaluate(()=>{
    const r=window.__civ.renderer;
    return {reduced:r.reduced,camera:r.cam,zoom:r.zoom,now:r.actionTime,frames:r.renderedFrames,
     playbackClock:r.spectatorMotion.clock,tracks:r.spectatorMotion.stats(),visibleMoves:r.game.visuals.events.filter(e=>e.kind==='move'&&r.actionInViewport(r.game,e)).length};
   });
   throw new Error('A visible native unit must interpolate while marching: '+JSON.stringify(motion),{cause:error});
  }
  console.log('PASS native movement in an actual frame at ≤6 FPS '+JSON.stringify(await page.evaluate(()=>window.__nativeTurnMotionObserved)));
  await page.locator('#speed').selectOption('0.25');
  await page.waitForFunction(()=>window.__civ.session.rate===.25);
  await page.locator('#play').click();
  await page.waitForFunction(()=>window.__civ.session?.running===true);
  await page.locator('#speed').selectOption('0.05');
  await page.waitForFunction(()=>window.__civ.session.rate===.05);
  await page.locator('#play').click();
  await page.waitForFunction(()=>window.__civ.session?.presentationPaused&&!window.__civ.session.busy);
  const clocks=()=>page.evaluate(()=>{const r=window.__civ.renderer;return [r.actionTime,r.spectatorMotion.clock];});
  const pauseClocks=await clocks();
  await page.waitForTimeout(180);
  assert.deepEqual(await clocks(),pauseClocks,'Pausing freezes both effects and actual queued movement');
  const pausedTurn=await page.evaluate(()=>window.__civ.game.turn);
  await page.locator('#step').click();
  await page.waitForFunction(turn=>window.__civ.game.turn===turn+1&&!window.__civ.session.busy,pausedTurn,{timeout:30000});
  assert.equal(await page.evaluate(()=>window.__civ.session.presentationPaused),false,'Manual step enables movement while the simulation stays stopped');
  await page.evaluate(()=>window.__civ.openModal('setup'));
  await page.locator('#setup-size').selectOption('small');
  await page.locator('#setup-count').selectOption('2');
  await page.locator('#setup-all-native').click();
  await label('realtime').click();
  posted=page.waitForRequest(r=>r.url()===base+'/api/new'&&r.method()==='POST');
  await page.locator('#create-world').click();
  data=(await posted).postDataJSON();assert.equal(data.playMode,'realtime');assert.equal(data.nativeTurns,false);
  await page.waitForFunction(()=>window.__civ.session?.mode==='realtime'&&!window.__civ.menuShown,null,{timeout:120000});
  assert.deepEqual(errors,[]);
  await page.locator('#speed').selectOption('0.75');
  await page.waitForFunction(()=>window.__civ.session.rate===.75);
  console.log('PASS all-native realtime and serial create worlds; turn movement plays; human/MCP/API lock; keyboard and narrow layout');
 }catch(e){console.error(serverLog.replace(/#setup=[0-9a-f]+/gi,'#setup=[redacted]'));throw e;}finally{if(browser)await browser.close();launch.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
