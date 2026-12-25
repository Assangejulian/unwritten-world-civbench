const {chromium}=require('./browser-runtime.cjs').load('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),checks=[],errors=[],pass=name=>{checks.push(name);console.log('PASS '+name);};
(async()=>{
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),R=await import(pathToFileURL(path.join(root,'src/rules.mjs'))),{RealtimeSimulation}=await import(pathToFileURL(path.join(root,'src/realtime.mjs'))),{seafront}=await import(pathToFileURL(path.join(root,'scripts/naval-warfare-check.mjs'))),{see}=await import(pathToFileURL(path.join(root,'scripts/air-warfare-check.mjs')));
 const {g,p,home,enemy,tile}=seafront();p.nuclearStockpile=1;
 const sub=E.addUnit(g,0,'submarine',tile(11,15).id),nuclear=E.addUnit(g,0,'nuclearsubmarine',tile(11,16).id),ship=E.addUnit(g,1,'frigate',tile(13,15).id);sub.hp=63;
 Object.assign(tile(11,16),{owner:p.id,territoryCity:home.id});
 E.addUnit(g,0,'scout',tile(21,15).id);see(g);const sim=new RealtimeSimulation(g);let revision=1;
 const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);let file=path.resolve(root,'web','.'+name);if(!file.startsWith(path.join(root,'web')+path.sep)){res.writeHead(403);return res.end();}if(!fs.existsSync(file))file=path.resolve(root,'src','.'+name);if(!file.startsWith(path.join(root,'src')+path.sep)&&!file.startsWith(path.join(root,'web')+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.mp3':'audio/mpeg','.ogg':'audio/ogg'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable()});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:960}});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async route=>{let result;const url=new URL(route.request().url());try{
   if(url.pathname==='/api/state')result={game:E.snapshot(g,0,{manualOptionsOnly:true}),session:{...sim.state(),revision,busy:false,role:'seat',seat:0}};
   else if(url.pathname==='/api/observation')result=E.observation(g,g.players[Number(url.searchParams.get('player')||0)]);
   else if(url.pathname==='/api/saves')result={entries:[],files:[]};
   else if(url.pathname==='/api/drivers')result={drivers:R.CIVS.map(c=>({file:c.file,status:'ready'}))};
   else if(url.pathname==='/api/action'){const body=route.request().postDataJSON();sim.enqueue(g.players[body.player],[body.action],{manual:true});sim.tick(.05);revision++;result={ok:true};}
   else if(url.pathname==='/api/pause'){sim.pause();result={ok:true};}
   else throw Error('Unexpected fixture API '+url.pathname);
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});
  }catch(error){errors.push(error.message);await route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:error.message})});}});
  page.setDefaultTimeout(12000);
  await page.addInitScript(()=>{localStorage.setItem('hex-civilizations-renderer','2d');sessionStorage.setItem('hex-civ-access','fixture');localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));});
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!window.__civ.menuShown,null,{timeout:50000});
  const select=async unit=>{
   await page.evaluate(id=>{const a=window.__civ,r=a.renderer,u=a.game.units.find(v=>v.id===id);r.focus(u.tile);a.selectTile(a.game.map.tiles[u.tile],null,u);},unit.id);
   if(!await page.locator('#inspector').isVisible())await page.locator('[data-cud-details]').click();
   if(!await page.locator('#inspector .unit-facts').isVisible())await page.locator('#inspector [data-b-more]').click();
   await page.locator('#inspector .unit-facts').waitFor();
  };
  const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),manifest=JSON.parse(fs.readFileSync(path.join(root,'web/assets/naval-warfare/manifest.json')));
  assert.equal(manifest.records.length,4);assert.equal(manifest.mainPoses,40);const originalHashes=new Set();
  for(const record of manifest.records){assert.equal(hash(fs.readFileSync(path.join(root,record.runtime))),record.runtimeSha256);assert.equal(hash(fs.readFileSync(path.join(root,record.original))),record.sourceSha256);originalHashes.add(record.sourceSha256);}
  assert.equal(originalHashes.size,2);pass('Both distinct ImageGen originals and all four runtime assets match their recorded provenance hashes');
  await select(sub);const text=await page.locator('#inspector').innerText();assert(text.includes('潜艇'));assert(text.includes('2 格'));assert.equal(await page.locator('[data-unit-action="nuke"]').count(),0);assert.equal(await page.locator('#inspector .unit-art.unit-insignia').first().getAttribute('aria-label'),R.UNITS.submarine.name);
  const art=await page.evaluate(async types=>{const r=window.__civ.renderer;await Promise.all(types.map(type=>r.unitSprites.painted.ensure(type,()=>r.dirty=true)));return types.map(type=>{const poses=new Set();for(const action of ['idle','move','attack'])for(let i=0;i<16;i++){const f=r.unitSprites.frame(type,i,action);if(!f?.painted||f.asset!=='naval-warfare/'+type+'.webp'||!f.alpha.some(a=>a>0))throw Error('Wrong submarine pose source');poses.add(f.paintedIndex);}return {type,poses:poses.size};});},['submarine','nuclearsubmarine']);assert(art.every(a=>a.poses===20));
  await page.evaluate(()=>{const r=window.__civ.renderer;r.cam=r.position(window.__civ.game.map.tiles[15*window.__civ.game.map.width+12]);r.targetCam=null;r.dirty=true;});await page.waitForFunction(()=>window.__civ.renderer.unitHits.some(h=>h.art?.frame.asset==='naval-warfare/submarine.webp'));await page.screenshot({path:path.join(root,'output/playwright/naval-warfare-painted-units.png')});pass('The actual inspector shows the torpedo role and both 3D models render all forty authored painted poses');
  await page.evaluate(id=>{const a=window.__civ,c=a.game.cities.find(v=>v.id===id);a.selectTile(a.game.map.tiles[c.tile]);},home.id);
  await page.locator('#city-workshop-launcher').click();
  const row=page.locator('[data-cw-row^="nuclearsubmarine:"]');
  await row.waitFor({state:'attached'});
  assert.equal(await page.locator('[data-cw-row^="submarine:"]').count(),0);
  assert.equal(await row.locator('strong').textContent(),R.UNITS.nuclearsubmarine.name);
  assert(await row.locator('.cw-ic').evaluate(i=>!!i.childElementCount));
  await row.click();
  await page.waitForFunction(id=>window.__civ.game.cities.find(c=>c.id===id).production?.item==='nuclearsubmarine',home.id);assert.equal(home.production.item,'nuclearsubmarine');pass('Modern coastal production really queues a nuclear submarine and hides the retired model');
  if(await page.locator('#modal[open]').count())await page.keyboard.press('Escape');
  await select(sub);const before=p.gold;await page.locator('[data-unit-upgrade="nuclearsubmarine"]').click();await page.locator('#unit-panel [data-commit-order="nuclearsubmarine"]').click();await page.waitForFunction(id=>window.__civ.game.units.find(u=>u.id===id).activity?.action.type==='upgrade',sub.id);sim.tick(4.2);revision++;see(g);await page.evaluate(()=>window.__civ.refresh());assert(p.gold<before);assert.equal(sub.type,'nuclearsubmarine');assert.equal(sub.hp,63);pass('The real optional upgrade button spends gold, retains identity and leaves existing damage intact');
  await select(nuclear);assert((await page.locator('#inspector').innerText()).includes('3 格'));await page.locator('[data-unit-action="nuke"]').click();await page.waitForFunction(()=>window.__civ.renderer.orders.some(a=>a.type==='nuke'));const preview=await page.evaluate(id=>window.__civ.renderer.orders.find(a=>a.tile===id).hint,enemy.tile);assert.equal(preview.footprint.length,19);assert.deepEqual(preview.footprint,R.nuclearFootprint(g,enemy.tile));assert.equal(preview.friendlyUnits,0);await page.evaluate(id=>window.__civ.selectTile(window.__civ.game.map.tiles[id]),enemy.tile);await page.waitForFunction(()=>window.__civ.game.players[0].nuclearStockpile===0);assert(enemy.walls>0);sim.tick(R.NUCLEAR_FLIGHT_SECONDS+.1);revision++;see(g);await page.evaluate(()=>window.__civ.refresh());assert.equal(enemy.walls,0);assert(g.units.some(u=>u.id===nuclear.id));pass('The submarine nuclear button issues a real twenty-four-range stock-backed radius-two hex strike without consuming its carrier');
  await page.locator('#dispatch-paper[open] [data-dismiss]').click();
  await select(sub);await page.locator('[data-unit-action="attack"]').click();await page.waitForFunction(()=>window.__civ.renderer.orders.some(a=>a.type==='attack'));assert(!(await page.evaluate(()=>window.__civ.renderer.orders)).some(a=>a.targetCity!==undefined));
  await page.locator('[data-cud-details]').click();
  const target=await page.evaluate(id=>{
    const r=__civ.renderer,t=__civ.game.map.tiles[id];
    r.cam=r.position(t);r.targetCam=null;r.zoom=1.8;r.markCameraDirty();r.render();
    const point=r.screen(t),rect=r.canvas.getBoundingClientRect();
    return {x:point.x+rect.left,y:point.y+rect.top};
  },ship.tile);
  await page.mouse.move(target.x,target.y);
  await page.locator('#combat-hover .duel-meter').first().waitFor();
  await page.mouse.click(target.x,target.y);
  await page.waitForFunction(id=>window.__civ.game.units.find(u=>u.id===id).activity?.action.type==='attack',sub.id);sim.tick(3.2);revision++;see(g);await page.evaluate(()=>window.__civ.refresh());assert(ship.hp<100);pass('The real attack button selects only legal torpedo targets and causes actual enemy ship damage');
  const fallback=await page.evaluate(async()=>{const {MapRenderer}=await import('/map.js'),game=structuredClone(window.__civ.game);game.units.find(u=>u.owner===0&&u.type==='nuclearsubmarine').type='submarine';const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:800px;height:600px';const canvas=document.createElement('canvas'),mini=document.createElement('canvas');canvas.style.cssText='width:800px;height:600px';mini.width=200;mini.height=100;host.append(canvas,mini);document.body.append(host);const r=new MapRenderer(canvas,mini,()=>{},()=>{}),used=new Set(),ctx=r.ctx,draw=ctx.drawImage.bind(ctx);ctx.drawImage=(image,...args)=>{if(image.src?.includes('/assets/naval-warfare/'))used.add(image.src.split('/').at(-1));draw(image,...args);};r.setState(game);r.cam=r.position(game.map.tiles[15*game.map.width+12]);r.targetCam=null;for(let i=0;i<60;i++){r.dirty=true;r.render();if(used.size>=2)break;await new Promise(resolve=>setTimeout(resolve,50));}const result={used:[...used],image:canvas.toDataURL('image/png')};host.remove();return result;});assert(fallback.used.includes('submarine-icon.webp'));assert(fallback.used.includes('nuclearsubmarine-icon.webp'));fs.writeFileSync(path.join(root,'output/playwright/naval-warfare-painted-fallback.png'),Buffer.from(fallback.image.split(',')[1],'base64'));delete fallback.image;pass('The actual 2D fallback draws both distinct generated submarine icons');
  await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.equal(sim.stats.rejected,0);pass('New unit flows preserve narrow-screen layout and execute without browser or authoritative action errors');
  fs.writeFileSync(path.join(root,'output/naval-warfare-ui-checks.json'),JSON.stringify({passed:true,checks,art,fallback,errors,activeSaveWritten:false,gameLaunched:false},null,2)+'\n');
 }finally{sim.dispose();await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
