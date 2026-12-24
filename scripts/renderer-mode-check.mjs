// Exercise the production UI against an isolated world. Never start the save-backed server.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {addUnit,snapshot} from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {field} from './imperial-fixture.mjs';
import browserRuntime from './browser-runtime.cjs';

const {g,p,tile,home}=field();
home.buildings.push('walls');home.walls=100;
tile(7,6).hill=true;tile(8,5).terrain='coast';tile(7,5).terrain='ocean';
const village=tile(5,4),wonder=tile(4,4);
village.village=true;wonder.district={kind:'wonder',item:'colosseum',city:home.id};
addUnit(g,p.id,'galley',tile(8,5).id);
addUnit(g,p.id,'builder',tile(5,6).id);
addUnit(g,p.id,'trader',tile(9,7).id);
g.settings.playMode='turns';g.settings.nativeTurns=true;
for(const actor of g.players)actor.manual=false;
const scout=addUnit(g,p.id,'scout',tile(8,7).id);
const simulation=new GameSimulation(g,{preserveTurnMode:true});
const web=resolve(import.meta.dirname,'../web'),src=resolve(import.meta.dirname,'../src');
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const mutations=[];
let pauseRequests=0,fullRequests=0;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1'),path=decodeURIComponent(url.pathname);
    const json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
    if(path==='/health')return json({app:'hex-civilizations',features:{}});
    if(path==='/api/state'){
      const view=Number(url.searchParams.get('view')??-1);
      const session={...simulation.state(view),revision:1,world:'renderer-test',busy:false,controllers:[],rate:1};
      if(url.searchParams.get('since')==='1')return json({unchanged:true,session});
      fullRequests++;
      return json({game:snapshot(g,view,{manualOptionsOnly:true,isolateWorld:true}),session});
    }
    if(path.startsWith('/api/')){
      if(path==='/api/pause'){pauseRequests++;await new Promise(resolve=>setTimeout(resolve,100));}
      if(req.method==='POST'&&path!=='/api/pause')mutations.push(path);
      return json({drivers:[],files:[]});
    }
    const rel=path==='/'?'/index.html':path,home=extname(rel)==='.mjs'?src:web,file=resolve(home,'.'+rel);
    if(!file.startsWith(home+sep)){res.writeHead(403);res.end();return;}
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await browserRuntime.load('playwright').chromium.launch({headless:true,executablePath:browserRuntime.chromiumExecutable(),
    args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1220,height:820},reducedMotion:'no-preference'});
  const errors=[],three=[],sprites=[],models=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,550));});
  page.on('request',r=>{
    const path=new URL(r.url()).pathname;
    if(/\/(map3d|three[./])/.test(path))three.push(path);
    if(/\.(?:glb|gltf)$/i.test(path))models.push(path);
    if(/\/(map2d\.js|unit-atlas\.png)$/.test(path))sprites.push(path);
  });
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;window.__glCalls=0;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind.includes('webgl'))window.__glCalls++;
      return get.call(this,kind,...args);
    };
  });
  const boot=()=>page.waitForFunction(()=>window.__appBooted&&window.__civ?.game?.visuals?.view===-1);
  async function choose(mode){
    await page.locator('#menu-settings').click();
    await page.locator('#settings-'+mode+'-mode').evaluate(el=>el.click());
    await page.waitForFunction(mode=>window.__civ.renderer.mode===mode,mode);
    assert.equal(await page.evaluate(()=>localStorage.getItem('hex-civilizations-renderer')),mode);
    assert.equal(await page.locator('#settings-3d').isVisible(),true);
    assert.equal(await page.locator('#settings-fx-detail').evaluate(input=>input.closest('label').hidden),mode==='2d');
    await page.locator('#close-modal').click();
    assert.equal(await page.locator('#terrain-3d').count(),0);
  }
  async function resume(mode){
    await page.locator('#menu-continue').click();
    await page.waitForFunction(()=>!window.__civ.menuShown||!document.querySelector('#menu-continue').disabled);
    if(await page.evaluate(()=>window.__civ.menuShown))throw Error(await page.locator('body').innerText().then(s=>s.slice(-200)));
    await page.waitForFunction(mode=>{
      const {renderer:r,menuShown}=window.__civ;
      return !menuShown&&r.mode===mode&&!!r.game&&r.time>0;
    },mode,{timeout:45000});
    assert.equal(await page.locator('#terrain-3d').count(),1);
    const handle=page.locator('[data-b-maptools]');
    await handle.waitFor({state:'visible'});
    // The same toolbar persists across renderer changes.
    if(await page.locator('#toggle-map-fx').isVisible())await handle.click();
    assert.equal(await page.locator('#toggle-map-fx').isVisible(),false);
    await handle.click();
    assert.equal(await page.locator('#toggle-map-fx').isVisible(),true);
    assert.equal(await page.locator('#north-map').isVisible(),true);
    assert(await page.evaluate(mode=>{
      const r=window.__civ.renderer;
      return !!r.gpu&&r.painted===(mode==='2d')&&r.zoomLimit===5.2&&!!r.terrainGroup.children.length&&!!r.waterTexture;
    },mode));
  }
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
  await boot();
  assert.equal(await page.evaluate(()=>window.__civ.renderer.mode),'3d');
  assert.deepEqual(three,[]);assert.deepEqual(sprites,[]);
  await choose('2d');await resume('2d');
  const elevations=()=>page.evaluate(()=>window.__civ.game.map.tiles.map(t=>window.__civ.renderer.heightAt(t)));
  const terrain=await elevations();
  await page.waitForFunction(keys=>{
    const r=window.__civ.renderer;
    const visible=new Set([...r.worldSprites.entries.values()].filter(e=>e.mesh.visible).map(e=>e.key));
    return r.waterReady&&r.modernizationReady&&keys.every(key=>visible.has(key));
  },['city:'+home.id,'encounter:'+village.id,'tile:'+wonder.id]);
  await page.evaluate(id=>{
    const r=window.__civ.renderer;
    r.cam=r.position(r.game.map.tiles[r.unitsById.get(id).tile]);r.zoom=1.4;r.targetCam=null;
    r.showGrid=true;r.showUnitNames=true;r.showYields=true;r.dirty=true;
  },scout.id);
  await page.waitForFunction(id=>{
    const r=window.__civ.renderer;
    const p=r.screen(r.game.map.tiles[r.unitsById.get(id).tile]);
    const drawn=new Set(r.unitHits.filter(h=>h.art?.frame.canvas&&!h.model).map(h=>h.unit.type));
    return ['builder','galley','trader'].every(type=>drawn.has(type))&&r.unitHits.some(h=>h.unit.id===id&&h.art?.frame.painted&&
      Math.abs(p.x-h.ground.x)<1&&Math.abs(p.y-h.ground.y)<1);
  },scout.id);
  assert(await page.evaluate(()=>window.__glCalls>0));
  assert(three.some(path=>path.endsWith('/map3d.js')));
  assert.deepEqual(models,[]);
  assert(sprites.includes('/map2d.js')&&sprites.includes('/assets/unit-atlas.png'));
  await page.evaluate(()=>{
    const r=window.__civ.renderer,fx=r.mapFx,prior=fx.daylight;
    try{
      fx.daylight=2;r.sky.update(r);r.sky.portLights(r);
      if(!r.sky.state.value.y||!r.groundMaterial.userData.portCount.value)throw Error('Missing painted city lights at night');
    }finally{fx.daylight=prior;r.sky.update(r);}
  });
  const {x,y}=await page.evaluate(id=>{
    const r=window.__civ.renderer,h=r.unitHits.find(h=>h.unit.id===id&&h.kind==='sprite');
    if(h.model||!h.art?.frame.painted||r.riverlands||r.civilians.companies.live.size)throw Error('Unexpected 3D unit');
    if(r.pick(h.ground.x,h.ground.y)?.id!==h.unit.tile)throw Error('Terrain picking failed');
    const x=h.art.anchor.x;
    for(let i=.5;i>.05;i-=.05){
      const y=h.art.anchor.y-h.art.size*i;
      if(r.hitUnit(x,y)?.id===id)return {x,y};
    }
    throw Error('Painted unit picking failed');
  },scout.id);
  await page.mouse.click(x,y,{button:'right'});
  await page.waitForFunction(id=>window.__civ.selection?.id===id,scout.id);
  const exerciseWheel=()=>page.evaluate(()=>{
    const r=window.__civ.renderer,before=r.zoom;
    r.canvas.dispatchEvent(new WheelEvent('wheel',{clientX:r.width/2,clientY:r.height/2,deltaY:-60,cancelable:true}));
    return r.zoom/before;
  });
  assert(Math.abs(await exerciseWheel()-Math.exp(.072))<1e-6);
  console.log('PASS WebGL terrain with painted city and unit, depth picking, zoom and no GLB requests');
  const pivot=await page.evaluate(()=>({...window.__civ.renderer.cam}));
  await page.mouse.move(632,384);
  await page.mouse.down({button:'middle'});
  await page.mouse.move(817,438,{steps:3});
  await page.mouse.up({button:'middle'});
  await page.waitForFunction(()=>window.__civ.renderer.viewAngle.yaw>.95);
  const rotated=await page.evaluate(id=>{
    const r=window.__civ.renderer,view=r.viewAngle;
    r.render();
    if(!r.camera.isPerspectiveCamera||view.pitch<=32)throw Error('Missing tilt');
    const center=r.game.map.tiles[r.unitsById.get(id).tile],anchor=r.screen(center);
    if(r.pick(anchor.x,anchor.y)?.id!==center.id)throw Error('Rotated tile pick');
    const test=(x,z,h)=>{
      const screen=r.project(x,z,h),ndc=r.camera.position.clone().set(x,h,z).project(r.camera);
      if(Math.hypot(screen.x-r.width*(1+ndc.x)/2,screen.y-r.height*(1-ndc.y)/2)>1e-5)throw Error('Overlay drift');
      const world=r.world(screen.x,screen.y,h);
      if(Math.hypot(world.x-x,world.y-z)>1e-5)throw Error('Ground inverse');
    };
    for(const h of [0,25,68])test(r.cam.x+80,r.cam.y-125,h);
    const {c,s}=view;
    const scaleAt=d=>{
      const x=r.cam.x+d*s,z=r.cam.y+d*c,a=r.project(x,z),b=r.project(x+10*c,z-10*s);
      return Math.hypot(b.x-a.x,b.y-a.y);
    };
    if(scaleAt(160)<=scaleAt(-160))throw Error('Expected perspective foreshortening');
    return {cam:r.cam,id:window.__civ.selection?.id};
  },scout.id);
  assert.deepEqual(rotated,{cam:pivot,id:scout.id});
  await page.keyboard.press('0');
  await page.waitForFunction(()=>window.__civ.renderer.viewAngle.yaw===0);
  console.log('PASS orbit, pitch, perspective, picking, north reset and selection preservation');
  const playback=await page.evaluate(async id=>{
    const r=window.__civ.renderer,u=r.unitsById.get(id),c=document.createElement('canvas').getContext('2d');
    const labels=[],actions=[];
    c.fillText=s=>labels.push(s);
    await r.unitSprites.painted.prepareDeath(u.type);
    const pose=r.unitPose(u),original=r.unitPose,effects=r.effectsByUnit;
    const path=[u.tile,u.tile+1,u.tile+2];
    try{
      for(const kind of ['idle','move','attack','work','death']){
        const event={actor:u,kind,target:{tile:path[1]},started:r.actionTime-.3,duration:1};
        r.effectsByUnit=new Map([[id,[event]]]);
        r.unitPose=()=>({...pose,stage:kind==='move'?'move':'idle',weight:kind==='move'?1:0});
        const painted=r.drawUnits(c,u.tile,[u],kind==='death'?event:null,0);
        if(painted?.meta?.art?.frame?.painted)actions.push(painted.meta.pose.action);
        if(kind==='death'&&painted?.source)actions.push(kind);
      }
      r.setMovementReplay({path,progress:1,type:u.type});
      r.drawMovementReplay(c);
      return {actions,labels};
    }finally{
      r.unitPose=original;r.effectsByUnit=effects;r.setMovementReplay(null);
    }
  },scout.id);
  assert.deepEqual(playback.actions,['idle','move','attack','work','death']);
  assert(playback.labels.includes('回放 2/3'));
  assert.deepEqual(models,[]);
  console.log('PASS painted action sprites and movement replay');
  const pausesBefore=pauseRequests,snapshotsBefore=fullRequests;
  await page.evaluate(()=>{window.__old=window.__civ.renderer;return Promise.all([window.__civ.showStartMenu(),window.__hexUi.showStartMenu()]);});
  assert.equal(pauseRequests-pausesBefore,1,'concurrent autonomous menu opens must share one pause');
  assert.equal(fullRequests,snapshotsBefore,'pausing for the menu must not fetch a full map');
  await choose('3d');
  assert(await page.evaluate(()=>window.__old.inputController.signal.aborted&&!window.__civ.renderer.initialized));
  assert.deepEqual(models,[]);
  const count=sprites.length;
  await resume('3d');
  await page.locator('#toggle-map-fx').click();
  const adaptive=page.locator('#map-fx-pop [data-fx="panScale"][data-level="3"]');
  assert.equal(await adaptive.getAttribute('aria-pressed'),'true');
  await page.locator('#map-fx-pop [data-fx="panScale"][data-level="0"]').click();
  assert.equal(await page.evaluate(()=>window.__civ.renderer.mapFx.panScale),0);
  await adaptive.click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('hex-civilizations-map-fx')).panScale),3);
  await page.locator('#toggle-map-fx').click();
  assert.equal(sprites.length,count);
  assert.deepEqual(await elevations(),terrain);
  assert(three.some(path=>path.endsWith('/map3d.js')));
  await page.evaluate(()=>{window.__old=window.__civ.renderer;return window.__civ.showStartMenu();});
  await choose('2d');await resume('2d');
  assert(await page.evaluate(()=>{
    const r=window.__civ.renderer,old=window.__old;
    return old.inputController.signal.aborted&&!old.groundCanvas.isConnected&&r.game===window.__civ.game&&Math.abs(old.zoom-r.zoom)<1e-6;
  }));
  assert(Math.abs(await exerciseWheel()-Math.exp(.072))<1e-6);
  assert.deepEqual(await elevations(),terrain);
  console.log('PASS painted to models to painted, identical terrain, camera and session preserved');
  three.length=0;models.length=0;
  await page.reload({waitUntil:'domcontentloaded'});await boot();
  assert.equal(await page.evaluate(()=>window.__civ.renderer.mode),'2d');
  assert(await page.evaluate(async()=>{
    const r=window.__civ.renderer;
    const pending=r.ensure();
    await Promise.all([r.setMode('3d'),r.setMode('2d')]);
    const renderer=await pending;
    return r.instance===renderer&&renderer.mode==='2d'&&!renderer.inputController.signal.aborted;
  }));
  await resume('2d');
  assert(await page.evaluate(()=>window.__glCalls>0));
  assert.deepEqual(models,[]);assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
  console.log('PASS persisted preference, rapid mode changes, no gameplay or save mutations');
}finally{
  await browser?.close();server.closeAllConnections();server.close();
}
