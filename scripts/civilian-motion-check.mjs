// Disposable player projection and real visual journal; no live match or save directory.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {addUnit,applyAction,createGame,refreshVisibility,snapshot} from '../src/engine.mjs';
import runtime from './browser-runtime.cjs';
import {missingFigureSkins} from './procedural-fixture.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/pioneers');
await mkdir(out,{recursive:true});
const game=createGame({players:2,size:'small',seed:'CIVILIAN-MINIATURES',barbarians:false});
const player=game.players[0],settler=game.units.find(u=>!u.owner&&u.type==='settler');
game.units=[settler];
delete settler.linkedUnit;
const site=game.map.tiles[settler.tile+1];
Object.assign(site,{owner:0,terrain:'grass',hill:false,feature:null,resource:null,improvement:null,district:null,cityId:null});
const builder=addUnit(game,0,'builder',site.id);
const project=()=>{refreshVisibility(game);return structuredClone(snapshot(game,0));};
const before=project();
applyAction(game,player,{type:'found',unit:settler.id});
const found=project();
applyAction(game,player,{type:'improve',unit:builder.id,item:'farm'});
const built=project();
assert(found.visuals.events.some(e=>e.retired&&e.action==='found'));
assert(built.visuals.events.some(e=>e.action==='improve'));

// Cross the horizontal seam, then consume the builder's last charge.
const west=12*game.map.width,east=west+game.map.width-1;
game.units=[];
for(const id of [west,east])Object.assign(game.map.tiles[id],{owner:0,terrain:'grass',hill:false,
  feature:null,resource:null,improvement:null,district:null,cityId:null,river:false,riverEdges:[]});
const worker=addUnit(game,0,'builder',west);
worker.charges=1;
const departed=project();
applyAction(game,player,{type:'move',unit:worker.id,tile:east});
const arrived=project();
Object.assign(worker,{acted:false,moves:2});
applyAction(game,player,{type:'improve',unit:worker.id,item:'farm'});
const retired=project();

const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force_high_performance_gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:960,height:640},reducedMotion:'reduce'});
  await missingFigureSkins(page);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text().slice(-400));});
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>`}));
  await page.goto(url);
  await page.evaluate(async world=>{
    const {MapRenderer}=await import('/map3d.js');
    const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;
    r.setState(world);
    r.cam=r.position(world.map.tiles[world.units[0].tile]);r.cam.x+=30;
    r.zoom=2.8;r.targetCam=null;r.mapFx.daylight=0;r.mapFx.weather=0;
    window.draw=(time=r.time)=>{
      r.time=time;r.unitFrame=true;r.menuOpen=false;
      try{r.render();}finally{r.menuOpen=true;}
    };
    window.rigs=()=>[...r.civilians.figures.values()].filter(m=>m.visible);
    window.bodies=()=>r.unitHits.filter(h=>h.model);
    draw(1);
    await window.awaitProceduralFallback(r,()=>draw(1));
  },before);
  await page.waitForFunction(()=>r.civilians.art&&r.modelsReady&&r.textureReady&&r.biomeReady);
  async function settle(){
    for(let j=0;j<8;j++){
      await page.waitForFunction(()=>!r.riverlands.pending.size);
      if(await page.evaluate(()=>{draw();return !r.riverlands.pending.size;}))return;
    }
    assert.fail('Diorama assets did not settle');
  }
  async function snap(name){
    // Let Chromium present the settled draw, not the previous placeholder city.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:path.join(out,name+'.png')});
  }
  await settle();
  const hit=await page.evaluate(async()=>{
    const T=await import('/vendor/three/three.module.js');
    const clicks=()=>bodies().map(h=>{
      const point=new T.Vector3(0,5.9,0).applyMatrix4(h.model.matrixWorld).project(r.camera);
      return r.hitUnit((1+point.x)*r.width/2,(1-point.y)*r.height/2)?.type;
    });
    const picked=clicks(),unchanged=rigs().map(m=>m.joints.head.matrixWorld.toArray());
    const parties=bodies().map(h=>h.model.party.map(({joints})=>{
      const p=new T.Vector3(0,1.74,0).applyMatrix4(joints.coat.matrixWorld).project(r.camera);
      return r.hitUnit((1+p.x)*r.width/2,(1-p.y)*r.height/2)?.id===h.unit.id;
    }));
    const badges=r.unitHits.filter(h=>h.kind==='badge').length;
    const body=bodies()[0],badge=r.unitHits.find(h=>h.unit.id===body.unit.id&&h.kind==='badge');
    const wall=new T.Mesh(new T.BoxGeometry(20,38,4),new T.MeshBasicMaterial());
    wall.position.copy(body.model.position).add(new T.Vector3(0,25,13));
    r.scene.add(wall);draw(23);
    const blocked=clicks()[0]!==body.unit.type;
    const badgeWorks=r.hitUnit(badge.x+badge.width/2,badge.y+badge.height/2)?.id===body.unit.id;
    r.scene.remove(wall);wall.geometry.dispose();wall.material.dispose();
    draw(24);
    return {picked,parties,badges,blocked,badgeWorks,still:JSON.stringify(unchanged)===JSON.stringify(rigs().map(m=>m.joints.head.matrixWorld.toArray())),
      duplicate:[...r.worldSprites.entries.values()].some(e=>e.mesh.visible&&e.key.startsWith('unit:'))};
  });
  assert.deepEqual(hit,{picked:['settler','builder'],parties:[[true,true,true],[true,true,true]],badges:2,
    blocked:true,badgeWorks:true,still:true,duplicate:false});
  console.log('PASS six mesh picks resolve to two units, foreground occlusion, HUD, reduced motion and no double paint');
  await snap('player');
  for(const [action,world] of [['found',found],['improve',built]]){
    const result=await page.evaluate(({world,action})=>{
      r.reduced=false;r.setState(world);
      const effect=r.effects.find(e=>e.action===action);
      if(!effect)throw Error('Missing '+action);
      draw(effect.started+effect.duration*.47);
      const m=rigs().find(m=>m.name===effect.actor.type);
      const y=m.joints.tool.position.y,revision=r.terrainRevision;
      draw(effect.started+effect.duration*.693);
      const crew=action==='found'?m.party.filter(member=>member.joints.pennant).length===1:
        m.party[1].joints.tool.position.y-m.joints.tool.position.y>4;
      return {crew,moves:action==='found'?m.joints.pennant.scale.x>.96:y-m.joints.tool.position.y>5,
        ghost:!bodies().some(h=>h.unit.type==='settler'),stable:r.terrainRevision===revision};
    },{action,world});
    assert.deepEqual(result,{crew:true,moves:true,ghost:true,stable:true});
    await settle();await snap(action);
    await page.evaluate(()=>draw(r.time+3));
    assert.deepEqual(await page.evaluate(()=>rigs().map(m=>m.name)),['builder']);
  }
  console.log('PASS founding and farm events animate; consumed settler cannot be clicked and leaves no rig');
  const flags=await page.evaluate(()=>{
    const u=r.game.units[0],tile=r.game.map.tiles[u.tile];
    r.zoom=1.1;r.dirty=true;draw();
    const distant=rigs().length===1&&r.unitHits.some(h=>h.unit.id===u.id&&h.model?.isSkinnedMesh);
    r.zoom=2.8;r.dirty=true;tile.visible=false;draw();
    const memory=!rigs().length&&!r.unitHits.some(h=>h.unit.id===u.id);
    tile.visible=true;tile.hidden=true;draw();
    const hidden=!rigs().length;
    tile.hidden=false;tile.terrain='coast';draw();
    return {distant,memory,hidden};
  });
  assert.deepEqual(flags,{distant:true,memory:true,hidden:true});
  // Embarking starts a separate transport GLB request. Wait for its rig
  // before checking the model attached to the selection target.
  await page.waitForFunction(()=>!r.civilians.companies.pending.size);
  assert(await page.evaluate(()=>{
    draw();
    return !rigs().length&&r.unitHits.some(h=>h.pose?.transport&&h.model?.isSkinnedMesh);
  }));
  console.log('PASS distant skinned figure, memory, hiding and embarkation');
  await page.evaluate(world=>{
    r.setState(world);r.cam=r.position(world.map.tiles[world.units[0].tile]);r.targetCam=null;draw();
  },departed);
  await settle();
  const result=await page.evaluate(({arrived,retired})=>{
    const u=arrived.units[0],saved=JSON.stringify(u);
    const start=bodies()[0].ground;
    r.setState(arrived);
    const j=r.unitJourneys.get(u.id);
    draw(j.started+j.turn+j.travel*.32);
    const boot=rigs()[0].joints.shoe1.position.clone(),rev=r.staticFrames;
    draw(j.started+j.turn+j.travel*.43);
    const moves=boot.distanceTo(rigs()[0].joints.shoe1.position)>.2&&bodies()[0].pose.action==='move';
    const cached=r.staticFrames===rev,mid=bodies()[0].ground.x;
    draw(j.started+j.duration+.1);
    const end=bodies()[0].ground;
    // The neighbouring copy is one hex west in world space. Its projected
    // width also depends on elevation and the perspective camera.
    const expected=r.screenNear(r.game.map.tiles[u.tile],start);
    const wrapped=bodies().length===1&&start.x>mid&&mid>end.x&&Math.hypot(end.x-expected.x,end.y-expected.y)<.01;
    const pristine=JSON.stringify(u)===saved;
    r.setState(retired);
    const e=r.effects.find(e=>e.actor.id===u.id&&e.retired);
    draw(e.started+.69*e.duration);
    const lastCharge=rigs().length===1&&!r.unitHits.length&&rigs()[0].joints.tool.position.y<3;
    draw(e.started+e.duration+.1);
    return {moves,cached,wrapped,pristine,lastCharge,cleared:!rigs().length};
  },{arrived,retired});
  assert.deepEqual(result,{moves:true,cached:true,wrapped:true,pristine:true,lastCharge:true,cleared:true});
  console.log('PASS seam crossing, walking without static repaint, unchanged unit projection and last-charge retirement');
  assert.deepEqual(errors,[]);
  // Start with a clean module graph; the existing page already has the rig cached.
  let blocked=false;
  await page.route('**/civilian-figure.js',route=>{blocked=true;return route.abort();});
  await page.reload();
  const fallback=await page.evaluate(async world=>{
    const {MapRenderer}=await import('/map3d.js');
    const r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.setState(world);r.zoom=2.8;r.cam=r.position(world.map.tiles[world.units[0].tile]);
    r.menuOpen=false;r.render();r.menuOpen=true;
    await window.awaitProceduralFallback(r,()=>{
      r.menuOpen=false;r.unitFrame=true;r.render();r.menuOpen=true;
    });
    r.menuOpen=false;r.unitFrame=true;r.render();r.menuOpen=true;
    const badges=r.unitHits.filter(h=>h.kind==='badge');
    return {failed:!!r.civilians.loadError,bodies:r.unitHits.some(h=>h.kind==='sprite'||h.model||h.art),
      picks:badges.map(h=>r.hitUnit(h.x+h.width/2,h.y+h.height/2)?.type)};
  },before);
  assert(blocked);
  assert.deepEqual(fallback,{failed:true,bodies:false,picks:['settler','builder']});
  assert.deepEqual(errors.filter(m=>!m.includes('ERR_FAILED')),[]);
  console.log('PASS both badges remain selectable without painted substitutes when 3D loading fails');
}finally{
  await browser?.close();
  server.kill();
}
