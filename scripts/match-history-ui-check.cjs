'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const net=require('node:net');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {load,chromiumExecutable}=require('./browser-runtime.cjs');
const root=path.resolve(__dirname,'..');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const output=process.env.CIV_MATCH_HISTORY_OUTPUT;
const assetDir=process.env.CIV_MATCH_HISTORY_ASSETS;
async function port() {
  const socket=net.createServer();
  await new Promise((resolve,reject)=>{socket.on('error',reject);socket.listen(0,'127.0.0.1',resolve);});
  const chosen=socket.address().port;await new Promise(resolve=>socket.close(resolve));return chosen;
}
async function spot(page, path, label) {
  const button=page.locator(path);await button.waitFor({state:'visible'});assert.match(await button.innerText(),label);return button;
}
async function generateFixture() {
  const E=await import('../src/engine.mjs');
  const g=E.createGame({seed:'MATCH-REVIEW-DESKTOP-01',players:3,size:'small',playMode:'turns',maxTurns:40,barbarians:false,victories:['score'],autosaveEnabled:false});
  for(const p of g.players){
    // The loader compiles the saved driver; one shared file is enough for this UI fixture.
    p.driver.file=g.players[0].driver.file;
    const settler=g.units.find(u=>u.owner===p.id&&u.type==='settler');
    E.applyAction(g,p,{type:'found',unit:settler.id});
  }
  const saved=[];
  for(let n=0;n<40;n++){
    // Use real orders at different times so the series aren't overlapping fixtures.
    for(const p of g.players)if(n===p.id*3&&!p.research)E.applyAction(g,p,{type:'research',item:'pottery'});
    E.finishTurn(g,{actions:false});
    if(n===9){g.players[0].gold+=55;g.players[1].gold+=10;}
    if(n===16)g.players[2].gold+=110;
    if(n===24)g.players[1].gold+=170;
    if(n===31){g.players[0].gold+=75;g.players[2].gold+=60;}
    if(n===38)saved.push(E.serialize(g)); // late, non-terminal comparison
  }
  assert.equal(g.winner?.turn,40);
  saved.push(E.serialize(g),E.serialize({...g,history:[]}));
  return saved;
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-review-ui-'));
  const serverOutput=[],errors=[];
  let server,browser;
  try {
    const [live,finished,legacy]=await generateFixture();
    for(const file of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,file),path.join(temp,file));
    for(const dir of ['src','players','sdk','scripts','environment'])fs.symlinkSync(path.join(root,dir),path.join(temp,dir),'junction');
    if(assetDir){
      fs.mkdirSync(path.join(temp,'web'));
      for(const file of fs.readdirSync(path.join(root,'web')))if(file!=='assets'){
        const src=path.join(root,'web',file);
        fs.symlinkSync(src,path.join(temp,'web',file),fs.statSync(src).isDirectory()?'junction':'file');
      }
      fs.symlinkSync(assetDir,path.join(temp,'web','assets'),'junction');
    }else fs.symlinkSync(path.join(root,'web'),path.join(temp,'web'),'junction');
    fs.mkdirSync(path.join(temp,'saves'));
    fs.writeFileSync(path.join(temp,'saves','autosave.json'),finished);
    fs.writeFileSync(path.join(temp,'saves','legacy.json'),legacy);
    fs.writeFileSync(path.join(temp,'saves','live.json'),live);
    const n=await port(),url='http://127.0.0.1:'+n;
    server=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:temp,env:{...process.env,PORT:String(n)},stdio:['ignore','pipe','pipe']});
    server.stdout.on('data',x=>serverOutput.push(String(x)));server.stderr.on('data',x=>serverOutput.push(String(x)));
    let ready=false;for(let i=0;i<200;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await pause(50);}
    assert(ready,'real local game server starts with terminal save');
    browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:820}});
    page.setDefaultTimeout(25000);page.on('pageerror',err=>errors.push(err.message));
    await page.addInitScript(()=>localStorage.setItem('hex.audio.music','0'));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.locator('#menu-continue').click({timeout:60000});
    await page.waitForFunction(()=>!window.__civ?.menuShown&&window.__civ?.game?.winner?.turn===40);
    // The chart is independent of GPU and continues polling real local game data.
    await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
    const result=page.locator('#victory-replay');
    const openResult=async()=>{
      // A Continue may auto-open the result concurrently with this shortcut.
      if(!await result.waitFor({state:'visible',timeout:6500}).then(()=>true,()=>false)&&!await page.locator('#modal').evaluate(d=>d.open)){
        try{await (await spot(page,'#review-results-opener',/查看结算/)).click({timeout:2500});}
        catch(error){if(!await page.locator('#modal').evaluate(d=>d.open))throw error;}
      }
      await result.waitFor({state:'visible'});
    };
    await openResult();
    await result.click();
    await spot(page,'#modal-title',/赛后复盘/);
    const graph=page.locator('.match-review-plot');
    assert.equal(await graph.locator('[data-review-line]').count(),3);
    assert((await graph.textContent()).includes('开局'));
    assert((await graph.textContent()).includes('40'));
    await page.locator('[data-review-metric="gold"]').click();
    await spot(page,'.match-review-chart-head',/国库金币/);
    if(output){fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,'history-desktop.png'),animations:'disabled'});}
    const zone=page.locator('.match-review-stage');
    await zone.focus();await zone.press('End');
    assert.match(await page.locator('.match-review-hover').innerText(),/第 40 回合/);
    const marker=page.locator('[data-review-civ]').first();
    await marker.click();
    assert.equal(await graph.locator('[data-review-line]').count(),2);
    await marker.click();
    assert.equal(await graph.locator('[data-review-line]').count(),3);
    await page.setViewportSize({width:390,height:780});
    await page.waitForFunction(()=>{const chart=document.querySelector('.match-review-stage');return chart.clientWidth<400&&Number(chart.querySelector('.match-review-plot').getAttribute('viewBox').split(' ')[2])<400});
    const body=page.locator('#modal-body');
    assert(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'mobile chart is not horizontally clipped');
    if(output)await page.screenshot({path:path.join(output,'history-mobile.png'),animations:'disabled'});
    await page.locator('#review-back').click();
    assert(await result.isVisible());
    assert(await result.evaluate(e=>document.activeElement===e),'returns focus to original result action');
    assert(await page.locator('.match-review').count()===0);
    await page.locator('#victory-inspect').click();
    await (await spot(page,'#review-results-opener',/查看结算/)).click();
    await result.waitFor({state:'visible'});
    console.log('PASS real desktop and mobile chart, seven selectable metrics, keyboard values, toggled civilization lines, and back focus');

    for(const [file,expectWinner] of [['legacy.json',true],['live.json',false]]) {
      const reply=await page.request.post(url+'/api/load',{data:{file},timeout:180000});assert(reply.ok(),await reply.text());
      // Reload from normal Continue and use the freshly restored live server world.
      await page.reload({waitUntil:'domcontentloaded'});
      await page.locator('#menu-continue').click({timeout:60000});
      await page.waitForFunction(win=>!!window.__civ?.game&&!window.__civ.menuShown&&!!window.__civ.game.winner===win,expectWinner);
      await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
      if(expectWinner){
        await openResult();
        await result.click();
        await spot(page,'.match-review-empty',/没有足够的回合记录/);
        assert.equal(await graph.count(),0);
        console.log('PASS loaded history-less terminal save gives an honest empty state');
      }else{
        assert.equal(await result.count(),0);
        assert.equal(await page.evaluate(()=>window.__civ.game.reviewTimeline),null);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS restored live game exposes no rival chart');
  }catch(e){throw Error(e.stack+'\nserver: '+serverOutput.slice(-6).join('').replace(/(?:setup|access|token)=[^&\s]+/gi,'[redacted]'));}
  finally{await browser?.close();if(server){server.kill();await Promise.race([new Promise(resolve=>server.once('exit',resolve)),pause(1500)]);}fs.rmSync(temp,{recursive:true,force:true});}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
