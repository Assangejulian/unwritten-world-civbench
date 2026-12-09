// Civ6 parity pass (2026-12-09), isolated real-browser check with an in-memory turn world (never the live save):
// 1. the parchment fog never veils currently visible land while the camera eases between far tiles;
// 2. a locked tech plans its path from the detail panel and the tree numbers the queued steps;
// 3. the city workshop queues and removes production orders.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const runtime=require('./browser-runtime.cjs'),{chromium}=runtime.load('playwright');
// --before serves the pre-change web files from output/civ6-parity-20261209/pre/web first (the fog check must fail there).
const root=path.resolve(__dirname,'..'),before=process.argv.includes('--before'),out=path.join(root,process.env.HCX_CHECK_OUTPUT||'output/civ6-parity-20261209/ui-check');
fs.mkdirSync(out,{recursive:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.woff2':'font/woff2'};
const checks=[],errors=[];const pass=(name,data)=>{checks.push({name,data});console.log('PASS '+name+(data?' '+JSON.stringify(data):''));};
(async()=>{
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),{GameSimulation}=await import(pathToFileURL(path.join(root,'src/turns.mjs'))),{playerTasks}=await import(pathToFileURL(path.join(root,'src/player-tasks.mjs')));
 const g=E.createGame({seed:'CIV6-PARITY-UI',players:2,size:'small',playMode:'turns',barbarians:false});const p=g.players[0];p.manual=true;
 E.foundCity(g,p,g.units.find(u=>u.owner===0&&u.type==='settler'));
 // A wide remembered region plus a second visible pocket far from the capital.
 const home=g.map.tiles[g.cities.find(c=>c.owner===0).tile];
 for(const t of g.map.tiles)if(Math.abs(t.row-home.row)<=9)p.explored.push(t.id);
 const far=g.map.tiles.filter(t=>Math.abs(t.row-home.row)<=6&&t.terrain!=='ocean'&&t.terrain!=='mountain'&&!g.units.some(u=>u.tile===t.id)).sort((a,b)=>Math.abs(b.col-home.col)-Math.abs(a.col-home.col)||a.id-b.id)[0];
 const scout=g.units.find(u=>u.owner===0&&u.type==='scout');scout.tile=far.id;delete scout.linkedUnit;
 p.explored=[...new Set(p.explored)];E.refreshVisibility(g);
 const sim=new GameSimulation(g,{execute:async()=>({orders:[],memory:null,ms:0,stderr:''}),prepareObservation:async()=>({player:{}}),onChange:()=>{}});let revision=1;
 const browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:process.env.CIV_UI_GPU==='1'?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:760}}),origin='http://civ6-parity.local';
 page.on('pageerror',e=>errors.push(e.stack||e.message));
 await page.addInitScript(()=>{localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex.audio.music','0');});
 await page.route(origin+'/**',async route=>{const u=new URL(route.request().url());let result;
  if(u.pathname==='/health')return route.fulfill({contentType:'application/json',body:JSON.stringify({app:'hex-civilizations'})});
  if(!u.pathname.startsWith('/api/')){const n=decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname),file=[...(before?[path.join(root,'output/civ6-parity-20261209/pre/web',n)]:[]),path.join(root,'web',n),path.join(root,'src',n)].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());return route.fulfill(file?{contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)}:{status:404,body:''});}
  try{
   const data=route.request().method()==='POST'?route.request().postDataJSON():{};
   if(u.pathname==='/api/state'){const view=Number(u.searchParams.get('view')??-1);result={game:E.snapshot(g,view,{manualOptionsOnly:true}),session:{...sim.state(view),revision,busy:false,world:1}};}
   else if(u.pathname==='/api/action'){sim.command(g.players[data.player],data.action);revision++;result={ok:true,queued:0,immediate:true};}
   else if(u.pathname==='/api/tasks'){const view=Number(u.searchParams.get('view'));result={game:g.id,revision,world:1,...playerTasks(g,view)};}
   else if(u.pathname==='/api/observation')result=E.observation(g,g.players[+(u.searchParams.get('player')||0)]);
   else if(u.pathname==='/api/saves')result={entries:[],files:[]};else if(u.pathname==='/api/drivers')result={drivers:[]};else result={ok:true};
   return route.fulfill({contentType:'application/json',body:JSON.stringify(result)});
  }catch(e){return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({error:e.message})});}
 });
 try{
  await page.goto(origin);await page.waitForFunction(()=>window.__civ?.menuShown,null,{timeout:60000});await page.locator('#menu-continue').click();
  await page.waitForFunction(()=>!window.__civ.menuShown&&window.__civ.renderer?.modelsReady&&window.__civ.renderer?.textureReady,null,{timeout:180000});
  await page.evaluate(()=>window.__civ.focusPlayer?.(0));await page.waitForTimeout(800);
  // 1. Camera transitions: sample the fog frame over every on-screen visible tile while the camera eases.
  const ends=await page.evaluate(([a,b])=>({a,b}),[home.id,far.id]);
  await page.evaluate(t=>{const i=window.__civ.renderer;i.targetCam=null;i.cam=i.position(window.__civ.game.map.tiles[t]);i.zoom=2.6;i.dirty=true;},ends.a);await page.waitForTimeout(900);
  const sample=()=>page.evaluate(()=>{const i=window.__civ.renderer,g=window.__civ.game,f=i.chartFog?.frame;if(!f||!f.width)return null;const ctx=f.getContext('2d');let veiled=0,n=0;for(const t of g.map.tiles){if(t.hidden||t.visible===false)continue;const s=i.screen(t);if(s.x<24||s.y<24||s.x>i.width-24||s.y>i.height-24)continue;n++;if(ctx.getImageData(Math.floor(s.x*f.width/i.width),Math.floor(s.y*f.height/i.height),1,1).data[3]>200)veiled++;}return {n,veiled,moving:!!i.targetCam};});
  const frames=[];
  for(const target of [ends.b,ends.a,ends.b]){await page.evaluate(t=>window.__civ.renderer.focus(t,2.6),target);for(let k=0;k<36;k++){await page.waitForTimeout(16);const s=await sample();if(s?.n)frames.push(s);}await page.waitForTimeout(500);}
  const bad=frames.filter(f=>f.veiled/f.n>.5);
  assert(frames.some(f=>f.moving),'camera transitions were sampled');assert.equal(bad.length,0,'fog veiled visible land during a camera transition: '+JSON.stringify(bad.slice(0,3)));
  pass('Fog never veils visible land while the camera eases between far tiles',{frames:frames.length,moving:frames.filter(f=>f.moving).length});
  // 2. Research path from the tech tree.
  await page.evaluate(()=>window.__hexUi.openModal('tech'));await page.waitForSelector('#b4-codex:not([hidden]) .b5-node');
  await page.locator('.b5-node[data-b4-item="currency"]').click();const plan=page.locator('.b5-btn.plan');await plan.waitFor();
  assert.match(await plan.innerText(),/规划研究路线 · 共 \d+ 项/);await plan.click();
  await page.waitForFunction(()=>window.__civ.game.players[0].researchQueue?.at(-1)==='currency',null,{timeout:15000});
  await page.waitForSelector('.b5-node .b5-plan');const queued=await page.evaluate(()=>window.__civ.game.players[0].researchQueue.length);
  assert.equal(await page.locator('.b5-node .b5-plan').count(),queued);
  await page.screenshot({path:path.join(out,'tree-path.png')});
  pass('A locked tech plans its path and the tree numbers each queued step',{queue:await page.evaluate(()=>window.__civ.game.players[0].researchQueue)});
  await page.keyboard.press('Escape');await page.waitForTimeout(300);
  // 3. Production queue through the city workshop.
  const city=g.cities.find(c=>c.owner===0).id;E.applyAction(g,p,{type:'produce',city,item:'warrior'});revision++;
  await page.evaluate(id=>window.__hexUi.openWorkshop(id,'production'),city);await page.waitForSelector('.cw-row');
  await page.locator('.cw-row:not(.current):not(.blocked)').first().click();await page.locator('.cw-enqueue').click();
  await page.waitForFunction(()=>window.__civ.game.cities.find(c=>c.owner===0).productionQueue?.items.length===1,null,{timeout:15000});await page.waitForSelector('.cw-queue li');
  await page.screenshot({path:path.join(out,'workshop-queue.png')});
  await page.locator('[data-cw-dequeue="0"]').click();await page.waitForFunction(()=>!window.__civ.game.cities.find(c=>c.owner===0).productionQueue,null,{timeout:15000});
  pass('The city workshop queues and removes production orders');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({passed:true,checks},null,1));console.log(JSON.stringify({passed:true,checks:checks.length}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);if(errors.length)console.error(errors);process.exit(1);});
