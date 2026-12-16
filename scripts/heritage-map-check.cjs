// Verify authored structures through the actual 2D and 3D renderers.
const {chromium}=require('./browser-runtime.cjs').load('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,process.env.HCX_CHECK_OUTPUT||'output/wonder-lifecycle-ai-20261016');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),R=await import(pathToFileURL(path.join(root,'src/rules.mjs'))),U=await import(pathToFileURL(path.join(root,'src/unique-content.mjs'))),{RealtimeSimulation}=await import(pathToFileURL(path.join(root,'src/realtime.mjs')));
 const keys=Object.keys(R.WONDERS),g=E.createGame({seed:'LEADER-STRUCTURE-MAP',players:2,size:'huge',barbarians:false,naturalWondersEnabled:false});
 g.units=[];g.cityStates.states=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,river:false,riverEdges:[],resource:null,improvement:null,district:null,cityId:null,owner:null,territoryCity:null,cityState:null,cityStateTerritory:null,village:false,ruin:false});
 const fixtures=[];
 for(const [i,key]of keys.entries()){
  const t=g.map.tiles[(8+Math.floor(i/8)*6)*g.map.width+10+i%8*6],city=E.foundCity(g,g.players[0],E.addUnit(g,0,'settler',t.id));city.buildings=[key];city.hp=200;city.walls=120;
  const tile=g.map.tiles[t.id+2];if(key==='machu_picchu')tile.terrain='mountain';tile.owner=0;tile.territoryCity=city.id;tile.district={item:key,city:city.id,kind:'wonder'};g.wonders[key]={item:key,owner:0,city:city.id,tile:tile.id,birthGranted:true};fixtures.push({key,city:city.id,anchor:tile.id,district:true});
 }
 g.units=[];E.refreshVisibility(g);g.players.forEach(p=>p.manual=true);const sim=new RealtimeSimulation(g);let revision=1;
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,name=route==='/'?'/index.html':decodeURIComponent(route);let file=path.resolve(root,'web','.'+name);if(!fs.existsSync(file))file=path.resolve(root,'src','.'+name);if(!['web','src'].some(dir=>file.startsWith(path.join(root,dir)+path.sep))||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;const errors=[],checks=[],metrics={fixtures};
 try{
  browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable()});const page=await browser.newPage({viewport:{width:1600,height:1100}});page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.__structureDraws=[];
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(image?.src?.includes('/assets/wonders/')&&args.length===8){
     window.__structureDraws.push({file:new URL(image.src).pathname,state:Math.round(args[0]/(image.naturalWidth/3)),x:args[4],y:args[5],width:args[6],height:args[7]});
    }else if(image instanceof HTMLCanvasElement&&image.width===image.height&&args.length===4){
     window.__structureDraws.push({file:'',foundation:true,x:args[0]+args[2]/2,y:args[1]+args[3]/2,size:args[2]});
    }
    if(window.__structureDraws.length>3000)window.__structureDraws.splice(0,1000);
    return draw.call(this,image,...args);
   };
   window.__foundationAt=(r,id)=>{
    const p=r.screen(r.game.map.tiles[id]);
    return window.__structureDraws.some(d=>d.foundation&&Math.abs(d.size-64*1.19*r.zoom)<.01&&Math.abs(d.x-p.x)<1.5&&Math.abs(d.y-3*r.zoom-p.y)<1.5);
   };
  });
  await page.route('**/api/**',async route=>{const url=new URL(route.request().url());let result;if(url.pathname==='/api/state')result={game:E.snapshot(g,-1,{manualOptionsOnly:true}),session:{...sim.state(),revision,busy:false}};else if(url.pathname==='/api/drivers')result={drivers:R.CIVS.map(c=>({file:c.file,status:'ready'}))};else if(url.pathname==='/api/saves')result={entries:[],files:[]};else result={ok:true};await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});});
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__civ?.menuShown);await page.locator('#menu-continue').click();await page.waitForFunction(()=>window.__civ.renderer?.camera);await page.keyboard.press('Tab');
  await page.evaluate(()=>{
   const r=window.__civ.renderer;
   r.reduced=true;r.targetCam=null;r.zoom=.5;r.cam=r.position(r.game.map.tiles[32*r.game.map.width+33]);
   // Trace the atlas frame itself rather than the Colosseum's relit canvas.
   r.mapSurfaceLight=r.structureLightingTrial=r.colosseumFacadeTrial=false;
   r.dirty=true;
  });
  async function inspect(state,label){
   try{await page.waitForFunction(({keys,state})=>keys.every(key=>window.__structureDraws.some(d=>d.file.includes('/'+key+'.')&&d.state===state)),{keys,state},{timeout:90000});}
   catch(error){
    await page.screenshot({path:path.join(out,'wonders-map-failure.png')});
    console.log(label,'missing draws',await page.evaluate(keys=>keys.filter(k=>!window.__structureDraws.some(d=>d.file.includes('/'+k+'.'))),keys),errors);
    throw error;
   }
   const result=await page.evaluate(({fixtures,state})=>{const r=window.__civ.renderer;return fixtures.map(f=>{const p=r.screen(r.game.map.tiles[f.anchor]),draws=window.__structureDraws.filter(d=>(d.file.includes('/'+f.key+'.')||d.file.includes('/'+f.key+'-'))&&d.state===state),correct=draws.some(d=>Math.abs(d.x+d.width/2-p.x)<1.5&&Math.abs(d.y+d.height-6*r.zoom-p.y)<1.5);return {key:f.key,correct,count:draws.length};});},{fixtures,state});assert(result.every(r=>r.correct),JSON.stringify(result.filter(r=>!r.correct)));await page.screenshot({path:path.join(out,'wonders-map-'+label+'.png')});return result;
  }
  for(const f of fixtures){delete g.wonders[f.key];const city=g.cities.find(c=>c.id===f.city);g.map.tiles[f.anchor].district=null;city.production={item:f.key,tile:f.anchor,cost:100,progress:0};}
  revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});
  // At strategic zoom the survey uses an earthworks stamp, not a slice of the final artwork.
  await page.waitForFunction(fixtures=>fixtures.every(f=>window.__civ.game.map.tiles[f.anchor].construction?.stage==='started'&&window.__foundationAt(window.__civ.renderer,f.anchor)),fixtures);
  metrics.started=fixtures.map(f=>f.anchor);
  await page.screenshot({path:path.join(out,'wonders-map-started.png')});
  for(const city of g.cities)city.production.progress=50;revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});
  await page.waitForFunction(fixtures=>fixtures.every(f=>window.__civ.game.map.tiles[f.anchor].construction?.stage==='building'),fixtures);metrics.building=await inspect(0,'building');
  for(const f of fixtures){g.cities.find(c=>c.id===f.city).production=null;g.map.tiles[f.anchor].district={item:f.key,city:f.city,kind:'wonder'};g.wonders[f.key]={item:f.key,tile:f.anchor,city:f.city,owner:0,birthGranted:true};}
  revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});
  metrics.intact=await inspect(0,'complete');checks.push(`All ${keys.length} visible construction sites show started, building and completed lifecycle projections through the real renderer`);checks.push('All catalogue structures load lazily on demand and draw at their actual city or district anchor in the real 3D overlay');
  for(const city of g.cities)city.hp=80;revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});metrics.damaged=await inspect(0,'survives-city-damage');checks.push('All completed wonders retain the completed frame when their host cities are damaged');
  for(const city of g.cities){city.hp=0;city.walls=0;}for(const f of fixtures)if(f.district)g.map.tiles[f.anchor].pillaged=true;revision++;await page.evaluate(()=>{window.__structureDraws=[];return window.__civ.refresh();});metrics.ruins=await inspect(0,'survives-legacy-damage');checks.push('Destroyed host defenses and obsolete pillage flags cannot select ruined wonder frames');
  const base=await page.evaluate(async()=>{window.__civ.renderer.menuOpen=true;const {MapRenderer}=await import('/map.js'),canvas=document.createElement('canvas'),mini=document.createElement('canvas');canvas.style.cssText='position:fixed;inset:0;width:1600px;height:1100px';document.body.append(canvas);const r=new MapRenderer(canvas,mini,()=>{},()=>{});r.menuOpen=true;r.reduced=true;r.setState(window.__civ.game);r.targetCam=null;r.cam=r.position(r.game.map.tiles[32*r.game.map.width+33]);r.zoom=.5;window.__baseStructureRenderer=r;window.__structureDraws=[];r.render();return true;});assert(base);
  metrics.base2D=await page.evaluate(fixtures=>{const r=window.__baseStructureRenderer;return fixtures.map(f=>{const p=r.screen(r.game.map.tiles[f.anchor]);return {key:f.key,screen:p,correct:window.__structureDraws.some(d=>(d.file.includes('/'+f.key+'.')||d.file.includes('/'+f.key+'-'))&&d.state===0&&Math.abs(d.x+d.width/2-p.x)<1.5)};});},fixtures);assert(metrics.base2D.every(r=>r.correct),JSON.stringify({failed:metrics.base2D.filter(r=>!r.correct),draws:await page.evaluate(()=>window.__structureDraws)}));await page.screenshot({path:path.join(out,'wonders-map-2d.png')});checks.push('The actual 2D renderer also keeps all completed wonders intact at their authoritative attachment');
  metrics.base2DConstruction={};
  for(const phase of ['started','building']){
   const seen=await page.evaluate(({fixtures,phase})=>{
    const r=window.__baseStructureRenderer,game=structuredClone(window.__civ.game);
    for(const f of fixtures){game.map.tiles[f.anchor].district=null;game.map.tiles[f.anchor].construction={kind:'wonder',item:f.key,city:f.city,stage:phase};}
    r.setState(game);window.__structureDraws=[];r.render();
    return fixtures.every(f=>window.__foundationAt(r,f.anchor)&&(phase==='started'||window.__structureDraws.some(d=>d.file.includes('/'+f.key+'.')&&d.state===0)));
   },{fixtures,phase});
   assert(seen,'2D '+phase);metrics.base2DConstruction[phase]=seen;
   await page.screenshot({path:path.join(out,'wonders-map-2d-'+phase+'.png')});
  }
  checks.push(`All ${keys.length} sites also render both unfinished construction phases through the actual 2D map`);
  await page.evaluate(()=>window.__baseStructureRenderer.canvas.remove());
  const guardPage=await browser.newPage();const requests=[];guardPage.on('request',r=>{if(r.url().includes('/assets/wonders/'))requests.push(r.url());});await guardPage.goto('http://127.0.0.1:'+server.address().port+'/unique-structures.js');
  const guards=await guardPage.evaluate(async keys=>{
   const m=await import('/unique-structures.js'),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),r={zoom:1,screen:()=>({x:100,y:100}),game:{map:{tiles:[]},cities:[]}};
   for(const item of keys){
    const site={kind:'wonder',item,city:1};
    if(m.drawWorldWonder(r,ctx,{hidden:true,district:site}))throw Error('Hidden wonder '+item);
    for(const stage of ['started','building'])for(const props of [{hidden:true},{visible:false}]){
     if(m.drawWorldWonder(r,ctx,{...props,construction:{...site,stage}}))throw Error('Fog draws '+item);
    }
   }
   return true;
  },keys);
  assert(guards);assert.equal(requests.length,0);await guardPage.close();checks.push('No asset requests for unexplored wonders or construction outside current vision');
  const gallery=await browser.newPage({viewport:{width:1200,height:900}});await gallery.goto('http://127.0.0.1:'+server.address().port+'/unique-structures.js');
  await gallery.setContent('<style>body{margin:24px;background:#e9dfc7;color:#3e3526;font:17px Georgia,serif}h1{font-size:23px;font-weight:400}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0;border-bottom:1px solid #b29b6c}canvas{display:block;width:100%;height:210px}figcaption{padding:8px 0}</style><h1>奇观施工阶段 · 开始修建 → 修建中 → 完成</h1><div class="grid"></div>');
  metrics.preview=await gallery.evaluate(async()=>{const m=await import('/unique-structures.js'),result=[];for(const [key,name]of [['pyramids','金字塔'],['eiffel','埃菲尔铁塔'],['mount_rushmore','总统山']]){const hashes=[];for(const [stage,label]of [['started','开始修建'],['building','修建中'],['complete','完成']]){const figure=document.createElement('figure'),canvas=document.createElement('canvas');canvas.width=360;canvas.height=210;figure.append(canvas);const caption=document.createElement('figcaption');caption.textContent=name+' · '+label;figure.append(caption);document.querySelector('.grid').append(figure);const ctx=canvas.getContext('2d'),tile={visible:true,...(stage==='complete'?{district:{kind:'wonder',item:key}}:{construction:{kind:'wonder',item:key,stage}})},renderer={zoom:2.7,screen:()=>({x:180,y:180}),game:{cities:[]}};let ready=false;for(let attempt=0;attempt<200;attempt++){if(m.drawWorldWonder(renderer,ctx,tile)){ready=true;break;}await new Promise(r=>setTimeout(r,30));}if(!ready)throw Error('Preview image unavailable '+key);hashes.push(canvas.toDataURL());}if(new Set(hashes).size!==3)throw Error('Indistinguishable construction phases '+key);result.push({key,distinctPhases:3});}return result;});
  await gallery.screenshot({path:path.join(out,'construction-preview.png')});
  const projection=E.snapshot(g,-1,{manualOptionsOnly:true});metrics.archiveStates=await gallery.evaluate(async({projection,key,fixture})=>{const {mountHeritage}=await import('/heritage-panel.js');const root=document.createElement('div');root.style.cssText='height:700px;width:1100px';document.body.append(root);const found=projection.wonders[key],labels=[];for(const phase of ['started','building','complete']){const game=structuredClone(projection),tile=game.map.tiles[fixture.anchor];if(phase!=='complete'){delete game.wonders[key];tile.district=null;tile.construction={kind:'wonder',item:key,city:fixture.city,stage:phase};}mountHeritage(root,game,game.players[0],{kind:'wonders'});const label=root.querySelector('.heritage-status').textContent;if(root.querySelector('.heritage-repair'))throw Error('Obsolete repair button');labels.push(label);}root.remove();if(labels[0]!=='开始修建'||labels[1]!=='修建中'||!labels[2].includes('已完成'))throw Error('Archive phases '+labels.join(','));return labels;},{projection,key:keys[0],fixture:fixtures[0]});await gallery.close();checks.push('Representative artwork has three visibly distinct construction phases and archive labels expose the same stages without repair actions');
  assert.deepEqual(errors,[]);const files=['src/rules.mjs','src/engine.mjs','src/unique-content.mjs','web/map.js','web/map3d.js','web/unique-structures.js','scripts/leader-structure-map-check.cjs'];const sources=Object.fromEntries(files.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));fs.writeFileSync(path.join(out,'wonder-map.json'),JSON.stringify({passed:true,checks,metrics,errors,sources,activeSaveWritten:false,gameLaunched:false,scope:'Disposable observer rendering fixtures; no claim about leader eligibility, combat resolution or completed matches.'},null,2));checks.forEach(check=>console.log('PASS '+check));
 }finally{sim.dispose();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
