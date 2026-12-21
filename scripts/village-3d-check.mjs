// Render the actual map against a seeded in-memory world, never a live game.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir,stat,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {addUnit,applyAction,createGame,refreshVisibility,snapshot} from '../src/engine.mjs';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'output/playwright/village-3d');
const fallback=process.argv.includes('--fallback'),quick=process.argv.includes('--quick');
const {chromium}=runtime.load('playwright');
const game=createGame({players:2,size:'small',seed:'GOLDEN-REED-5',barbarians:false});
const valley=game.map.tiles.find(t=>t.village&&t.terrain==='grass'&&t.river&&!t.hill);
const hill=game.map.tiles.find(t=>t.village&&t.hill&&t.feature==='forest');
const seam=game.map.tiles.find(t=>t.col===0&&t.terrain==='plains'&&!t.resource&&!t.hill&&!t.cityState);
assert(valley&&hill&&seam);
const project=()=>snapshot(game,-1,{manualOptionsOnly:true});
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:process.env.HCX_CHECK_GPU==='1'?
  ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']:['--use-angle=swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:800,height:480},deviceScaleFactor:1.75});
  const errors=[],metrics={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader Error'))errors.push(m.text());});
  await page.route('**/*',route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',headers:{
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
    },body:`<!doctype html><style>
      body{margin:0}canvas{position:absolute;inset:0;width:100%;height:100%}#mini{display:none}</style>
      <canvas id="map"></canvas><canvas id="mini"></canvas>`});
    if(pathname.startsWith('/api/'))errors.push(pathname);
    if(fallback&&pathname.endsWith('016-village.glb'))return route.abort();
    for(const dir of ['web','src']){
      const base=path.join(root,dir),file=path.resolve(base,'.'+decodeURIComponent(pathname));
      if(file.startsWith(base+path.sep)&&existsSync(file))return route.fulfill({path:file});
    }
    return route.fulfill({status:404});
  });
  await page.goto('http://localhost/');
  await page.evaluate(async({world,id})=>{
    const {MapRenderer}=await import('/map3d.js');
    const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
    r.menuOpen=true;r.reduced=true;r.setState(world);
    window.paint=(tile=id,zoom=2.8)=>{
      r.targetCam=null;r.zoom=zoom;r.cam=r.position(r.game.map.tiles[tile]);
      r.cam.y-=r.heightAt(r.game.map.tiles[tile])*.8/.6+6;
      r.menuOpen=false;r.dirty=true;r.render();r.menuOpen=true;
    };
    window.appearance=tile=>{
      const p=r.position(r.game.map.tiles[tile]),m=r.villageModel;
      const index=m?.sites.findIndex(s=>Math.abs(p.x-s.x)<.01&&Math.abs(p.y-s.z)<.01)??-1;
      return {
        huts:!!(index>=0&&m.huts.visible&&m.huts.count>index),
        fire:!!(index>=0&&m.sites[index].lit&&m.hearths.visible&&m.hearths.count>0),
        sprite:[...r.worldSprites.entries.values()].some(e=>e.mesh.visible&&e.key==='encounter:'+tile)
      };
    };
    paint();
  },{world:project(),id:valley.id});
  await page.waitForFunction(()=>r.textureReady&&r.modelsReady&&r.biomeReady&&r.waterReady);
  await page.waitForFunction(()=>!!(r.villageModel||r.villageModelError),null,{timeout:20000});
  if(fallback)assert(await page.evaluate(()=>!!r.villageModelError));
  else assert.equal(await page.evaluate(()=>r.villageModelError),undefined);
  const full={huts:true,fire:true,sprite:false},unlit={huts:true,fire:false,sprite:false};
  const absent={huts:false,fire:false,sprite:false};
  const shot=async(name,id,zoom)=>{
    await page.evaluate(([id,z])=>paint(id,z),[id,zoom]);
    await page.waitForTimeout(190);
    await page.evaluate(([id,z])=>paint(id,z),[id,zoom]);
    const state=await page.evaluate(id=>appearance(id),id);
    assert.deepEqual(state,fallback?absent:name==='far'?unlit:full,name);
    metrics[name]=await page.evaluate(()=>r.worldRenderStats);
    await page.screenshot({path:path.join(out,`${fallback?'fallback':'after'}-${name}.png`)});
  };
  await shot('valley',valley.id,2.8);
  await shot('hill',hill.id,2.8);
  if(!quick){
    await shot('standard',valley.id,1.98);
    await shot('far',valley.id,.82);
  }
  if(!fallback&&!quick){
    metrics.asset=await page.evaluate(id=>{
      paint(id);
      const {huts,hearths}=r.villageModel,p=r.screen(r.game.map.tiles[id]);
      return {triangles:huts.geometry.index.count/3,materials:Array.isArray(huts.material)?huts.material.length:1,
        instanced:huts.isInstancedMesh&&hearths.isInstancedMesh,depth:huts.material.depthWrite&&huts.material.depthTest,
        picked:r.pick(p.x,p.y)?.id,atlas:huts.material.map.image.width};
    },valley.id);
    metrics.asset.bytes=(await stat(path.join(root,'web/assets/map-3d/016-village.glb'))).size;
    assert(metrics.asset.instanced&&metrics.asset.depth&&metrics.asset.materials===1);
    assert.equal(metrics.asset.picked,valley.id);
    const frames=await page.evaluate(id=>{
      const fire=r.villageModel.fire.uniforms.clock,freeze=fire.value;
      r.reduced=false;r.time=2;r.menuOpen=false;r.render();
      const start=fire.value,staticFrames=r.staticFrames;
      r.time=2.16;r.render();
      const animated=fire.value!==start,stable=staticFrames===r.staticFrames;
      r.menuOpen=true;r.reduced=true;paint(id);
      return {animated,stable,frozen:fire.value===freeze};
    },valley.id);
    assert(frames.animated&&frames.stable&&frames.frozen,JSON.stringify(frames));
    // Change just one projected tile. Do not force an extra static repaint here:
    // this must exercise the same invalidation as a real visibility update.
    const result=await page.evaluate(({id,seam})=>{
      const original=r.game;
      const change=fields=>{
        const next=structuredClone(original);
        Object.assign(next.map.tiles[id],fields);
        r.setState(next);r.menuOpen=false;r.render();r.menuOpen=true;
        return appearance(id);
      };
      const memory=change({visible:false}),hidden=change({hidden:true}),seen=change({visible:true});
      const wrapped=structuredClone(original);
      wrapped.map.tiles[seam].village=true;
      r.setState(wrapped);
      const p=r.position(wrapped.map.tiles[seam]);
      r.cam={x:r.cameraBounds.right-4,y:p.y};
      r.menuOpen=false;r.dirty=true;r.render();r.menuOpen=true;
      const copies=r.villageModel.sites.filter(s=>Math.abs(s.x-p.x-r.cameraBounds.period)<.01&&Math.abs(s.z-p.y)<.01).length;
      return {memory,hidden,seen,copies};
    },{id:valley.id,seam:seam.id});
    assert.deepEqual(result,{memory:unlit,hidden:absent,seen:full,copies:1});
    const scout=addUnit(game,0,'scout',valley.id-1);
    refreshVisibility(game);
    await page.evaluate(({world,id})=>{r.setState(world);paint(id);},{world:project(),id:valley.id});
    assert.deepEqual(await page.evaluate(id=>appearance(id),valley.id),full);
    applyAction(game,game.players[0],{type:'move',unit:scout.id,tile:valley.id});
    assert.equal(valley.village,false);
    const visited=await page.evaluate(({world,id})=>{
      r.setState(world);r.menuOpen=false;r.render();r.menuOpen=true;
      return appearance(id);
    },{world:project(),id:valley.id});
    assert.deepEqual(visited,absent);
    await page.setViewportSize({width:390,height:844});
    await shot('mobile',hill.id,1.98);
    console.log('PASS depth, pick, motion, reduced motion, static reuse, memory, hidden, wrapped copy, scout visit, mobile');
  }
  assert.deepEqual(errors,[]);
  await writeFile(path.join(out,fallback?'fallback.json':'metrics.json'),JSON.stringify(metrics,null,2)+'\n');
  console.log('Rendered',fallback?'fallback':'model',valley.id,hill.id,metrics);
}finally{await browser.close();}
