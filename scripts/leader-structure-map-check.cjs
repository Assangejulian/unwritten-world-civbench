// Verify authored structures through the actual 2D and 3D renderers.
const {chromium}=require('./browser-runtime.cjs').load('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.resolve(root,process.env.LEADER_STRUCTURE_CHECK_OUTPUT||'output/leader-rework-20261012');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),R=await import(pathToFileURL(path.join(root,'src/rules.mjs'))),U=await import(pathToFileURL(path.join(root,'src/unique-content.mjs'))),{RealtimeSimulation}=await import(pathToFileURL(path.join(root,'src/realtime.mjs')));
 const keys=Object.keys(U.UNIQUE_BUILDINGS),g=E.createGame({seed:'LEADER-STRUCTURE-MAP',players:2,size:'huge',barbarians:false,naturalWondersEnabled:false});g.units=[];
 // The test grid needs empty plots, including the four-hex city-state buffer.
 g.cityStates={version:1,seeded:true,states:[]};
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,river:false,riverEdges:[],resource:null,improvement:null,district:null,cityId:null,owner:null,territoryCity:null,cityState:null,cityStateTerritory:null,village:false,ruin:false});
 const fixtures=[];
 for(const [i,key]of keys.entries()){
  const t=g.map.tiles[(8+Math.floor(i/5)*7)*g.map.width+10+i%5*7],city=E.foundCity(g,g.players[0],E.addUnit(g,0,'settler',t.id));city.buildings=[key];city.hp=200;city.walls=120;
  let base=key;const seen=new Set();while(R.BUILDINGS[base]&&!seen.has(base)){seen.add(base);if(R.BUILDINGS[base].kind==='district')break;base=R.BUILDINGS[base].building;if(base)city.buildings.push(base);}
  let anchor=city.tile;if(base&&R.BUILDINGS[base]?.kind==='district'){const tile=g.map.tiles[t.id+2];tile.owner=0;tile.territoryCity=city.id;tile.district={item:base,city:city.id,kind:'district'};city.districts=[{item:base,tile:tile.id}];anchor=tile.id;}
  city.walls=R.cityWallCapacity(city);fixtures.push({key,city:city.id,anchor,district:anchor!==city.tile,walled:!!R.cityWallTier(city)});
 }
 g.units=[];E.refreshVisibility(g);g.players.forEach(p=>p.manual=true);const sim=new RealtimeSimulation(g);let revision=1;
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,name=route==='/'?'/index.html':decodeURIComponent(route);let file=path.resolve(root,'web','.'+name);if(!fs.existsSync(file))file=path.resolve(root,'src','.'+name);if(!['web','src'].some(dir=>file.startsWith(path.join(root,dir)+path.sep))||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;const errors=[],checks=[],metrics={fixtures};
 try{
  browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable()});const page=await browser.newPage({viewport:{width:1600,height:1100}});page.on('pageerror',e=>errors.push(e.message));const barracksRequests=[];page.on('request',request=>{if(request.url().includes('/fortifications/barracks.webp'))barracksRequests.push(request.url());});
  await page.addInitScript(()=>{window.__structureDraws=[];const draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(image,...args){if(image?.src?.includes('/assets/leader-rework/')){window.__structureDraws.push({file:new URL(image.src).pathname,state:Math.round(args[0]/(image.naturalWidth/3)),x:args[4],y:args[5],width:args[6],height:args[7]});if(window.__structureDraws.length>3000)window.__structureDraws.splice(0,1000);}return draw.call(this,image,...args);};});
  await page.route('**/api/**',async route=>{const url=new URL(route.request().url());let result;if(url.pathname==='/api/state')result={game:E.snapshot(g,-1,{manualOptionsOnly:true}),session:{...sim.state(),revision,busy:false}};else if(url.pathname==='/api/drivers')result={drivers:R.CIVS.map(c=>({file:c.file,status:'ready'}))};else if(url.pathname==='/api/saves')result={entries:[],files:[]};else result={ok:true};await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});});
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__civ?.menuShown);await page.locator('#menu-continue').click();
  await page.waitForFunction(()=>{const r=window.__civ.renderer;return r?.camera&&r.modernizationReady&&r.facilityReady&&r.modelsReady;},null,{timeout:120000});
  await page.evaluate(()=>{const r=window.__civ.renderer;r.reduced=true;r.targetCam=null;r.cam=r.position(r.game.map.tiles[22*r.game.map.width+25]);r.zoom=.5;r.dirty=true;});
  async function inspect(state,label){
   try{await page.waitForFunction(({keys,state})=>keys.every(key=>window.__structureDraws.some(d=>(d.file.includes('/'+key+'.')||d.file.includes('/'+key+'-'))&&d.state===state)),{keys,state});}catch(error){await page.screenshot({path:path.join(out,'structures-map-failure.png')});console.log(JSON.stringify(await page.evaluate(fixtures=>({draws:window.__structureDraws.slice(-40),anchors:fixtures.map(f=>({key:f.key,screen:window.__civ.renderer.screen(window.__civ.game.map.tiles[f.anchor]),inView:window.__civ.renderer.inView(window.__civ.game.map.tiles[f.anchor])})),zoom:window.__civ.renderer.zoom,errors:window.__civ.renderer.errors}),fixtures)));throw error;}
   const result=await page.evaluate(({fixtures,state})=>{
    const r=window.__civ.renderer;
    return fixtures.map(f=>{
     const p=r.screen(r.game.map.tiles[f.anchor]),offset=f.district?6:f.walled?2:16;
     const draws=window.__structureDraws.filter(d=>(d.file.includes('/'+f.key+'.')||d.file.includes('/'+f.key+'-'))&&d.state===state);
     const correct=draws.some(d=>Math.abs(d.x+d.width/2-p.x)<1.5&&Math.abs(d.y+d.height-offset*r.zoom-p.y)<1.5);
     return {key:f.key,correct,count:draws.length};
    });
   },{fixtures,state});assert(result.every(r=>r.correct),JSON.stringify(result.filter(r=>!r.correct)));await page.screenshot({path:path.join(out,'structures-map-'+label+'.png')});return result;
  }
  metrics.intact=await inspect(0,'intact');checks.push('All 25 structures load lazily on demand and draw at their actual city or district anchor in the real 3D overlay');
  metrics.districtGeometry=await page.evaluate(async fixtures=>{
   const r=window.__civ.renderer,{Matrix4}=await import('/vendor/three/three.module.js'),matrix=new Matrix4();
   window.__genericStructureAt=f=>{
    const p=r.position(r.game.map.tiles[f.anchor]);let instances=0,triangles=0;
    r.structureGroup.traverse(mesh=>{if(!mesh.isMesh||mesh.name==='terrain-roads'||mesh.name==='city-wall-rear')return;
     if(mesh.isInstancedMesh){for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);if(Math.hypot(matrix.elements[12]-p.x,matrix.elements[14]-p.y)<40)instances++;}}
     else{const a=mesh.geometry.attributes.position;if(!a)return;for(let i=0;i<a.count;i+=3){const x=(a.getX(i)+a.getX(i+1)+a.getX(i+2))/3,z=(a.getZ(i)+a.getZ(i+1)+a.getZ(i+2))/3;if(Math.hypot(x-p.x,z-p.y)<30)triangles++;}}
    });return {key:f.key,instances,triangles};
   };return fixtures.filter(f=>f.district).map(window.__genericStructureAt);
  },fixtures);
  const bath=fixtures.find(f=>f.key==='roman_bath');await page.evaluate(id=>{const r=window.__civ.renderer;r.targetCam=null;r.cam=r.position(r.game.map.tiles[id]);r.zoom=2.3;r.dirty=true;r.render();},bath.anchor);await page.screenshot({path:path.join(out,'bath-intact.png')});
  await page.evaluate(()=>{const r=window.__civ.renderer;r.targetCam=null;r.cam=r.position(r.game.map.tiles[22*r.game.map.width+25]);r.zoom=.5;r.dirty=true;r.render();});
  assert(metrics.districtGeometry.every(f=>f.instances===0&&f.triangles===0),'Generic geometry remains under unique district art: '+JSON.stringify(metrics.districtGeometry.filter(f=>f.instances||f.triangles)));checks.push('All unique district attachments suppress generic instanced models and facility atlas geometry beneath their dedicated artwork');
  assert.equal(barracksRequests.length,0,'Unique barracks must not request the generic barracks painting');
  metrics.replacements=await page.evaluate(async fixtures=>{
   const r=window.__civ.renderer,saved=r.game,bath=fixtures.find(f=>f.key==='roman_bath'),college=fixtures.find(f=>f.key==='jiphyeonjeon'),result={};
   const legacy=structuredClone(saved),city=legacy.cities.find(c=>c.id===bath.city),tile=legacy.map.tiles[bath.anchor];tile.district.item='aqueduct';city.districts.find(d=>d.tile===bath.anchor).item='aqueduct';
   r.setState(legacy);window.__structureDraws=[];r.dirty=true;r.render();const p=r.screen(tile),draws=window.__structureDraws.filter(d=>d.file.includes('/roman_bath.'));result.canonicalBath={draws:draws.length,correct:draws.length>0&&draws.every(d=>Math.abs(d.x+d.width/2-p.x)<1.5),...window.__genericStructureAt(bath)};
   const upgraded=structuredClone(saved);upgraded.cities.find(c=>c.id===college.city).buildings.push('lab');upgraded.map.tiles[college.anchor].district.stage='lab';r.setState(upgraded);result.upgradedUnique=window.__genericStructureAt(college);
   const controls=structuredClone(saved);
   for(const fixture of [bath,college]){
    const c=controls.cities.find(c=>c.id===fixture.city),district=controls.map.tiles[fixture.anchor].district;
    c.buildings=c.buildings.filter(key=>key!==fixture.key);
    if(fixture===bath){
     district.item=district.stage='aqueduct';c.districts.find(d=>d.tile===fixture.anchor).item='aqueduct';
    }else{c.buildings.push('lab');district.stage='lab';}
   }
   // Aqueducts now use a separate encounter sprite below the GLB threshold.
   // A normal state poll may replace the injected controls while the image
   // decodes. Measure both controls in the same synchronous rendered frame.
   const showControls=()=>{r.setState(controls);r.dirty=true;r.render();};
   showControls();
   const deadline=performance.now()+10000;
   while(!r.encounterArtReady?.aqueduct&&performance.now()<deadline)await new Promise(requestAnimationFrame);
   showControls();
   const aqueduct=r.worldSprites.entries.get(`static:0:encounter:${bath.anchor}`);
   result.controls={aqueduct:!!aqueduct?.mesh.visible,lab:window.__genericStructureAt(college)};
   r.setState(saved);
   // Simulate an in-flight atlas, not a second load replacing the decoded texture.
   r.modernizationLoading=true;r.facilityReady=r.modernizationReady=false;
   try{
    r.buildStructures();
    result.withoutAtlases=fixtures.filter(f=>f.district).map(window.__genericStructureAt);
   }finally{
    r.modernizationLoading=false;r.facilityReady=r.modernizationReady=true;r.buildStructures();r.dirty=true;r.render();
   }
   return result;
  },fixtures);
  const {canonicalBath,upgradedUnique,controls,withoutAtlases}=metrics.replacements;
  assert(canonicalBath.correct&&canonicalBath.instances===0&&canonicalBath.triangles===0,JSON.stringify(canonicalBath));
  assert(upgradedUnique.instances===0&&upgradedUnique.triangles===0);
  assert(controls.aqueduct&&controls.lab.instances+controls.lab.triangles>0,JSON.stringify(controls));
  assert(withoutAtlases.every(f=>f.instances===0&&f.triangles===0));
  checks.push('Canonical aqueduct saves, higher atlas tiers and unloaded atlases keep one unique skin; ordinary aqueduct/lab art remains visible and generic barracks artwork is not requested');
  for(const city of g.cities)city.hp=80;revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});metrics.damaged=await inspect(1,'damaged');checks.push('Actual projected city damage selects every battle-damaged sheet state, including district structures');
  for(const city of g.cities){city.hp=0;city.walls=0;}for(const f of fixtures)if(f.district)g.map.tiles[f.anchor].pillaged=true;revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});metrics.ruins=await inspect(2,'ruins');checks.push('Destroyed city structures and pillaged districts select all 25 authored ruin states');
  const base=await page.evaluate(async()=>{window.__civ.renderer.menuOpen=true;const {MapRenderer}=await import('/map.js'),canvas=document.createElement('canvas'),mini=document.createElement('canvas');canvas.style.cssText='position:fixed;inset:0;width:1600px;height:1100px';document.body.append(canvas);const r=new MapRenderer(canvas,mini,()=>{},()=>{});r.menuOpen=true;r.reduced=true;r.setState(window.__civ.game);r.focus(r.game.map.tiles[22*r.game.map.width+25],.5);window.__baseStructureRenderer=r;window.__structureDraws=[];r.render();return true;});assert(base);
  metrics.base2D=await page.evaluate(fixtures=>{const r=window.__baseStructureRenderer;return fixtures.map(f=>{const p=r.screen(r.game.map.tiles[f.anchor]);return {key:f.key,screen:p,correct:window.__structureDraws.some(d=>(d.file.includes('/'+f.key+'.')||d.file.includes('/'+f.key+'-'))&&d.state===2&&Math.abs(d.x+d.width/2-p.x)<1.5)};});},fixtures);assert(metrics.base2D.every(r=>r.correct),JSON.stringify({failed:metrics.base2D.filter(r=>!r.correct),draws:await page.evaluate(()=>window.__structureDraws)}));await page.screenshot({path:path.join(out,'structures-map-2d.png')});checks.push('The retained actual 2D renderer draws every ruin at the same authoritative attachment');
  await page.evaluate(()=>window.__baseStructureRenderer.canvas.remove());
  const guardPage=await browser.newPage();const requests=[];guardPage.on('request',r=>{if(r.url().includes('/assets/leader-rework/'))requests.push(r.url());});await guardPage.goto('http://127.0.0.1:'+server.address().port+'/unique-structures.js');
  const guards=await guardPage.evaluate(async keys=>{
   const m=await import('/unique-structures.js'),ctx=document.createElement('canvas').getContext('2d');
   const tile={id:0,visible:false,district:{item:'campus',city:1}},city={tile:0,id:1,buildings:['jiphyeonjeon']};
   const r={zoom:1,screen:()=>({x:100,y:100}),game:{map:{tiles:[tile]},cities:[city]}};
   for(const key of keys){
    if(m.drawUniqueStructure(r,ctx,key,{hidden:true})||m.drawUniqueCityStructures(r,ctx,{tile:0,remembered:true,buildings:[key]})||
       m.drawUniqueDistrictStructure(r,ctx,{...tile,hidden:true,district:{...tile.district,stage:key}}))throw Error('Fog draws '+key);
   }
   // A remembered district may use its recorded stage, but not current city data.
   return !m.uniqueDistrictKey(tile,city)&&m.uniqueDistrictKey({...tile,district:{...tile.district,stage:'jiphyeonjeon'}},city)==='jiphyeonjeon';
  },keys);assert(guards);assert.equal(requests.length,0);await guardPage.close();checks.push('Hidden structures request no art and district memory uses only previously observed stages');
  assert.deepEqual(errors,[]);const files=['src/rules.mjs','src/engine.mjs','src/unique-content.mjs','web/map.js','web/map3d.js','web/unique-structures.js','scripts/leader-structure-map-check.cjs'];const sources=Object.fromEntries(files.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));fs.writeFileSync(path.join(out,'structure-map.json'),JSON.stringify({passed:true,checks,metrics,errors,sources,activeSaveWritten:false,gameLaunched:false,scope:'Disposable observer rendering fixtures; no claim about leader eligibility, combat resolution or completed matches.'},null,2));checks.forEach(check=>console.log('PASS '+check));
 }finally{sim.dispose();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
