'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn}=require('node:child_process'),{load,chromiumExecutable}=require('./browser-runtime.cjs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const out=path.resolve(process.env.CIV_SPACE_RACE_UI_OUTPUT||path.join(root,'output/space-race-ui'));
async function port(){
  const server=net.createServer();
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-space-race-')),log=[],errors=[],requests=[];
  fs.mkdirSync(out,{recursive:true});
  let server,browser;
  try{
    for(const item of ['src','web','players','sdk'])fs.symlinkSync(path.join(root,item),path.join(temp,item),'junction');
    for(const item of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,item),path.join(temp,item));
    const E=await import(pathToFileURL(path.join(root,'src/engine.mjs')));
    const {field}=await import(pathToFileURL(path.join(root,'scripts/imperial-fixture.mjs')));
    const {g,p,q,z,home,other,third,tile}=field();g.settings.playMode='turns';g.settings.autosaveEnabled=false;
    g.settings.victories=['science','score'];g.turn=200;
    for(const [actor,city,site] of [[p,home,tile(4,3)],[q,other,tile(27,3)],[z,third,tile(19,18)]]){
      actor.techs=['nanotech'];actor.spaceStage=3;actor.spaceLaunchDone=true;
      Object.assign(site,{owner:actor.id,territoryCity:city.id,district:{item:'spaceport',kind:'district',city:city.id}});
      city.buildings.push('spaceport');city.districts.push({item:'spaceport',tile:site.id});
      E.applyAction(g,actor,{type:'produce',city:city.id,item:'exoplanet'});city.production.progress=E.orderCost(g,city);
    }
    E.addUnit(g,p.id,'scout',tile(27,4).id);p.met=p.met.filter(id=>id!==z.id);E.refreshVisibility(g);
    E.applyAction(g,p,{type:'recruitSpy'});const spy=g.espionage.agents.find(s=>s.owner===p.id);
    p.techs.push('lasers');home.buildings.push('windplant');
    for(let i=0;i<35;i++){
      if(i===34){E.applyAction(g,p,{type:'produce',city:home.id,item:'ground_laser'});home.production.progress=E.orderCost(g,home);}
      E.finishTurn(g,{actions:false});
    }
    assert.equal(g.winner,null);
    p.techs.push('fusion');p.strategicStock.aluminum=30;home.buildings.push('factory');
    fs.mkdirSync(path.join(temp,'saves'));fs.writeFileSync(path.join(temp,'saves','autosave.json'),E.serialize(g));

    const n=await port(),url='http://127.0.0.1:'+n;
    server=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:temp,env:{...process.env,PORT:String(n)},stdio:['ignore','pipe','pipe']});
    server.stdout.on('data',chunk=>log.push(String(chunk)));server.stderr.on('data',chunk=>log.push(String(chunk)));
    let ready=false;for(let i=0;i<250;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await pause(100);}
    assert(ready,'The local authority must load this save');
    browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1040,height:640}});
    page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/action')requests.push(r.postDataJSON().action);});
    await page.addInitScript(()=>{
      localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex.audio.music','0');
      window.__capturedRaceWarnings=[];
      const remember=()=>{const n=document.querySelector('#toast');if(n&&!n.hidden&&n.textContent.includes('科技胜利预警')&&!window.__capturedRaceWarnings.includes(n.textContent))window.__capturedRaceWarnings.push(n.textContent);};
      new MutationObserver(remember).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('#menu-continue').click({timeout:70000});
    await page.waitForFunction(()=>window.__civ?.game&&!window.__civ.menuShown&&window.__hexUiState?.view===0);
    // Pause only the background renderer after its normal initialization; the tested HUD is live server data.
    await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
    await page.locator('#victory-threat button').waitFor();
    await page.locator('#victory-threat button').hover();
    assert.match(await page.locator('#victory-threat-detail').innerText(),/预计 6 回合抵达/);
    assert.equal(await page.evaluate(()=>window.__capturedRaceWarnings.length),0,'The new HUD must not duplicate the old urgent toast');
    assert.equal(requests.length,0);
    console.log('PASS a normal Continue reaches seat zero and warns, without issuing any game orders');

    await page.locator('#civ-rankings-btn').click();
    assert.match(await page.locator('.cr-race[data-cr-tab="science"]').innerText(),/[36][\s\S]*回合抵达/);
    await page.getByRole('tab',{name:'科技',exact:true}).click();
    const race=page.locator('.cr-space-race');await race.waitFor();
    const text=await race.innerText();
    for(const term of ['星际远征',q.short,'42/50 光年','还需 6 回合','本国航速 ×2'])assert(text.includes(term),text);
    assert(!text.includes(z.short)&&!text.includes('未确认文明'),text);assert.equal(await race.locator('li').count(),2);
    const stages=page.locator('.cr-stage-line[aria-label="已完成 4 / 4 阶段"]').first();
    assert.equal(await stages.locator('i').count(),4);
    assert.equal(await stages.locator('i[title="火星殖民"]').count(),1);
    assert.equal(await stages.locator('i[title="发射系外远征"]').count(),1);
    const help=race.getByRole('button',{name:'远征说明'});
    assert(!text.includes('最多被拖延'));await help.hover();
    const tooltip=page.getByRole('tooltip');await tooltip.waitFor();
    assert.match(await tooltip.innerText(),/最多被拖延两次/);
    await page.screenshot({path:path.join(out,'science-race.jpg'),quality:86,timeout:85000,animations:'disabled'});
    console.log('PASS the normal science ranking identifies only met civilizations and displays actual travel');
    await page.locator('[data-cr-close]').click();
    await page.evaluate(id=>window.__hexUi.openWorkshop(id,'production'),home.id);
    const power=page.locator('[data-cw-power="limited"]');await power.waitFor();
    assert.match(await power.innerText(),/供电 4\/5/);
    await page.locator('.cw-search').fill('轨道激光站');
    await page.locator('.cw-row[data-cw-row="orbital_laser:"]').waitFor();
    await page.getByRole('button',{name:'供电说明'}).hover();
    assert.match(await tooltip.innerText(),/风力发电站 \+4/);
    await page.screenshot({path:path.join(out,'spaceport-power.jpg'),quality:86,timeout:85000,animations:'disabled'});
    await page.locator('.cw-close').click();
    await page.getByRole('button',{name:'城邦 · 密使 · 游观',exact:true}).click();
    await page.locator('[data-world-tab="spies"]').click();
    const city=page.locator('[data-spy-city="'+spy.id+'"]'),mission=page.locator('[data-spy-mission="'+spy.id+'"]');
    assert(!(await mission.locator('[value="rocketry"]').count()));
    await city.selectOption(String(other.id));await mission.locator('[value="rocketry"]').waitFor({state:'attached'});
    await mission.selectOption('rocketry');
    const remountSpies=expire=>page.evaluate(async({seat,expire})=>{
      const {mountWorldSystems}=await import('/world-archive.js');
      const current=window.__civ.game;
      const state=expire?{...current,espionage:{...current.espionage,rocketryTargets:[]}}:current;
      mountWorldSystems(document.querySelector('#modal-body'),state,state.players[seat],{
        control:true,act:(action,player)=>window.__hexUi.act(action,player),redraw:()=>{},
      });
    },{seat:p.id,expire});
    const dispatch=page.locator('[data-spy-send="'+spy.id+'"]');
    await remountSpies(false);
    assert.equal(await city.inputValue(),String(other.id));
    assert.equal(await mission.inputValue(),'rocketry');
    await remountSpies(true);
    assert.equal(await city.inputValue(),String(other.id));
    assert.equal(await mission.inputValue(),'');
    assert(await dispatch.isDisabled());
    assert.equal(requests.length,0);
    await remountSpies(false);
    await mission.selectOption('rocketry');
    await page.screenshot({path:path.join(out,'science-race-counterplay.jpg'),quality:86,timeout:85000,animations:'disabled'});
    const [response]=await Promise.all([
      page.waitForResponse(r=>new URL(r.url()).pathname==='/api/action'&&r.request().method()==='POST'),
      dispatch.click()
    ]);
    assert.deepEqual(requests,[{type:'spyMission',spy:spy.id,city:other.id,mission:'rocketry'}]);
    assert(response.ok(),JSON.stringify(await response.json()));
    await page.waitForFunction(id=>window.__civ.game.espionage.agents.some(a=>a.id===id&&a.status==='mission'&&a.mission==='rocketry'),spy.id);
    await page.locator('.ws-op b').filter({hasText:'干扰航天地面支援'}).waitFor();

    assert.deepEqual(errors,[]);
    console.log('PASS target-specific counterplay submits one real command via the normal espionage UI');
  }catch(error){throw Error(error.stack+'\nServer output: '+log.slice(-8).join('').replace(/(?:setup|access|token)=[^&\s]+/gi,'[redacted]'));}
  finally{await browser?.close();if(server){server.kill();await Promise.race([new Promise(resolve=>server.once('exit',resolve)),pause(2000)]);}fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
