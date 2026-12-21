'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const {spawn}=require('node:child_process'),{pathToFileURL}=require('node:url'),{load,chromiumExecutable}=require('./browser-runtime.cjs');
const root=path.resolve(__dirname,'..'),pause=ms=>new Promise(r=>setTimeout(r,ms));
const out=path.resolve(process.env.CIV_RESEARCH_UI_OUTPUT||path.join(root,'output/research-node-ui'));
const nodeSel=k=>`.b5-node[data-b4-item="${k}"]`;
const tipSel='#b5-node-tip';
async function localPort(){
  const netServer=net.createServer();await new Promise((r,j)=>{netServer.once('error',j);netServer.listen(0,'127.0.0.1',r);});
  const port=netServer.address().port;await new Promise(r=>netServer.close(r));return port;
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-research-node-'));
  let child,browser;
  const messages=[],checks=[],network=[],pageErrors=[];
  const pass=s=>{checks.push(s);console.log('PASS '+s);};
  try{
    // Run the real server with real presentation assets but a fresh, isolated saves directory.
    for(const item of ['src','web','players','sdk'])fs.symlinkSync(path.join(root,item),path.join(dir,item),'junction');
    for(const item of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,item),path.join(dir,item));
    const E=await import(pathToFileURL(path.join(root,'src/engine.mjs')));
    const R=await import(pathToFileURL(path.join(root,'src/rules.mjs')));
    const controls=await import(pathToFileURL(path.join(root,'web/ui-b/research-node.js')));
    assert(controls.researchNodeControls({name:'无鼓舞',action:'开始研究',blocked:false,boostLabel:'灵感'}).includes('无灵感条件'));
    const g=E.createGame({players:3,size:'small',seed:'RESEARCH-NODE-CHECK',gameSpeed:'quick',playMode:'turns',barbarians:false}),p=g.players[0];
    const settler=g.units.find(u=>u.owner===p.id&&u.type==='settler');
    E.applyAction(g,p,{type:'found',unit:settler.id});p.techs=['pottery'];p.civics=['code'];p.research=p.civic=null;p.boosts=['sailing'];
    const rate=E.snapshot(g,p.id).players[0].yields;
    // Legitimate carried bank and reserve: each target needs more than two cycles at current income alone.
    for(const [item,civic,output,bank,reserve,progress] of [
      ['writing',false,'science','scienceBank','heritageScienceReserve','researchProgress'],
      ['trade',true,'culture','cultureBank','heritageCultureReserve','civicProgress']
    ]){
      p[progress][item]=R.researchCost(g,item,civic,false)-rate[output]*2.25;
      p[bank]=rate[output]*.5;p[reserve]=rate[output]*.8;
    }
    g.settings.autosaveEnabled=false;fs.mkdirSync(path.join(dir,'saves'));fs.writeFileSync(path.join(dir,'saves','autosave.json'),E.serialize(g));
    const port=await localPort(),url='http://127.0.0.1:'+port;
    child=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:dir,env:{...process.env,PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','pipe']});
    child.stdout.on('data',b=>messages.push(String(b)));child.stderr.on('data',b=>messages.push(String(b)));
    let ready=false;for(let i=0;i<300;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await pause(100);}assert(ready,'Isolated board did not start');
    browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
    async function open(opts){
      const page=await browser.newPage({reducedMotion:'reduce',...opts});page.setDefaultTimeout(45000);
      page.on('pageerror',e=>pageErrors.push(e.message));page.on('request',r=>{
        if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/action')network.push(r.postDataJSON().action);
      });
      await page.addInitScript(()=>{localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex.audio.music','0');});
      await page.goto(url,{waitUntil:'domcontentloaded'});await page.locator('#menu-continue').click({timeout:75000});
      await page.waitForFunction(()=>window.__civ?.game&&!window.__civ.menuShown&&window.__hexUiState?.view===0);
      // The suspended map is behind the real tree overlay, so software WebGL does not stall screenshots.
      await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
      await page.locator('.b-nav [data-b4-codex="tech"]').waitFor({timeout:50000});return page;
    }
    async function panel(page,tab){await page.locator('.b-nav [data-b4-codex="'+tab+'"]').click();await page.locator('#b4-codex[data-tab="'+tab+'"]').waitFor();assert.equal(await page.locator('.b4-cx-detail').count(),0);}
    async function state(page,field,value){await page.waitForFunction(([f,v])=>window.__hexUiState?.game.players[0]?.[f]===v,[field,value]);}
    async function shot(page,name){await page.screenshot({path:path.join(out,name+'.jpg'),quality:86,timeout:130000,animations:'disabled'});}
    async function untilHidden(page){await page.locator(tipSel).waitFor({state:'hidden'});}
    async function show(page,key){const el=page.locator(nodeSel(key)+' .b5-node-pick');await el.hover();await page.locator(tipSel).waitFor();return page.locator(tipSel);}
    async function checkArtwork(page,catalog){
      const nodes=await page.locator('.b5-node').evaluateAll(cards=>cards.map(card=>{
        const icon=card.querySelector('.b5-ic .r-art'),tile=icon&&getComputedStyle(icon,'::after');
        const name=card.querySelector('.b5-name'),edge=card.querySelector('.b5-node-info').getBoundingClientRect().left;
        const chips=Array.from(card.querySelectorAll('.b5-unl .b4-u'),e=>e.getBoundingClientRect()).filter(r=>r.width);
        return {key:card.dataset.b4Item,art:tile?.backgroundImage,position:tile?.backgroundPosition,
          clipped:name.scrollWidth>name.clientWidth+1,
          crowded:chips.some((r,i)=>r.right>edge||(i>0&&r.x-chips[i-1].right<3))};
      }));
      assert.deepEqual(nodes.map(n=>n.key).sort(),Object.keys(catalog).sort());
      assert.deepEqual(nodes.filter(n=>!n.art?.includes('medals.webp')||n.clipped||n.crowded),[]);
      assert.equal(new Set(nodes.map(n=>n.position)).size,nodes.length);
    }
    async function checkTracker(page,tab,key){
      const tile=selector=>page.locator(selector+' .r-art').first().evaluate(el=>el.style.getPropertyValue('--r-tile'));
      assert.equal(await tile('.b4-tr.'+tab),await tile(nodeSel(key)+' .b5-ic'));
    }
    const page=await open({viewport:{width:1460,height:900}});
    await page.evaluate(()=>Promise.all(['medals','unlocks'].map(file=>{
      const img=new Image();img.src='/assets/ui/research/'+file+'.webp';return img.decode();
    })));
    assert.equal(await page.locator('.b4-tr.idle .r-art').count(),2);
    if(process.env.CIV_RESEARCH_SKIP_SCREENSHOTS!=='1')await page.locator('#b4-tracker').screenshot({path:path.join(out,'idle.jpg'),quality:92});
    await panel(page,'tech');assert.equal(await page.locator('.b5-node-info').count(),Object.keys(R.TECHS).length);
    await checkArtwork(page,R.TECHS);
    const gathers=page.locator(nodeSel('irrigation')+' .b5-unl .effect.stacked');
    assert.equal(await gathers.count(),1);
    assert.match(await gathers.getAttribute('aria-label'),/沿河农场.*种植园.*沼泽/);
    let before=network.length,tip=await show(page,'sailing');
    assert.match(await tip.innerText(),/航海术[\s\S]*尤里卡[\s\S]*在沿海建立城市[\s\S]*已触发[\s\S]*花费[\s\S]*前置[\s\S]*解锁/);
    assert.equal(await page.locator(nodeSel('sailing')+' .b5-node-info').getAttribute('data-boost'),'earned');
    await page.locator(nodeSel('sailing')+' .b5-node-info').hover();await page.waitForFunction(()=>document.querySelector('#b5-node-tip')?.dataset.source==='boost');
    if(process.env.CIV_RESEARCH_SKIP_SCREENSHOTS!=='1')await shot(page,'tech-hover');
    await page.mouse.move(20,70);await untilHidden(page);assert.equal(network.length,before);
    pass('Every tech has a seal; hover shows an earned Eureka, cost, prerequisite and unlocks without submitting anything');
    const writing=page.locator(nodeSel('writing')+' .b5-node-pick');await writing.click();await state(page,'research','writing');await checkTracker(page,'tech','writing');
    assert.deepEqual(network.slice(before),[{type:'research',item:'writing'}]);await untilHidden(page);
    assert.match(await page.locator('.b4-tr.tech small').textContent(),/^1 (?:回合|周期)/);
    assert.match(await page.locator('#research-status [data-research-modal="tech"]').textContent(),/约 1 (?:回合|周期)/);
    assert.equal(await page.locator('.b5-detail, [data-b4-research]').count(),0);pass('One ordinary click starts ready research, with the tree unobstructed');
    const target=page.locator(nodeSel('cartography')+' .b5-node-pick');before=network.length;
    await target.dblclick();await page.waitForFunction(()=>window.__hexUiState?.game.players[0]?.researchQueue?.at(-1)==='cartography');
    assert.deepEqual(network.slice(before),[{type:'research',item:'cartography'}]);
    assert.equal(await page.locator(nodeSel('cartography')+' .b5-node-pick').getAttribute('aria-disabled'),'true');
    await target.evaluate(el=>el.click());await pause(220);assert.equal(network.length,before+1);
    assert.equal(await page.evaluate(()=>window.__hexUiState.game.players[0].techs.includes('cartography')),false);
    pass('Double-click and repeat on a locked target create only one authoritative prerequisite route, not a free technology');
    before=network.length;await page.locator(nodeSel('mining')+' .b5-node-pick').click();await state(page,'research','mining');
    assert.deepEqual(network.slice(before),[{type:'research',item:'mining'}]);
    assert.equal(await page.evaluate(()=>window.__hexUiState.game.players[0].researchQueue?.length||0),0);
    await page.locator(nodeSel('pottery')+' .b5-node-pick').evaluate(el=>el.click());
    await pause(220);assert.equal(network.length,before+1);pass('Choosing a new goal explicitly replaces the route; already finished nodes do not send commands');
    await page.locator('[data-b4-close]').click();await panel(page,'civic');assert.equal(await page.locator('.b5-node-info').count(),Object.keys(R.CIVICS).length);
    await checkArtwork(page,R.CIVICS);
    before=network.length;tip=await show(page,'mysticism');const civicText=await tip.innerText();
    for(const term of ['神秘主义','灵感','创立万神殿','对外贸易','保护区','全路线'])assert(civicText.includes(term),civicText);
    if(process.env.CIV_RESEARCH_SKIP_SCREENSHOTS!=='1')await shot(page,'civic-hover');
    const trade=page.locator(nodeSel('trade')+' .b5-node-pick'),seal=page.locator(nodeSel('trade')+' .b5-node-info');
    await trade.focus();await page.keyboard.press('Tab');assert.equal(await seal.evaluate(el=>document.activeElement===el),true);await tip.waitFor();assert.match(await tip.innerText(),/对外贸易/);
    await page.keyboard.press('Enter');assert.equal(await seal.getAttribute('aria-expanded'),'true');assert.equal(network.length,before);
    await page.keyboard.press('Escape');await untilHidden(page);assert.equal(await page.locator('#b4-codex').isVisible(),true);
    await trade.press('Enter');await state(page,'civic','trade');await checkTracker(page,'civic','trade');
    pass('All research paintings decode, fit their nodes, and match the active tracker on both trees');
    assert.deepEqual(network.slice(before),[{type:'civic',item:'trade'}]);
    assert.match(await page.locator('.b4-tr.civic small').textContent(),/^1 (?:回合|周期)/);
    assert.match(await page.locator('#research-status [data-research-modal="civic"]').textContent(),/约 1 (?:回合|周期)/);
    pass('Both visible research trackers show the one-cycle backed quote after ordinary choices');
    await page.locator('[data-b4-close]').click();await page.setViewportSize({width:844,height:390});
    await panel(page,'civic');
    await page.waitForFunction(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const body=rect('#b4-codex .b4-cx-body'),node=rect('.b5-node.s-cur');
      return node.top>=body.top+52&&node.bottom<=body.bottom&&node.left>=body.left&&node.right<=body.right;
    },null,{timeout:5000});
    pass('Short landscape view opens on the entire active card, clear of both strips');
    await page.setViewportSize({width:1460,height:900});
    await page.locator(nodeSel('mysticism')+' .b5-node-pick').click();await page.waitForFunction(()=>window.__hexUiState?.game.players[0]?.civicQueue?.at(-1)==='mysticism');
    assert.deepEqual(network.slice(before),[{type:'civic',item:'trade'},{type:'civic',item:'mysticism'}]);
    pass('Civic hover and keyboard seal expose the real Inspiration; Enter on the main button starts research and a locked civic queues as expected');
    await page.locator('[data-b4-close]').click();await page.locator('.b-nav [data-b4-roster]').click();await page.locator('#perspective').selectOption('-1');
    await page.waitForFunction(()=>window.__hexUiState.view===-1);await page.locator('[data-close-nations]').click();await panel(page,'tech');before=network.length;
    assert.equal(await page.locator(nodeSel('animal')+' .b5-node-pick').getAttribute('aria-disabled'),'true');
    await page.locator(nodeSel('animal')+' .b5-node-pick').evaluate(el=>el.click());await pause(220);assert.equal(network.length,before);
    await show(page,'animal');pass('Observer may review a node but cannot send a technology order');
    await page.close();

    const mobile=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
    await panel(mobile,'tech');
    const badge=mobile.locator(nodeSel('animal')+' .b5-node-info'),pick=mobile.locator(nodeSel('animal')+' .b5-node-pick');
    const b=await badge.boundingBox();assert(b.width>=30&&b.height>=24);before=network.length;
    await badge.tap();await mobile.locator(tipSel).waitFor();assert.match(await mobile.locator(tipSel).innerText(),/畜牧业/);
    const box=await mobile.locator(tipSel).boundingBox();
    assert(box.x>=0&&box.y>=0&&box.x+box.width<=390&&box.y+box.height<=844);
    if(process.env.CIV_RESEARCH_SKIP_SCREENSHOTS!=='1')await shot(mobile,'touch-seal');
    assert.equal(network.length,before);await badge.tap();await untilHidden(mobile);await pick.tap();await state(mobile,'research','animal');
    assert.deepEqual(network.slice(before),[{type:'research',item:'animal'}]);await mobile.close();
    pass('On a 390px touch viewport the seal toggles on-screen details, and the separate body tap sends exactly one order');
    assert.deepEqual(pageErrors,[]);
  }finally{
    await browser?.close();if(child&&!child.killed){child.kill();await new Promise(r=>{child.once('exit',r);setTimeout(r,1000);});}
    // Do not copy startup host-setup URLs or game saves into deliverables.
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passCount:checks.length,checks,actions:network,pageErrors,stderrLines:messages.filter(x=>x.includes('Error')).length},null,2));
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
