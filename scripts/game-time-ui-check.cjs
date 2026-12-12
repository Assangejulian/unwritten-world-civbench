'use strict';
// Browser-only regression. Use a disposable local game, never the player's saves or a real AI.
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const net=require('node:net'),{spawn}=require('node:child_process');
const {setTimeout:pause}=require('node:timers/promises');
const {load,chromiumExecutable,mountFixturePath}=require('./browser-runtime.cjs');
const root=path.resolve(__dirname,'..');
async function port(){
  const server=net.createServer();
  await new Promise((ok,fail)=>{server.on('error',fail);server.listen(0,'127.0.0.1',ok);});
  const n=server.address().port;await new Promise(r=>server.close(r));return n;
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'civ-time-ui-')),errors=[];
  let browser,server;
  try{
    const E=await import('../src/engine.mjs');
    const seed='30秒的周期',saveLabel='测试45秒 · 周期计划';
    const game=E.createGame({seed,players:3,size:'small',playMode:'turns',autosaveEnabled:false});
    for(const file of ['server.mjs','package.json','src','players','sdk','scripts','environment','web']){
      mountFixturePath(path.join(root,file),path.join(temp,file));
    }
    fs.mkdirSync(path.join(temp,'saves'));
    fs.writeFileSync(path.join(temp,'saves','autosave.json'),E.serialize({...game,saveLabel}));
    const n=await port(),url='http://127.0.0.1:'+n;
    server=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:temp,env:{...process.env,PORT:String(n)},stdio:'ignore'});
    let ready=false;
    for(let i=0;i<200&&!ready;i++){
      try{ready=(await fetch(url+'/health')).ok;}catch{await pause(50);}
    }
    assert(ready,'disposable game server did not start');
    browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage({reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('hex.audio.music','0');
      const walker=document.createTreeWalker;
      window.bodyScans=0;
      document.createTreeWalker=function(root,...args){
        if(root===document.body)window.bodyScans++;
        return walker.call(this,root,...args);
      };
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__appBooted&&window.__civ?.session?.mode==='turns');
    assert((await page.locator('#menu-world').textContent()).includes(seed));
    await page.evaluate(()=>window.__hexUi.openModal('help'));
    assert.equal(await page.locator('#modal').getAttribute('data-page'),'help');
    assert.match(await page.locator('.help-columns').textContent(),/观演实时推演时，每 20 秒/);
    await page.evaluate(()=>window.__hexUi.openModal('saves'));
    assert.equal(await page.locator('.save-row strong').textContent(),saveLabel);
    assert.match(await page.locator('.save-row small').textContent(),/第 \d+ 回合 · 30秒的周期/);
    await page.evaluate(()=>window.__hexUi.closeModal());
    await page.evaluate(()=>window.__hexUi.openModal('tech'));
    await page.locator('#b4-codex .b5-node').first().waitFor({state:'attached'});
    await page.keyboard.press('Escape');
    await page.locator('#b4-codex').waitFor({state:'hidden'});
    const stable=await page.evaluate(async()=>{
      const ids=['play','phase-players','phase-title','menu-turn'],refs=ids.map(id=>document.getElementById(id).firstChild);
      window.bodyScans=0;
      for(let i=0;i<10;i++)await window.__civ.refresh();
      return {scans:window.bodyScans,intact:ids.every((id,i)=>document.getElementById(id).firstChild===refs[i])};
    });
    assert.deepEqual(stable,{scans:0,intact:true});
    console.log('PASS real help, custom save/seed, unchanged polls and retained research tree');

    // Real observer, synthetic timer and mode changes. No simulated command enters the game.
    const checks=await page.evaluate(async()=>{
      const el=document.createElement('span'),literal=document.querySelector('#map-tacks-panel');
      el.innerHTML='<b>每周期</b>';el.title='21 秒';el.setAttribute('aria-label','40 游戏秒');
      const read=()=>[el.textContent,el.title,el.getAttribute('aria-label')];
      const mode=value=>{
        window.__civ.session.mode=value;
        window.dispatchEvent(new CustomEvent('hex:rendered',{detail:window.__hexUiState}));
      };
      document.body.append(el);await Promise.resolve();
      const results=[read()];
      literal.append(el);await Promise.resolve();results.push(read());
      document.body.append(el);await Promise.resolve();results.push(read());
      el.firstChild.firstChild.data='40 秒';el.firstChild.firstChild.data='41 秒';
      el.title='21 秒';el.title='63 秒';el.setAttribute('aria-label','100 模拟秒');
      await Promise.resolve();results.push(read());
      el.dataset.gameTime='off';await Promise.resolve();results.push(read());
      delete el.dataset.gameTime;await Promise.resolve();results.push(read());
      el.remove();mode('realtime');document.body.append(el);await Promise.resolve();results.push(read());
      mode('turns');await Promise.resolve();results.push(read());
      // A new authored label equal to the old translated string must not revive an obsolete timer.
      el.title='4 回合';el.setAttribute('aria-label','88 秒');mode('realtime');
      await Promise.resolve();results.push(read());
      el.remove();mode('turns');
      return results;
    });
    const projected=['每回合','2 回合','2 回合'],raw=['每周期','21 秒','40 游戏秒'];
    const next=['3 回合','4 回合','5 回合'],nextRaw=['41 秒','63 秒','100 模拟秒'];
    assert.deepEqual(checks,[projected,raw,projected,next,nextRaw,next,nextRaw,next,['41 秒','4 回合','88 秒']]);
    assert.deepEqual(errors,[]);
    console.log('PASS text, title and aria-label restoration across reuse, moves, literal overrides and mode switches');
  }finally{
    await browser?.close();
    if(server&&server.exitCode===null){server.kill();await new Promise(r=>server.once('exit',r));}
    fs.rmSync(temp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
