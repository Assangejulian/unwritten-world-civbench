'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const net=require('node:net');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {load,chromiumExecutable,mountFixturePath}=require('./browser-runtime.cjs');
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
  saved.push(E.serialize(g),E.serialize({...g,history:[],reviewMetrics:undefined}));
  return saved;
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-review-ui-'));
  const serverOutput=[],errors=[];
  let server,browser;
  try {
    const [live,finished,legacy]=await generateFixture();
    const {compiler,driverInfo}=await import('../src/drivers.mjs');
    const tool=await compiler();
    if(!process.env.CIV_CPP_COMPILER){
      fs.mkdirSync(path.join(temp,'tools'));
      mountFixturePath(path.dirname(tool.executable),path.join(temp,'tools',tool.name));
    }
    const driver=await driverInfo(JSON.parse(live).players[0].driver.file);
    if(driver.status==='ready'){
      const bin=path.join(temp,'bin'),binary=path.join(bin,driver.file.replace(/\.cpp$/,process.platform==='win32'?'.exe':''));
      fs.mkdirSync(bin);
      fs.copyFileSync(driver.binary,binary);
      fs.writeFileSync(binary+'.json',JSON.stringify({hash:driver.hash,compiler:tool.name}));
    }
    for(const file of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,file),path.join(temp,file));
    for(const dir of ['src','players','sdk','scripts','environment'])fs.symlinkSync(path.join(root,dir),path.join(temp,dir),'junction');
    if(assetDir){
      fs.mkdirSync(path.join(temp,'web'));
      for(const file of fs.readdirSync(path.join(root,'web')))if(file!=='assets'){
        const src=path.join(root,'web',file);
        mountFixturePath(src,path.join(temp,'web',file));
      }
      fs.symlinkSync(assetDir,path.join(temp,'web','assets'),'junction');
    }else fs.symlinkSync(path.join(root,'web'),path.join(temp,'web'),'junction');
    fs.mkdirSync(path.join(temp,'saves'));
    fs.writeFileSync(path.join(temp,'saves','autosave.json'),finished);
    fs.writeFileSync(path.join(temp,'saves','finished.json'),finished);
    fs.writeFileSync(path.join(temp,'saves','legacy.json'),legacy);
    fs.writeFileSync(path.join(temp,'saves','live.json'),live);
    const n=await port(),url='http://127.0.0.1:'+n;
    server=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:temp,env:{...process.env,PORT:String(n)},stdio:['ignore','pipe','pipe']});
    server.stdout.on('data',x=>serverOutput.push(String(x)));server.stderr.on('data',x=>serverOutput.push(String(x)));
    let ready=false;for(let i=0;i<200;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await pause(50);}
    assert(ready,'real local game server starts with terminal save');
    async function openPage(viewport){
      browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
      const next=await browser.newPage({reducedMotion:'reduce',viewport});
      next.setDefaultTimeout(25000);next.on('pageerror',err=>errors.push(err.message));
      await next.addInitScript(()=>localStorage.setItem('hex.audio.music','0'));
      await next.goto(url,{waitUntil:'domcontentloaded'});
      return next;
    }
    let page=await openPage({width:1280,height:820});
    await page.locator('#menu-continue').click({timeout:60000});
    await page.waitForFunction(()=>!window.__civ?.menuShown&&window.__civ?.game?.winner?.turn===40);
    // The chart is independent of GPU and continues polling real local game data.
    await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
    let result=page.locator('#victory-replay');
    const openResult=async()=>{
      // A Continue may auto-open the result concurrently with this shortcut.
      if(!await result.waitFor({state:'visible',timeout:6500}).then(()=>true,()=>false)&&!await page.locator('#modal').evaluate(d=>d.open)){
        try{await (await spot(page,'#review-results-opener',/查看结算/)).click({timeout:2500});}
        catch(error){if(!await page.locator('#modal').evaluate(d=>d.open))throw error;}
      }
      await result.waitFor({state:'visible'});
    };
    await openResult();
    const plate=await page.locator('.victory-folio').evaluate(e=>getComputedStyle(e).getPropertyValue('--v-plate'));
    assert.match(plate,/victory\/score\.webp/);
    await spot(page,'.victory-epigraph',/^The Measure of an Age$/);
    assert.equal(await page.locator('.victory-epigraph').getAttribute('aria-hidden'),'true');
    await result.click();
    await spot(page,'#modal-title',/赛后复盘/);
    const reviewPlate=()=>page.locator('.match-review').evaluate(e=>{
      const illustration=getComputedStyle(e,'::before');
      return {key:e.dataset.victoryKey,art:illustration.getPropertyValue('--v-plate'),
        blurred:illustration.filter.includes('blur('),graph:getComputedStyle(e.querySelector('.match-review-stage')).filter};
    });
    assert.deepEqual(await reviewPlate(),{key:'score',art:plate,blurred:true,graph:'none'});
    // A heavy legacy paper underlay must not hide the winning illustration.
    assert(await page.locator('.match-review-main').evaluate(main=>{
      const layers=[getComputedStyle(main),getComputedStyle(main,'::before'),getComputedStyle(main.querySelector('.match-review-stage'))];
      return layers.every(layer=>layer.backgroundColor==='rgba(0, 0, 0, 0)'&&layer.backgroundImage==='none'&&layer.filter==='none');
    }),'review graph is clear; only the illustration is frosted');
    if(!assetDir||fs.existsSync(path.join(assetDir,'fonts/CivBench-Recap-Kai.woff2'))){
      assert(await page.locator('#modal-title').evaluate(async title=>{
        await document.fonts.ready;
        return getComputedStyle(title).fontFamily.includes('CivBench Recap Kai')&&
          [...document.fonts].some(face=>face.family.includes('CivBench Recap Kai')&&face.status==='loaded');
      }),'local review display face is active');
    }
    const graph=page.locator('.match-review-plot');
    const english=await spot(page,'.match-review-english',/^The Chronicle$/);
    assert.equal(await english.getAttribute('aria-hidden'),'true');
    const captionClearsSeal=()=>english.evaluate(e=>{
      const caption=e.parentElement.getBoundingClientRect();
      const seal=e.closest('.match-review-heading').querySelector('.match-review-sigil').getBoundingClientRect();
      return caption.top>=seal.bottom||caption.left>=seal.right;
    });
    assert(await captionClearsSeal(),'desktop subtitle clears the decorative seal');
    assert.equal(await graph.locator('.review-y').first().evaluate(e=>getComputedStyle(e).fontStyle),'normal');
    if(!assetDir||fs.existsSync(path.join(assetDir,'fonts/CormorantGaramond-SemiBoldItalic-Latin.woff2'))){
      assert(await english.evaluate(async e=>{
        await document.fonts.ready;
        const css=getComputedStyle(e);
        return css.fontStyle==='italic'&&css.fontFamily.includes('CivBench Folio Italic')&&
          [...document.fonts].some(face=>face.family.includes('CivBench Folio Italic')&&face.status==='loaded');
      }),'local folio italic is active only on the English decoration');
    }
    assert.equal(await graph.locator('[data-review-line]').count(),3);
    assert.equal(await page.locator('[data-review-metric]').count(),28);
    assert.equal(await page.locator('[data-review-group]').count(),4);
    assert((await graph.textContent()).includes('开局'));
    assert((await graph.textContent()).includes('40'));
    await page.locator('[data-review-group="economy"]').click();
    await page.locator('[data-review-metric="gold"]').click();
    await spot(page,'.match-review-chart-head',/国库金币/);
    assert.equal((await reviewPlate()).art,plate,'changing a metric keeps the winning route, not a chapter-specific background');
    if(output){fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,'history-desktop.png'),animations:'disabled'});}
    const zone=page.locator('.match-review-stage');
    await zone.focus();await zone.press('End');
    assert.match(await page.locator('.match-review-hover').innerText(),/第 40 回合/);
    const marker=page.locator('[data-review-civ]').first();
    assert.equal(await marker.locator('circle').count(),1);
    const target=graph.locator('[data-review-line]').last();
    const point=await target.evaluate(p=>{
      const xy=p.getPointAtLength(p.getTotalLength());
      return new DOMPoint(xy.x-1,xy.y).matrixTransform(p.getScreenCTM()).toJSON();
    });
    await page.evaluate(()=>{window.__chartProof={plot:document.querySelector('.match-review-plot'),start:performance.timeOrigin};});
    await page.mouse.move(point.x,point.y);
    const hover=page.locator('.match-review-hover');
    await hover.waitFor({state:'visible'});
    assert.match(await hover.innerText(),/第 40 回合/);
    assert.equal(await hover.locator('b').count(),1,'only the targeted civilization is in the hover readout');
    const civ=await target.getAttribute('data-review-line');
    assert((await hover.innerText()).includes(await page.locator(`[data-review-civ="${civ}"]`).innerText()));
    if(output)await page.screenshot({path:path.join(output,'history-line-hover.png'),animations:'disabled'});
    assert(await page.evaluate(()=>window.__chartProof.plot===document.querySelector('.match-review-plot')),'hover does not remount SVG');
    await marker.click();
    assert.equal(await marker.getAttribute('aria-pressed'),'false');
    assert.equal(await graph.locator('[data-review-line]').count(),2);
    await page.locator('[data-review-group="overview"]').click();
    await page.locator('[data-review-metric="score"]').click();
    assert.equal(await graph.locator('[data-review-line]').count(),3,'filters are specific to a metric');
    await page.locator('[data-review-group="economy"]').click();
    await page.locator('[data-review-metric="gold"]').click();
    assert.equal(await marker.getAttribute('aria-pressed'),'false','metric remembers its line selection');
    await marker.click();
    assert.equal(await graph.locator('[data-review-line]').count(),3);
    assert(await page.evaluate(()=>window.__chartProof.start===performance.timeOrigin),'filters and hover never reload the page');
    await page.setViewportSize({width:390,height:780});
    await page.waitForFunction(()=>{const chart=document.querySelector('.match-review-stage');return chart.clientWidth<400&&Number(chart.querySelector('.match-review-plot').getAttribute('viewBox').split(' ')[2])<400});
    const body=page.locator('#modal-body');
    assert(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'mobile chart is not horizontally clipped');
    assert(await captionClearsSeal(),'mobile subtitle clears the decorative seal');
    if(output)await page.screenshot({path:path.join(output,'history-mobile.png'),animations:'disabled'});
    await page.locator('#review-back').click();
    assert(await result.isVisible());
    assert(await result.evaluate(e=>document.activeElement===e),'returns focus to original result action');
    assert(await page.locator('.match-review').count()===0);
    await page.locator('#victory-inspect').click();
    await (await spot(page,'#review-results-opener',/查看结算/)).click();
    await result.waitFor({state:'visible'});
    console.log('PASS real desktop and mobile chart, 28 grouped metrics, keyboard values, toggled civilization lines, and back focus');

    await result.click();
    await graph.waitFor({state:'visible'});
    await page.evaluate(()=>{window.reviewBeforePoll=document.querySelector('.match-review-plot');});
    await page.evaluate(()=>window.__civ.refresh(true));
    assert(await page.evaluate(()=>window.reviewBeforePoll===document.querySelector('.match-review-plot')),'unchanged terminal poll preserves the chart');
    await page.locator('#review-back').press('Escape');
    assert.equal(await graph.count(),0,'Escape removes rather than hides stale chart DOM');
    assert.equal(await page.locator('#modal').evaluate(d=>d.open),false);
    await page.locator('#review-results-opener').click();
    await result.click();
    await graph.waitFor({state:'visible'});

    // Real in-place replacement, not a page reload. The saves retain the same
    // game ID; the HTTP state's world epoch is what distinguishes generations.
    const prior=await page.evaluate(()=>({game:window.__civ.game.id,origin:performance.timeOrigin}));
    const replacement=await fetch(url+'/api/load',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file:'live.json'}),signal:AbortSignal.timeout(180000)});
    assert(replacement.ok,await replacement.text());
    await page.waitForFunction(()=>!!window.__civ?.game&&!window.__civ.game.winner);
    assert.deepEqual(await page.evaluate(()=>({game:window.__civ.game.id,origin:performance.timeOrigin})),prior);
    assert.equal(await graph.count(),0);
    assert.equal(await page.locator('#review-results-opener').count(),0);
    assert.equal(await page.locator('#modal').evaluate(d=>d.open),false);
    await page.evaluate(()=>window.__civ.openModal('matchHistory'));
    assert.equal(await page.locator('#modal').evaluate(d=>d.open),false,'live world cannot open stale results');
    console.log('PASS terminal refresh preserves the active graph; Escape and in-place same-ID rollback dispose it');
    // Loading via the save list must announce the result once, even when
    // both states have the same game ID and a panel vetoes the first open.
    await page.evaluate(async()=>{
      await window.__civ.openModal('saves');
      document.addEventListener('hex:open-panel',function veto(e){
        if(e.detail.name!=='victory')return;
        e.preventDefault();document.removeEventListener('hex:open-panel',veto);
        window.__vetoedVictory=true;
      });
    });
    await page.locator('[data-load="finished.json"]').click();
    await page.waitForFunction(()=>window.__vetoedVictory);
    await result.waitFor({state:'visible'});
    await page.locator('#victory-inspect').click();
    await page.evaluate(async()=>{await __civ.refresh(true);await __civ.refresh(true);});
    assert.equal(await page.locator('#modal[open]').count(),0);
    console.log('PASS same-ID terminal save opens once after a deferred result');
    for(const [file,expectWinner] of [['legacy.json',true],['live.json',false]]) {
      // Start a fresh renderer for each load; software WebGL contexts from the
      // previous full chart run can otherwise survive through page.reload().
      await browser.close();browser=null;
      const reply=await fetch(url+'/api/load',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({file}),signal:AbortSignal.timeout(180000)});
      assert(reply.ok,await reply.text());
      page=await openPage({width:390,height:780});
      result=page.locator('#victory-replay');
      await page.locator('#menu-continue').click({timeout:60000});
      await page.waitForFunction(win=>!!window.__civ?.game&&!window.__civ.menuShown&&!!window.__civ.game.winner===win,expectWinner);
      await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
      if(expectWinner){
        await openResult();
        await result.click();
        await spot(page,'.match-review-empty',/没有足够的回合记录/);
        assert.equal(await page.locator('.match-review-plot').count(),0);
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
