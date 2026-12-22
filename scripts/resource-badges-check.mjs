// Exercise both in-game rendering paths using an isolated map, never a save.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {snapshot,refreshVisibility} from '../src/engine.mjs';
import {RESOURCES} from '../src/rules.mjs';
import {RESOURCE_MARKS} from '../web/visuals.js';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..');
const out=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/resource-badges');
await mkdir(out,{recursive:true});
const keys=Object.keys(RESOURCES);
assert.deepEqual(Object.keys(RESOURCE_MARKS).sort(),[...keys].sort());
for(const key of keys){
  assert.equal(RESOURCE_MARKS[key].kind,RESOURCES[key].category,key);
  assert(RESOURCE_MARKS[key].path&&RESOURCE_MARKS[key].facets.length,key);
}
const {g,p,tile}=field();
for(const t of g.map.tiles){
  if(t.row>=12)t.terrain=t.row===12?'coast':'ocean';
  else if(t.row<6&&t.col%4!==0)t.terrain='mountain';
  else if(t.row<12&&t.col>15)t.terrain='plains';
  if(t.terrain==='grass'&&(t.id*7)%11<2)t.feature='forest';
}
const marine=keys.filter(k=>RESOURCES[k].improvement==='fishery');
const land=keys.filter(k=>!marine.includes(k));
const rows=Array.from({length:6},(_,i)=>land.slice(i*7,i*7+7));
rows.push([...marine,'amber','fish']);
const sites=[];
for(const [j,row] of rows.entries())for(const [i,key] of row.entries()){
  const t=tile(10+i,j+6);
  t.resource=key;t.feature=null;
  if(j===6&&i===row.length-1)t.improvement='fishery';
  sites.push(t);
}
p.techs=[];
refreshVisibility(g);
const missing=snapshot(g,-1);
for(const t of sites)if(RESOURCES[t.resource].tech)assert.equal(missing.map.tiles[t.id].resource,null);
p.techs=Object.values(RESOURCES).map(spec=>spec.tech).filter(Boolean);
const world=snapshot(g,-1);
for(const t of sites)assert.equal(world.map.tiles[t.id].resource,t.resource);
const server=spawn(process.execPath,['art-source/map-3d/preview.mjs','0'],{cwd:root,stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  async function setup(width,height){
    const page=await browser.newPage({viewport:{width,height}});
    page.on('pageerror',err=>errors.push(err.stack));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text().slice(0,650));});
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{position:absolute;width:100%;height:100%}#mini{display:none}</style><canvas id="map"></canvas><canvas id="mini"></canvas>'}));
    await page.goto(url);
    return page;
  }
  const gallery=await setup(1120,660);
  const samples=await gallery.evaluate(async keys=>{
    const {drawResource,RESOURCE_MARKS}=await import('/visuals.js');
    const {RESOURCES}=await import('/rules.mjs');
    const canvas=document.getElementById('map');
    canvas.width=1120;canvas.height=660;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.fillStyle='#101f29';c.fillRect(0,0,1120,660);
    const hashes=[];
    keys.forEach((key,i)=>{
      const t={resource:key},x=70+(i%8)*140,y=45+Math.floor(i/8)*110;
      c.save();c.translate(x,y);c.scale(2.64,2.64);drawResource(c,t,{x:0,y:0},1.98);c.restore();
      c.font='16px "Microsoft YaHei",sans-serif';c.textAlign='center';c.fillStyle='#f2d6a8';c.fillText(RESOURCES[key].name,x,y+52);
      const pixels=c.getImageData(x-10,y-10,20,20).data;
      hashes.push(pixels.reduce((sum,value)=>Math.imul(sum,31)+value|0,19));
    });
    const probe=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const sum=()=>probe.getImageData(0,0,48,48).data.some(v=>v);
    const center={x:24,y:24};
    drawResource(probe,{resource:'oil',hidden:true},center,2,'oil');
    drawResource(probe,{resource:'fish'},center,.5);
    const hidden=sum();
    for(const key of keys){
      probe.clearRect(0,0,48,48);drawResource(probe,{resource:key},center,1.98);
      if(!sum())throw Error(key+' has no badge');
      if(!RESOURCE_MARKS[key].facets.length)throw Error(key);
    }
    return {hidden,count:new Set(hashes).size};
  },keys);
  assert.equal(samples.hidden,false);assert.equal(samples.count,keys.length);
  await gallery.screenshot({path:path.join(out,'catalog.png')});await gallery.close();
  console.log('PASS original, distinct badges for '+keys.length+' resources and hidden/zoom gates');
  for(const mode of ['map3d','map2d']){
    const page=await setup(1100,720);
    await page.evaluate(async({world,mode})=>{
      const {MapRenderer}=await import('/'+mode+'.js');
      const r=window.r=new MapRenderer(document.getElementById('map'),document.getElementById('mini'),()=>{},()=>{});
      r.menuOpen=true;r.reduced=true;r.mapFx.daylight=0;r.mapFx.weather=0;r.setState(world);
      const paint=r.drawResource.bind(r);
      r.drawResource=(c,t,p)=>{window.painted.push(t.resource);paint(c,t,p);};
      window.draw=(zoom=1.98,resources=true)=>{
        window.painted=[];r.showResources=resources;
        r.cam=r.position(r.game.map.tiles[32*9+13]);r.targetCam=null;r.zoom=zoom;r.time=2.46;
        r.dirty=true;r.menuOpen=false;r.unitFrame=true;
        try{r.render();}finally{r.menuOpen=true;}
        return [...new Set(window.painted)].sort();
      };
      draw();
    },{world,mode});
    for(let i=0;i<4;i++){
      await page.waitForFunction(()=>r.biomeReady&&r.textureReady&&r.modelsReady&&r.resourceReady&&!r.riverlands?.pending.size,null,{timeout:90000});
      await page.evaluate(()=>draw());await page.waitForTimeout(185);
    }
    assert.deepEqual(await page.evaluate(()=>draw()),[...keys].sort());
    await page.screenshot({path:path.join(out,mode+'.png')});
    assert.deepEqual(await page.evaluate(()=>draw(1.98,false)),[]);
    assert.deepEqual(await page.evaluate(()=>draw(.86)),[...keys].sort());
    await page.screenshot({path:path.join(out,mode+'-distant.png')});
    const result=await page.evaluate(()=>{
      r.setViewAngle(.34,39);r.hovered=r.game.map.tiles.find(t=>t.resource==='oil').id;r.showYields=true;
      const seen=draw(2.35);
      const tile=r.game.map.tiles[r.hovered],p=r.screen(tile),anchor=r.resourceAnchor(tile);
      return {error:r.gpu.getContext().getError(),centered:anchor.x===p.x&&anchor.y>p.y,seen};
    });
    assert.equal(result.error,0);assert(result.centered);assert(result.seen.includes('oil'));
    await page.screenshot({path:path.join(out,mode+'-rotation.png')});
    await page.close();
    console.log('PASS '+mode+' normal, distant, disabled, rotated and hovered');
  }
  assert.deepEqual(errors,[]);
}finally{
  if(browser)await browser.close();
  server.kill();
}
