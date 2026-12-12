'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn}=require('node:child_process'),{load,chromiumExecutable,mountFixturePath}=require('./browser-runtime.cjs');
const root=path.resolve(__dirname,'..'), sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function port(){
  const s=net.createServer();
  await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve);});
  const number=s.address().port;await new Promise(resolve=>s.close(resolve));return number;
}
async function main(){
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-victory-ui-'));
  const out=process.env.CIV_VICTORY_UI_OUTPUT;
  if(out)fs.mkdirSync(out,{recursive:true});
  const servers=[], errors=[];
  let browser;
  async function serve(state,label){
    const dir=path.join(temp,label);
    fs.mkdirSync(path.join(dir,'saves'),{recursive:true});
    fs.mkdirSync(path.join(dir,'web'));
    for(const item of ['src','players','sdk'])fs.symlinkSync(path.join(root,item),path.join(dir,item),'junction');
    for(const item of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,item),path.join(dir,item));
    for(const item of fs.readdirSync(path.join(root,'web'),{withFileTypes:true})){
      const from=item.name==='assets'&&process.env.CIV_VICTORY_ASSETS?path.resolve(process.env.CIV_VICTORY_ASSETS):path.join(root,'web',item.name);
      mountFixturePath(from,path.join(dir,'web',item.name));
    }
    fs.writeFileSync(path.join(dir,'saves','autosave.json'),state);
    const n=await port(),url='http://127.0.0.1:'+n;
    const server=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:dir,env:{...process.env,PORT:String(n)},stdio:['ignore','ignore','pipe']});
    servers.push(server);
    let stderr='';server.stderr.on('data',chunk=>{stderr+=chunk;});
    for(let i=0;i<120;i++){
      if(server.exitCode!==null)throw Error(stderr.replace(/(?:setup|access|token)=[^&\s]+/gi,'[redacted]'));
      try{if((await fetch(url+'/health')).ok){assert(!stderr.includes('Autosave could not be restored'));return url;}}catch(e){if(e instanceof assert.AssertionError)throw e;}
      await sleep(100);
    }
    throw Error('Fixture game did not start.');
  }
  async function open(url,viewport,touch=false){
    const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex.audio.music','0');});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.locator('#menu-continue').click({timeout:45000});
    await page.waitForFunction(()=>window.__civ?.game&&!window.__civ.menuShown&&window.__hexUiState?.view===0,null,{timeout:45000});
    await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
    return page;
  }
  try{
    const E=await import('../src/engine.mjs');
    const {field}=await import('./imperial-fixture.mjs');
    const {g,p,q,z}=field();
    Object.assign(g.settings,{playMode:'turns',gameSpeed:'blitz',autosaveEnabled:false,victories:['culture']});
    g.turn=73;
    q.tourists.visiting[p.id]=8;
    p.cultureTotal=1800;
    z.cultureTotal=700;
    const opening=E.serialize(g);
    q.tourists.visiting[p.id]=12;
    p.cultureTotal=2200;
    E.finishTurn(g,{actions:false});
    assert.equal(g.winner.type,'culture');
    const terminal=E.serialize(g);
    const [live,finished]=await Promise.all([serve(opening,'live'),serve(terminal,'finished')]);
    browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),
      args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--num-raster-threads=2']});
    const desktop=await open(live,{width:1280,height:800});
    const alert=desktop.locator('#victory-threat button'),detail=desktop.locator('#victory-threat-detail');
    assert.equal(await alert.count(),1);
    await alert.waitFor();
    assert.match(await alert.innerText(),/接近文化胜利/);
    assert(!(await detail.isVisible()),'quiet by default');
    if(out)await desktop.screenshot({path:path.join(out,'victory-dispatch.png'),animations:'disabled'});
    await alert.hover();
    assert.match(await detail.innerText(),/还差 3 名外来游客[\s\S]*8 \/ 11/);
    if(out)await desktop.screenshot({path:path.join(out,'victory-dispatch-hover.png'),animations:'disabled'});
    await desktop.mouse.move(5,260);
    assert(!(await detail.isVisible()),'hover dismisses when the pointer leaves');
    await desktop.locator('#map').focus();
    // Forward Tab on the map remains the existing pane hotkey. Reverse Tab
    // is native, and makes :focus-visible match actual keyboard navigation.
    for(let i=0;i<120;i++){
      if(await alert.evaluate(n=>document.activeElement===n))break;
      await desktop.keyboard.press('Shift+Tab');
    }
    assert(await alert.evaluate(n=>document.activeElement===n),'dispatch is keyboard reachable');
    assert(await detail.isVisible(),'Tab offers the same details as hover');
    await desktop.keyboard.press('Escape');
    await detail.waitFor({state:'hidden',timeout:3000});
    console.log('PASS standard desktop Continue, one quiet alert, hover and keyboard access');
    await desktop.close();

    const mobile=await open(live,{width:390,height:844},true);
    const mobileAlert=mobile.locator('#victory-threat button'),mobileDetail=mobile.locator('#victory-threat-detail');
    assert(!(await mobileDetail.isVisible()));
    const hud=await mobile.locator('#b-hud').boundingBox(),trigger=await mobileAlert.boundingBox();
    assert(trigger.y>=hud.y+hud.height,'the dispatch never covers the two-row resource bar');
    const task=await mobile.locator('#b4-tracker').boundingBox();
    assert(task.y>=trigger.y+trigger.height,'normal progression cards keep their own space');
    await mobileAlert.tap();
    assert(await mobileDetail.isVisible());
    const box=await mobileDetail.boundingBox();
    assert(box.x>=0&&box.x+box.width<=390);
    if(out)await mobile.screenshot({path:path.join(out,'victory-dispatch-touch.png'),animations:'disabled'});
    await mobileAlert.tap();
    assert(!(await mobileDetail.isVisible()),'tap toggles and dismisses');
    console.log('PASS standard phone Continue: tap disclosure stays inside viewport');
    await mobile.close();

    const result=await open(finished,{width:1280,height:800});
    const panel=result.locator('#modal .victory-result');
    await panel.waitFor({timeout:12000});
    assert.equal(await panel.locator('.victory-emblem use').getAttribute('href'),'#i-m-lyre');
    assert.deepEqual(await panel.locator('.victory-result-metrics dd').allInnerTexts(),['12','10']);
    assert.match(await panel.innerText(),/文化胜利/);
    assert(!(await result.locator('#victory-threat').isVisible()));
    if(out)await result.screenshot({path:path.join(out,'victory-culture-result.png'),animations:'disabled'});
    assert(await result.evaluate(()=>!!window.__civ.game.players[0].age?.pending),'fixture retains a pending age choice');
    await result.locator('#victory-inspect').click();
    await result.evaluate(()=>window.__civ.refresh(true));
    assert.equal(await result.locator('#b4-age[open]').count(),0,'no age-choice overlay after victory');
    await result.locator('#review-results-opener').click();
    await panel.waitFor();
    console.log('PASS inspecting a finished world with a pending age leaves the result shortcut usable');
    assert.deepEqual(errors,[]);
    console.log('PASS normal end-of-match dialog uses the culture emblem and decisive 12 vs 10');
  }finally{
    await browser?.close();
    for(const child of servers){
      child.kill();
      if(child.exitCode===null)await Promise.race([new Promise(resolve=>child.once('exit',resolve)),sleep(1500)]);
    }
    fs.rmSync(temp,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
