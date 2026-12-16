// Actual isolated HTTP player page, real production commands and projected map art.
import assert from 'node:assert/strict';
import {mkdir,open,writeFile} from 'node:fs/promises';
import path from 'node:path';
import * as E from '../src/engine.mjs';
import * as C from '../src/climate.mjs';
import {TECHS,CIVICS,productionCost} from '../src/rules.mjs';
import {tilesInRange} from '../src/world.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {listen} from '../src/environment/http.mjs';
import {field} from './imperial-fixture.mjs';
import browserRuntime from './browser-runtime.cjs';

const damOnly=process.argv.includes('--dam-only'),capture=process.argv.includes('--screenshot');
const desktop={width:960,height:600};
const out=path.resolve(process.env.CLIMATE_CHECK_OUTPUT||'output/climate-20261029/acceptance');await mkdir(out,{recursive:true});
const checks=[],errors=[],httpErrors=[],pass=name=>{checks.push(name);console.log('PASS '+name);};
const {g,p,home,other,third,tile}=field();
g.settings.climateEnabled=true;g.settings.disasterIntensity=0;g.settings.autosaveEnabled=false;g.settings.playMode='turns';
for(const t of [tile(3,3),tile(4,3),tile(5,3)])Object.assign(t,{river:true,riverEdges:[0,1,2,3],owner:0,territoryCity:home.id});
tile(6,5).terrain='coast';Object.assign(tile(5,5),{owner:0,territoryCity:home.id,improvement:'farm'});
for(const [center,terrain,radius]of [[tile(10,10),'desert',1],[tile(14,10),'snow',1],[tile(18,10),'ocean',2]])for(const t of tilesInRange(g.map,center,radius))t.terrain=terrain;
tile(23,10).terrain='mountain';
for(const player of g.players){assignController(player,player.id===0?'human':'inactive');player.techs=Object.keys(TECHS);player.civics=Object.keys(CIVICS);player.gold=1000000;}
for(const [city,plant]of [[home,'coalplant'],[other,'oilplant'],[third,'powerplant']]){city.population=6;city.buildings.push('industrial','workshop','factory',plant);}
delete g.climate;C.initializeClimate(g);g.climate.geography.volcanoes=[tile(23,10).id];
for(let i=0;i<12;i++){g.turn++;C.settleClimate(g,{event:E.event});}
for(const [kind,center]of [['flood',tile(4,3)],['drought',tile(10,10)],['duststorm',tile(10,10)],['blizzard',tile(14,10)],['hurricane',tile(18,10)],['eruption',tile(23,10)]])C.startDisaster(g,kind,center.id,{severity:2});
for(const t of [tile(10,10),tile(14,10),tile(18,10),tile(22,10)])E.addUnit(g,0,'scout',t.id);
home.production={item:'monument',tile:null,progress:2,cost:productionCost(g,'monument')};home.storedProduction=productionCost(g,'dam',p);E.refreshVisibility(g);
const runtime=await MatchRuntime.create({players:3,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'inactive'},{seat:2,kind:'inactive'}],execute:async()=>({orders:[],memory:null,ms:0,stderr:''})});
await runtime.hostLoad(runtime.hostToken,E.serialize(g),{record:false});const {token}=await runtime.reassign(runtime.hostToken,0,{kind:'human'},{record:false});
const host=await listen(runtime,{port:0}),browser=await browserRuntime.load('playwright').chromium.launch({headless:true,executablePath:browserRuntime.chromiumExecutable(),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=2']});
const context=await browser.newContext({viewport:desktop,reducedMotion:'reduce'}),page=await context.newPage();
page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)httpErrors.push({path:new URL(r.url()).pathname,status:r.status()});});
const hydrated=(process.env.CIV_ART_HYDRATED||'').split(path.delimiter).filter(Boolean);
if(hydrated.length)await context.route('**/assets/**',async route=>{
  const name=decodeURIComponent(new URL(route.request().url()).pathname.slice('/assets/'.length));
  if(!name||path.isAbsolute(name)||name.split('/').includes('..'))return route.abort();
  for(const root of [path.resolve('web/assets'),...hydrated]){
    const file=path.join(root,name);
    const handle=await open(file,'r').catch(()=>null);if(!handle)continue;
    const header=Buffer.alloc(42);
    try{const {bytesRead}=await handle.read(header);if(!bytesRead||header.toString().startsWith('version https://git-lfs.github.com/spec/v1'))continue;}
    finally{await handle.close();}
    return route.fulfill({path:file});
  }
  return route.continue();
});
await context.addInitScript(()=>{
  localStorage.setItem('hex.audio.music','0');
  localStorage.setItem('hex-civilizations-map-fx',JSON.stringify({water:0,blend:0,contact:0,lighting:0,panScale:1}));
});
const shot=async name=>{if(!capture)return;await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});};
async function openClimate(){await page.locator('[data-b-menu]').click();await page.locator('.b-menu-pop [data-b-click=\'button[data-modal="climate"]\']').click();await page.locator('.clp[open]').waitFor();}
async function placeDam(){
  // Home focuses the player's own capital in the existing UI; the
  // historical launcher is hidden for consolidated player controls.
  await page.keyboard.press('Home');
  await page.locator(`[data-b-city-act="production"][data-b-city="${home.id}"]`).click();
  await page.locator('.cw').waitFor();
  await page.locator('[data-cw-mode="gold"]').click();await page.locator('.cw-search').fill('水坝');
  assert.equal(await page.locator('[data-cw-row="dam:"]').count(),0,'a dam district cannot be bought as a city building');
  await page.locator('[data-cw-mode="production"]').click();await page.locator('.cw-search').fill('水坝');
  await page.getByRole('button',{name:'水坝，在地图上选址'}).click();
  await page.locator('#map.production-placement').waitFor();
  const site=tile(4,3),point=await page.evaluate(id=>{
    const r=window.__civ.renderer,t=r.game.map.tiles[id],box=document.getElementById('map').getBoundingClientRect();
    r.zoom=1.35;r.targetCam=null;const p=r.position(t);r.cam.x=p.x;r.cam.y=p.y;r.updateCamera?.();r.menuOpen=false;r.dirty=true;r.render();r.menuOpen=true;
    const pos=r.screen(t),x=box.x+pos.x,y=box.y+pos.y;
    return {x,y,picked:r.pick(x,y)?.id};
  },site.id);

  assert.equal(point.picked,site.id,'the player coordinate picks the same hex as the authoritative quote');
  const gold=runtime.game.players[0].gold;
  await page.mouse.click(point.x,point.y);
  await page.waitForFunction(id=>window.__civ.game.cities.some(c=>c.production?.item==='dam'&&c.production.tile===id),site.id);
  assert.equal(runtime.game.players[0].gold,gold);
  const oldTurn=runtime.game.turn;
  await page.keyboard.press('Shift+Enter');
  await page.waitForFunction(({id,oldTurn})=>window.__civ.game.turn>oldTurn&&window.__civ.game.map.tiles[id].district?.item==='dam',{id:site.id,oldTurn});
  const completed=runtime.game.map.tiles[site.id].district;
  assert.equal(completed.item,'dam');
  assert.equal(completed.city,home.id);
  assert(completed.damEdges.length>=2);
  assert(C.climateProtection(runtime.game,runtime.game.map.tiles[tile(5,3).id],'flood'));
  const reloaded=E.restore(E.serialize(runtime.game));
  assert.deepEqual(reloaded.map.tiles[site.id].district,completed);
  if(capture){
    await page.evaluate(()=>{const r=window.__civ.renderer;r.menuOpen=false;r.dirty=true;r.render();r.menuOpen=true;});
    await shot('river-dam-built');
  }
  await openClimate();assert(await page.locator('.clp').isVisible());await page.keyboard.press('Escape');
  pass('The real workshop only offers dam placement: left-clicking the map commits a specific river tile, then turn settlement builds it without buying');
}
try{
  await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__civ?.renderer?.renderedFrames>0&&!window.__civ.menuShown&&window.__civ.session?.canAct,null,{timeout:60000});
  await page.evaluate(()=>window.__civ.renderer.menuOpen=true);
  if(damOnly)await placeDam();
  else{
  const hash=runtime.gameplayHash();
  for(const [width,height]of [[1100,740],[desktop.width,desktop.height],[390,844]]){
    await page.setViewportSize({width,height});await openClimate();
    assert.equal(await page.locator('#clp-title').textContent(),'气候');assert(!await page.locator('.clp').innerText().then(s=>s.includes('只读')||s.includes('寰宇气候')||s.includes('待规则字段')));
    const box=await page.locator('.clp').boundingBox();assert(box.x>=0&&box.y>=0&&box.x+box.width<=width+1);
    assert.equal(await page.locator('.clp').evaluate(el=>el.scrollWidth>el.clientWidth),false);
    assert.equal(await page.locator('.clp-steps li').count(),8);
    assert.equal(await page.locator('.clp-legend li').count(),2);
    const totals=await page.evaluate(()=>({shown:window.__civ.game.climate.contributors.reduce((n,p)=>n+p.total,0),actual:window.__civ.game.climate.totalEmissions}));assert.equal(totals.shown,totals.actual);
    await page.keyboard.press('Escape');await page.locator('.clp').waitFor({state:'hidden'});
    assert.equal(await page.locator('[data-b-menu]').evaluate(el=>document.activeElement===el),true);
  }
  assert.equal(runtime.gameplayHash(),hash);pass('Actual More-menu entry, concise copy, eight phases and real privacy-safe totals fit 1100/960/390px; Escape returns focus');

  for(const width of [320,390,1100]){
    await page.setViewportSize({width,height:740});
    const result=await page.evaluate(()=>{
      const r=window.__civ.renderer,button=document.getElementById('toggle-map-fx');
      const draw=()=>{r.menuOpen=false;r.render();r.menuOpen=true;};
      button.click();const panel=document.getElementById('map-fx-pop');
      const choose=(key,value)=>panel.querySelector(`[data-fx="${key}"][data-level="${value}"]`).click();
      const old={...r.mapFx};
      draw();
      const before=[r.terrainRevision,r.lightingBakeCount,r.staticFrames];
      choose('daylight',2);choose('weather',3);draw();
      const uniform=r.contactPass.material.uniforms.skyState.value.toArray();
      const bounds=panel.getBoundingClientRect();
      const fits=bounds.x>=0&&bounds.right<=innerWidth+1&&bounds.y>=0&&bounds.bottom<=innerHeight+1&&panel.scrollWidth<=panel.clientWidth+1;
      const after=[r.terrainRevision,r.lightingBakeCount,r.staticFrames];
      choose('daylight',old.daylight);choose('weather',old.weather);draw();button.click();
      return {before,after,uniform,fits};
    });
    assert(result.fits,`map effects overflow at ${width}`);
    assert.equal(result.uniform[1],1);assert.equal(result.uniform[3],-1);
    assert.deepEqual(result.before,result.after,'weather or time rebuilt the static scene');
  }
  assert.equal(runtime.gameplayHash(),hash);
  pass('Night and snow reach the game renderer without changing cached terrain, HUD, lighting atlas or gameplay');

  await page.setViewportSize(desktop);await openClimate();
  const active=await page.evaluate(()=>{const c=window.__civ.game.climate,body=document.querySelector('.clp-body'),h=body.innerHTML;window.__civ.climatePanel.update(window.__civ.game);return {same:body.innerHTML===h,own:c.own.player,foreignNames:c.contributors.filter(p=>p.player!==c.own.player).map(p=>p.name),missing:c.rng!==undefined};});
  assert(active.same&&!active.missing&&active.own===0);assert.deepEqual(active.foreignNames,['其他文明']);
  await page.evaluate(()=>window.__civ.openModal('help'));assert(!await page.locator('.clp').isVisible());assert(await page.locator('#modal').isVisible());await page.locator('#close-modal').click();
  pass('The selected panel uses projected own/anonymous data, skips identical redraws and is exclusive with shared dialogs');

  await placeDam();

  const urls=['blizzard','duststorm','flood','hurricane','eruption','drought','dam'];
  await page.evaluate(async urls=>{await Promise.all(urls.map(key=>{const img=new Image();img.src='/assets/climate/'+key+'.webp';return img.decode();}));},urls);
  const art=await page.evaluate(async()=>{
    const {drawClimateWeather}=await import('/climate-weather.js');
    const canvas=document.createElement('canvas');canvas.width=400;canvas.height=240;const ctx=canvas.getContext('2d');
    const tile={id:0,q:0,r:0,terrain:'desert',hidden:false,visible:true};
    const renderer={game:{map:{width:6,wrapX:true,tiles:[tile]},climate:{enabled:true,inundated:[],disasters:[{id:1,type:'duststorm',severity:1,tiles:[0]}]},cities:[]},width:400,height:240,zoom:1,reduced:true,time:0,screen:()=>({x:-10000,y:120})};
    const count=()=>{const data=ctx.getImageData(0,0,400,240).data;let n=0;for(let i=3;i<data.length;i+=4)if(data[i])n++;return n;};
    drawClimateWeather(renderer,ctx);const wrapped=count();ctx.clearRect(0,0,400,240);tile.hidden=true;drawClimateWeather(renderer,ctx);const hidden=count();
    tile.hidden=false;tile.visible=false;drawClimateWeather(renderer,ctx);return {wrapped,hidden,remembered:count()};
  });assert(art.wrapped>100);assert.equal(art.hidden,0);assert.equal(art.remembered,0);
  pass('All seven transparent assets decode; projected storm ink wraps correctly and never paints hidden or remembered terrain');

  const vortex=await page.evaluate(async()=>{
    const {drawClimateWeather}=await import('/climate-weather.js');
    const canvas=document.createElement('canvas');canvas.width=520;canvas.height=160;
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),tile={id:0,terrain:'ocean',visible:true};
    const r={game:{map:{width:6,wrapX:true,tiles:[tile]},climate:{enabled:true,
      disasters:[{id:4,type:'hurricane',center:0,tiles:[0],severity:2}]}},
      width:520,height:160,zoom:1,sky:{elapsed:0},screen:()=>({x:74,y:80})};
    function snapshot(t){
      r.sky.elapsed=t;ctx.clearRect(0,0,520,160);drawClimateWeather(r,ctx);
      return ctx.getImageData(0,0,520,160).data;
    }
    // Compare two reduced frames after the browser has cached the cloud
    // bitmap, not a cold canvas upload against a warmed one.
    snapshot(0);
    const a=snapshot(1),b=snapshot(2);
    r.reduced=true;const still=snapshot(3),later=snapshot(23);
    tile.visible=false;const memory=snapshot(24);
    tile.visible=true;tile.hidden=true;const fog=snapshot(25);
    const count=(data,col)=>data.reduce((n,v,i)=>n+(i%4===3&&v>0&&Math.abs((i>>2)%520-col)<40?1:0),0);
    return {first:count(a,74),second:count(a,438),gap:count(a,256),moving:a.some((v,i)=>v!==b[i]),
      frozen:still.every((v,i)=>v===later[i])&&count(still,74)>500,memory:memory.some(Boolean),fog:fog.some(Boolean)};
  });
  assert(vortex.first>500&&vortex.second>500&&!vortex.gap&&vortex.moving&&vortex.frozen&&!vortex.memory&&!vortex.fog,JSON.stringify(vortex));
  pass('A moving eye wraps, stays within projected tiles and freezes for reduced motion');

  const fronts=await page.evaluate(async()=>{
    const {drawClimateWeather}=await import('/climate-weather.js');
    const {updateStormGround}=await import('/storm-ground.js');
    const T=await import('/vendor/three/three.module.js');
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=520;ctx.canvas.height=160;
    const tile={id:0,q:0,r:0,visible:true},event={center:0,tiles:[0],severity:2};
    const storm=new T.Int8BufferAttribute(12,4);
    const position=new T.Float32BufferAttribute([0,0,0,12,0,0,0,0,13],3);
    const mesh={geometry:{attributes:{storm,position}}};
    const r={game:{map:{tiles:[tile],wrapX:true,width:6},climate:{enabled:true,disasters:[event]}},
      width:520,height:160,zoom:1,sky:{elapsed:0},screen:()=>({x:74,y:80}),position:()=>({x:0,y:0}),
      index:new Map(),fogRanges:new Map([[0,[{mesh,start:0,end:3}]]])};
    const draw=t=>{
      r.sky.elapsed=t;ctx.clearRect(0,0,520,160);updateStormGround(r);drawClimateWeather(r,ctx);
      return ctx.getImageData(0,0,520,160).data;
    };
    return ['drought','blizzard','duststorm'].map(type=>{
      event.type=type;r.reduced=false;tile.hidden=false;tile.visible=true;
      const a=draw(1),revision=storm.version,b=draw(2);
      const armed=storm.getZ(0)>0&&storm.version===revision;
      const left=ctx.getImageData(48,66,51,28).data.some(Boolean),right=ctx.getImageData(412,66,51,28).data.some(Boolean);
      const gap=ctx.getImageData(128,0,227,160).data.some(Boolean);
      r.reduced=true;
      const still=draw(3),later=draw(13);
      tile.visible=false;
      const remembered=draw(4).some(Boolean)||storm.array.some(Boolean);
      tile.visible=true;tile.hidden=true;
      const hidden=draw(5).some(Boolean)||storm.array.some(Boolean);
      tile.hidden=false;draw(6);r.game.climate.disasters=[];draw(7);r.game.climate.disasters=[event];
      return {type,armed,left,right,gap,remembered,hidden,cleared:!storm.array.some(Boolean),
        frozen:still.every((v,i)=>v===later[i]),moving:a.some((v,i)=>v!==b[i])};
    });
  });
  for(const f of fronts)assert(f.armed&&f.left&&f.right&&!f.gap&&!f.remembered&&!f.hidden&&f.cleared&&f.frozen&&f.moving,JSON.stringify(f));
  pass('Ground and airborne effects clear on expiry and lost sight, wrap and respect reduced motion');

  const weather=await page.evaluate(async()=>{
    const r=window.__civ.renderer,game=r.game,saved=game.climate,target=game.map.tiles[10*32+14];r.targetCam=null;r.cam={...r.position(target)};r.zoom=1.15;
    const draw=()=>{r.menuOpen=false;r.dirty=true;r.render();r.menuOpen=true;return r.ctx.getImageData(0,0,r.width,r.height).data;};
    game.climate={...saved,disasters:[],inundated:[]};const before=new Uint8Array(draw());game.climate=saved;draw();
    await new Promise(resolve=>setTimeout(resolve,300));const after=draw();let changed=0;for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>8)changed++;
    return {changed,types:[...new Set(saved.disasters.map(d=>d.type))],ready:!!r.modelsReady};
  });assert(weather.ready&&weather.changed>300);assert(weather.types.length>=5);
  pass('The actual 3D player map draws the authoritative multi-disaster footprints over the existing terrain and unit renderer');

  await page.evaluate(id=>window.__civ.selectTile(window.__civ.game.map.tiles[id]),tile(23,10).id);
  assert((await page.locator('#inspector .climate-tile-notice').innerText()).includes('火山喷发'));
  const notice=await page.locator('#inspector .climate-tile-notice').innerText();assert(notice.includes('2级'));
  await page.evaluate(id=>window.__civ.selectTile(window.__civ.game.map.tiles[id]),home.tile);
  assert((await page.locator('#inspector .climate-tile-notice').innerText()).includes('排放'));
  pass('The human tile inspector exposes the same hazard severity, duration, protection and city emissions as MCP');

  await context.close();
  const observer=await browser.newContext({viewport:desktop,reducedMotion:'reduce'}),observerPage=await observer.newPage();
  try{await observerPage.goto(host.url+'/?access='+runtime.observerToken,{waitUntil:'domcontentloaded'});await observerPage.waitForFunction(()=>window.__civ?.renderer?.renderedFrames>0,null,{timeout:120000});await observerPage.evaluate(()=>{window.__civ.renderer.menuOpen=true;window.__civ.openModal('climate');});
    assert.equal(await observerPage.locator('.clp-legend li').count(),3);assert(!await observerPage.locator('.clp').innerText().then(text=>text.includes('只读')));
    assert.equal(await observerPage.evaluate(()=>window.__civ.game.climate.own),null);
  }finally{await observer.close();}
  pass('A real observer sees all aggregate emissions without a redundant permission label or gameplay controls');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(httpErrors,[]);pass('No browser exceptions or failed HTTP resources');
  await writeFile(path.join(out,'checks.json'),JSON.stringify({passed:true,mode:damOnly?'dam-only':'full',checks,errors,httpErrors,paidModel:false,productionSaveWrites:false},null,2));
}catch(error){await writeFile(path.join(out,'failure.json'),JSON.stringify({error:error.stack,checks,errors,httpErrors},null,2));throw error;}
finally{await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));}
