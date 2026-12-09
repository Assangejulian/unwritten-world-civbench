// Real game server + main menu human seat + map clicks. No seeded local storage
// or injected game state. The introspection below only locates projected hexes and reads results.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const runtime=require('./browser-runtime.cjs'),{chromium}=runtime.load('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.CIV_TACKS_OUT||fs.mkdtempSync(path.join(os.tmpdir(),'civ-tacks-evidence-'));
async function server(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'civ-tacks-server-')),port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
  for(const key of ['package.json','server.mjs'])fs.copyFileSync(path.join(root,key),path.join(dir,key));
  for(const key of ['src','web','players','sdk','tools'])fs.symlinkSync(path.join(root,key),path.join(dir,key),process.platform==='win32'?'junction':'dir');
  const cache=process.env.CIV_TACKS_DRIVER_CACHE||path.join(root,'bin');
  if(fs.existsSync(cache))fs.cpSync(cache,path.join(dir,'bin'),{recursive:true}); // game's normal fingerprint still applies
  const child=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:dir,env:{...process.env,...(process.platform==='win32'?{}:{CIV_CPP_COMPILER:process.env.CIV_CPP_COMPILER||'g++'}),PORT:String(port)},stdio:['ignore','ignore','ignore','ipc']});
  const url=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{child.kill();reject(Error('isolated game server did not start'));},30000);
    child.on('message',m=>{if(m?.type==='desktop-setup'){clearTimeout(timer);resolve(m.url);}});
    child.once('error',reject);child.once('exit',code=>{clearTimeout(timer);reject(Error('game server exited '+code));});
  });return {url,close:()=>child.kill()};
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});const host=await server();
  let browser,page;const errors=[],checks=[];
  const pass=s=>{checks.push(s);console.log('PASS',s);};
  const trace=s=>{if(process.env.CIV_TACKS_VERBOSE)console.log(s);};trace('Server ready');
  let panel,tool;
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'civ-tacks-profile-'));
  async function reopen(){
    if(browser)await browser.close(); // Also test durable annotations after a *complete* process restart.
    browser=await chromium.launchPersistentContext(profile,{headless:true,executablePath:runtime.chromiumExecutable(),viewport:{width:1280,height:780},deviceScaleFactor:1,reducedMotion:'reduce',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog','--num-raster-threads=2']});
    if(process.env.CIV_TACKS_LOW_FX)await browser.addInitScript(()=>{localStorage.setItem('hex-civilizations-map-fx',JSON.stringify({water:0,blend:0,contact:0,lighting:0,panScale:1}));});
    trace('Browser ready');page=browser.pages()[0]||await browser.newPage();page.setDefaultTimeout(35000);page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',async d=>await d.accept());
    await page.goto(host.url,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__civ?.menuShown);
    trace('Menu loaded');panel=page.locator('#map-tacks-panel');tool=page.locator('#toggle-map-tacks');
  }
  async function menu(){
    await page.locator('[data-b4-mainmenu]').first().click();await page.locator('[data-b4-menu=leave]').click();await page.waitForFunction(()=>window.__civ?.menuShown);
  }
  try{
    await reopen();
    const ready=()=>page.waitForFunction(()=>window.__civ&&!window.__civ.menuShown&&window.__civ.game.visuals?.view===0&&window.__civ.renderer?.textureReady&&window.__civ.renderer?.unitHits?.length>0,null,{timeout:240000});
    const create=async()=>{
      await page.locator('#menu-new').click();await page.locator('#setup-count').selectOption('2');await page.locator('#setup-size').selectOption('small');await page.locator('#setup-count').selectOption('2');await page.locator('#setup-seed').fill('CARTOGRAPHER-NOTES');await page.locator('#create-world').click();trace('Clicked create world');let statusTimer;if(process.env.CIV_TACKS_VERBOSE)statusTimer=setInterval(()=>{page.evaluate(()=>{const x=window.__civ;return {v:x?.game?.visuals?.view,menu:x?.menuShown,rt:x?.renderer?.textureReady,md:x?.renderer?.modelsReady,phase:x?.session?.phase,toast:document.querySelector('#toast')?.textContent};}).then(v=>console.log('preflight',v)).catch(()=>{});},12000);try{await ready();}finally{clearInterval(statusTimer);}
    };
    await create();pass('Human game created through the normal new-game menu');
    const id=await page.evaluate(()=>window.__civ.game.id);
    const human=await page.evaluate(()=>window.__civ.game.players[0].manual);assert.equal(human,true);
    if(await page.locator('.map-tools.b-collapsed').count())await page.locator('[data-b-maptools]').click();
    await tool.click();await panel.waitFor();
    const state=await page.evaluate(()=>[window.__civ.game.turn,window.__civ.selection?.id,window.__civ.game.units.map(u=>[u.id,u.tile,u.moves])]);
    const actions=[];page.on('request',r=>{if(new URL(r.url()).pathname==='/api/action')actions.push(r.url());});
    async function project(avoid=[],needKnown=true){
      return page.evaluate(({avoid,needKnown})=>{const {renderer:m,game}=window.__civ,canvas=document.querySelector('#map'),b=document.querySelector('#map-tacks-panel').getBoundingClientRect(),cx=innerWidth/2,cy=innerHeight/2;
        const points=game.map.tiles.flatMap(t=>{
          if(!!t.hidden===needKnown)return [];
          const p=m.screenNear?m.screenNear(t,{x:cx,y:cy}):m.screen(t);
          if(p.x<35||p.y<100||p.x>innerWidth-80||p.y>innerHeight-170||avoid.some(a=>a.id===t.id))return [];
          if(p.x>=b.left-25&&p.x<=b.right+50&&p.y>=b.top-40&&p.y<b.bottom+15)return [];
          if(document.elementFromPoint(p.x,p.y)!==canvas||m.pick(p.x,p.y)?.id!==t.id)return [];
          const score=avoid.length?Math.min(260,...avoid.map(a=>Math.hypot(a.x-p.x,a.y-p.y)))-.24*Math.hypot(p.x-cx,p.y-cy): -Math.hypot(p.x-cx,p.y-cy);
          return [{id:t.id,x:p.x,y:p.y,score}];
        });return points.sort((a,b)=>b.score-a.score)[0]||null;
      },{avoid,needKnown});
    }
    const chosen=[];
    async function place(group,type,label){
      await panel.locator('[data-mt-act=add]').click();let point=await project(chosen);
      if(!point){await page.keyboard.press('Home');await page.waitForTimeout(500);point=await project(chosen);}
      assert.ok(point,'a visible, explored, unobstructed hex is available');chosen.push(point);
      await page.mouse.click(point.x,point.y);await panel.locator('[data-mt-label]').waitFor();
      await panel.locator('[data-mt-group]').selectOption(group);await panel.locator('[data-mt-type]').selectOption(type);await panel.locator('[data-mt-label]').fill(label);await panel.locator('[data-mt-act=save]').click();
      assert.equal(await panel.locator('[data-mt-entry="'+point.id+'"]').count(),1);return point;
    }
    const first=await place('plan','plan:city','北岸新城');
    const second=await place('district','district:campus','山麓学院');
    const third=await place('imp','imp:mine','预留矿场');
    pass('Three visible tiles annotated with existing city, campus and mine pictograms');
    const hidden=await project([],false);if(hidden){await panel.locator('[data-mt-act=add]').click();await page.mouse.click(hidden.x,hidden.y);assert.match(await panel.innerText(),/先探索/);assert.equal(await panel.locator('[data-mt-label]').count(),0);await page.keyboard.press('Escape');pass('Clicking an unexplored hex does not create a pin or reveal a tile');}
    assert.deepEqual(await page.evaluate(()=>[window.__civ.game.turn,window.__civ.selection?.id,window.__civ.game.units.map(u=>[u.id,u.tile,u.moves])]),state);assert.equal(actions.length,0);pass('Placement issues no command and preserves unit positions, moves, turn and selection');
    const before=await page.locator('.mt-marker[data-mt-tile="'+second.id+'"]').getAttribute('style');
    await page.mouse.move(825,460);await page.mouse.wheel(0,-130);await page.waitForTimeout(280);
    const after=await page.locator('.mt-marker[data-mt-tile="'+second.id+'"]').getAttribute('style');assert.notEqual(after,before);
    await panel.locator('header').hover();if(!process.env.CIV_TACKS_SKIP_SHOTS)await page.screenshot({path:path.join(out,'map-tacks-planning.jpg'),type:'jpeg',quality:88,timeout:120000});
    await panel.locator('[data-mt-entry="'+second.id+'"]').click();await panel.locator('[data-mt-type]').selectOption('district:holy');await panel.locator('[data-mt-label]').fill('山麓圣地');if(!process.env.CIV_TACKS_SKIP_SHOTS)await page.screenshot({path:path.join(out,'map-tacks-editor.jpg'),type:'jpeg',quality:88,timeout:120000});await panel.locator('[data-mt-label]').press('Enter');
    assert.match(await panel.innerText(),/山麓圣地/);
    await panel.locator('[data-mt-act=visible]').click();assert.equal(await page.locator('#map-tacks-layer').isVisible(),false);
    await panel.locator('[data-mt-act=visible]').click();assert.equal(await page.locator('#map-tacks-layer').isVisible(),true);
    await panel.locator('[data-mt-act=add]').click();await page.keyboard.press('Escape');await panel.locator('[data-mt-act=add]').waitFor();await page.keyboard.press('Escape');assert.equal(await panel.isVisible(),false);
    pass('Zoom projection changes with the map; editor, text-entry save, visibility toggle and Escape work');
    // Use the rendered marker, not the list, to reopen the editor.
    const marker=page.locator('.mt-marker[data-mt-tile="'+second.id+'"]');await marker.click();await panel.locator('[data-mt-label]').waitFor();assert.equal(await panel.locator('[data-mt-label]').inputValue(),'山麓圣地');await panel.locator('[data-mt-act=back]').click();await panel.locator('[data-mt-act=close]').click();
    await reopen();await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__civ?.menuShown);await page.locator('#menu-continue').click();await ready();await tool.click();assert.equal(await panel.locator('[data-mt-entry]').count(),3);assert.match(await panel.innerText(),/山麓圣地/);pass('Edited pins survive browser reload and Continue');
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);const r=await panel.boundingBox();assert.ok(r&&r.x>=0&&r.x+r.width<=391&&r.y>=0&&r.y+r.height<=845);await page.setViewportSize({width:1280,height:780});
    await panel.locator('[data-mt-entry="'+third.id+'"]').click();await panel.locator('[data-mt-act=delete]').click();assert.equal(await panel.locator('[data-mt-entry]').count(),2);assert.equal(await page.locator('.mt-marker[data-mt-tile="'+third.id+'"]').count(),0);await panel.locator('[data-mt-act=close]').click();
    pass('Panel fits 390px; deletion removes both marker and list item');
    // Save through the main menu, start a new world with the *same seed*, then reload old save.
    // The application's menu button is a mapped native UI; browser reload returns to the same menu.
    await menu();await page.locator('#menu-load').click();await page.locator('#save-label').fill('Cartographer acceptance');await page.locator('#save-now').click();await page.locator('.save-row').filter({hasText:'Cartographer acceptance'}).waitFor();await page.locator('#close-modal').click();
    await create();const nextId=await page.evaluate(()=>window.__civ.game.id);assert.notEqual(nextId,id);await tool.click();assert.equal(await panel.locator('[data-mt-entry]').count(),0);await panel.locator('[data-mt-act=close]').click();
    await menu();await page.locator('#menu-load').click();await page.locator('.save-row').filter({hasText:'Cartographer acceptance'}).locator('[data-load]').first().click();
    await ready();assert.equal(await page.evaluate(()=>window.__civ.game.id),id);await tool.click();assert.equal(await panel.locator('[data-mt-entry]').count(),2);assert.match(await panel.innerText(),/山麓圣地/);pass('Same-seed new world gets a blank notebook; loading the previous save restores its annotations');
    assert.deepEqual(errors,[]);
    const results={checks,jsErrors:errors,gameId:id,differentGameSameSeed:nextId,placed:chosen.map(p=>p.id),commandsDuringPlacement:actions.length};
    fs.writeFileSync(path.join(out,'map-tacks-results.json'),JSON.stringify(results,null,2));console.log('Evidence:',out);
  }catch(e){if(page){console.error('URL',new URL(page.url()).pathname,'UI status',await page.locator('#toast').innerText({timeout:500}).catch(()=>''),'JS errors',errors,'game',await page.evaluate(()=>({view:window.__civ?.game?.visuals?.view,menu:window.__civ?.menuShown,texture:window.__civ?.renderer?.textureReady,models:window.__civ?.renderer?.modelsReady,dialog:document.querySelector('dialog[open]')?.textContent.slice(-140)})).catch(()=>({})));await page.screenshot({path:path.join(out,'map-tacks-failure.png'),timeout:10000}).catch(()=>{});}throw e;}
  finally{await browser?.close();host.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
