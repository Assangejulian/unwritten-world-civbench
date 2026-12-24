// Exercise the government screen against an isolated, in-memory engine snapshot.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const runtime=require('./browser-runtime.cjs'),{chromium}=runtime.load('playwright');
const root=path.resolve(__dirname,'..'),output=path.join(root,'output/playwright/government');
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2','.jpg':'image/jpeg'};
(async()=>{
  const E=await import('../src/engine.mjs'),{RealtimeSimulation}=await import('../src/realtime.mjs');
  const {checkSupplyOrder}=await import('../src/strategic-stock.mjs');
  const {playerTasks}=await import('../src/player-tasks.mjs');
  const g=E.createGame({seed:'Cabinet',size:'duel',players:2,barbarians:false}),p=g.players[0],requests=[],errors=[];
  E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===0&&u.type==='settler').id});
  p.manual=true;
  const sim=new RealtimeSimulation(g);
  const browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
  let reject=false,session={};
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(15000);
    page.on('requestfailed',req=>console.warn(req.url(),req.failure()?.errorText));
    page.on('console',m=>{if(m.type()==='error'&&!reject)console.warn(m.text().slice(0,280),m.location().url);});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      localStorage.setItem('hex.uiStyle','B');
      localStorage.setItem('hex-civilizations-renderer','2d');
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
    });
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url()),n=decodeURIComponent(url.pathname);
      if(url.host!=='cabinet.local')return route.abort();
      if(n==='/health'||n==='/api/pause')return route.fulfill({json:{ok:true}});
      if(n==='/api/saves')return route.fulfill({json:{entries:[],files:[]}});
      if(n==='/api/drivers')return route.fulfill({json:{drivers:[]}});
      if(n==='/api/observation')return route.fulfill({json:E.observation(g,p)});
      if(n==='/api/tasks')return route.fulfill({json:{game:g.id,revision:1,...playerTasks(g,p.id)}});
      if(n==='/api/state')return route.fulfill({json:{
        game:E.snapshot(g,Number(url.searchParams.get('view')??-1),{manualOptionsOnly:true}),
        session:{...sim.state(),revision:1,busy:false,...session}
      }});
      if(n==='/api/strategy'){
        const m=route.request().postDataJSON();
        requests.push(m);
        if(reject)return route.fulfill({status:400,json:{error:'Rejected by fixture'}});
        checkSupplyOrder(g,m.supplyOrder);
        if(m.supplyOrder)p.supplyOrder=m.supplyOrder;
        if(m.doctrine!==p.doctrine)p.doctrineReadyAt=g.realtime.time+60;
        p.doctrine=m.doctrine;p.strategy=m.strategy;
        return route.fulfill({json:{ok:true}});
      }
      if(n.startsWith('/api/'))errors.push('Unexpected API '+n);
      const f=['web','src'].map(dir=>path.join(root,dir,n==='/'?'index.html':n)).find(file=>fs.existsSync(file)&&fs.statSync(file).isFile());
      if(!f)return route.fulfill({status:404,body:''});
      return route.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',path:f});
    });
    await page.goto('http://cabinet.local/?view=0');
    await page.waitForFunction(()=>window.__civ?.menuShown,undefined,{timeout:45000});
    await page.locator('#menu-continue').click();
    await page.waitForFunction(()=>!window.__civ.menuShown);
    await page.evaluate(()=>window.__civ.focusPlayer(0));
    await page.locator('#b4-tracker').waitFor();
    await page.evaluate(()=>window.__hexUi.openModal('civic'));
    await page.locator('[data-b4-tab="gov"]').click();
    const gov=page.locator('#b4-codex[data-tab="gov"]'),pick=gov.locator('[data-agenda-pick]');
    const apply=gov.locator('#national-apply'),order=gov.locator('#supply-order'),timer=gov.locator('#national-cooldown');
    const refresh=()=>page.evaluate(()=>window.__civ.refresh(true));
    const choose=key=>gov.locator('[data-agenda-pick="'+key+'"]').click();
    const setOrder=async key=>{
      const response=page.waitForResponse(r=>r.url().endsWith('/api/strategy'));
      await order.selectOption(key);
      await response;
      await page.waitForFunction(()=>!document.getElementById('supply-order')?.disabled);
    };
    const shot=async name=>{
      await page.mouse.move(0,0);
      await page.locator('#toast').waitFor({state:'hidden'});
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:path.join(output,name+'.png')});
      assert(await gov.locator('.b4-national').evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return bounds.right<=innerWidth+1&&bounds.left>=0&&el.scrollWidth<=el.clientWidth+1&&
          [...el.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().bottom<=innerHeight);
      }),name+' must show all strategy controls without clipping');
    };
    assert.equal(await pick.count(),8);
    assert.deepEqual(await order.locator('option').evaluateAll(os=>os.map(o=>o.value)),['auto','front','veterans','oldest']);
    assert(await apply.isDisabled());
    await page.mouse.move(0,0);
    assert.equal(await gov.locator('#national-description').innerText(),'');
    await gov.locator('[data-agenda-pick="academy"]').hover();
    assert.match(await gov.locator('#national-description').innerText(),/启明求知/);
    await page.mouse.move(0,0);
    await page.waitForFunction(()=>!document.querySelector('#national-description').innerText);
    await choose('academy');
    assert.match(await gov.locator('#national-description').innerText(),/科技.*10%/);
    assert.equal(requests.length,0);
    await shot('agenda-preview');
    await setOrder('front');
    assert.deepEqual(requests.map(({player,doctrine,strategy,supplyOrder})=>({player,doctrine,strategy,supplyOrder})),
      [{player:0,doctrine:'balanced',strategy:'adaptive',supplyOrder:'front'}]);
    assert.equal(await gov.locator('[data-agenda-pick="academy"]').getAttribute('aria-pressed'),'true');
    await apply.click();
    await page.waitForFunction(()=>document.getElementById('national-cooldown')?.textContent?.includes('60'));
    assert.equal(p.doctrine,'academy');assert.equal(p.strategy,'science');assert.equal(requests.length,2);
    await choose('industry');
    assert(await apply.isDisabled());
    await setOrder('veterans');
    assert.equal(p.doctrine,'academy');assert.equal(p.supplyOrder,'veterans');
    session={mode:'turns',activePlayer:0,phase:'human',period:20};
    await refresh();
    assert.match(await timer.innerText(),/3 回合/);
    await page.setViewportSize({width:900,height:650});
    await shot('agenda-cooldown');
    reject=true;
    await setOrder('oldest');
    assert.equal(await order.inputValue(),'veterans');
    reject=false;
    session.time=60;
    await refresh();
    assert(await apply.isEnabled());
    session.role='observer';
    await refresh();
    assert(await apply.isDisabled());assert(await order.isDisabled());
    assert.equal(await gov.locator('[data-agenda-pick]:disabled').count(),8);
    assert.equal(requests.length,4);
    delete g.settings.supplyOrder;
    await refresh();
    assert.equal(await order.count(),0);
    p.civics.push('nearfuture');
    p.government='digital';
    await refresh();
    const slots=gov.locator('.b4-slots .b4-pc');
    assert.equal(await slots.count(),10);
    assert.equal(await gov.locator('.b4-slotrow.wildcard .b4-pc').count(),5);
    await slots.last().scrollIntoViewIfNeeded();
    assert(await slots.last().evaluate(el=>{
      const b=el.getBoundingClientRect();
      return b.top>=0&&b.bottom<=innerHeight+1&&b.left>=0&&b.right<=innerWidth+1;
    }));
    session={mode:'turns',autonomous:true,phase:'human',roundInterrupted:true};
    await refresh();
    assert(await page.locator('#play').isDisabled());
    assert(await page.locator('#step').isDisabled());
    assert.match(await page.locator('#run-status').innerText(),/结算中断/);
    assert.deepEqual(errors,[]);
    console.log('PASS agenda preview, independent supply changes, rejection rollback, cooldown, read-only and legacy saves');
    console.log(output);
  }catch(e){console.error(errors);throw e;}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
