// Exercise near/far replacement in the production renderer, using only a local
// preview process and in-memory projections. No live host, players or saves.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {BUILDINGS,DISTRICT_VARIANTS,NATURAL_WONDERS,PRODUCTION} from '../src/rules.mjs';
import {sampleWorld} from '../art-source/map-3d/riverlands/sample.mjs';
import {RIVERLANDS} from '../web/riverlands-catalog.js';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/riverlands');
const valley=sampleWorld(),base=valley.map.tiles.find(t=>t.village&&t.terrain==='grass'&&t.river&&!t.hill);
const farm=base.id-1,mine=base.id-valley.map.width;
const attached=['great_wall_bastion','tenshu_keep','triumphal_forum','obelisk','edict_pillar','maurya_stepwell','inca_tambo'];
const exhibitionZoom=1.68;
const empty={terrain:'grass',feature:null,resource:null,improvement:null,district:null,cityId:null,
  cityState:null,ruin:false,camp:false,village:false,fort:null,construction:null,archaeology:null,
  river:false,riverEdges:[],hill:false,hidden:false,visible:true,pillaged:false,naturalWonder:null};
function exhibition(){
  const world=structuredClone(valley),{tiles,width}=world.map,slots={};
  const city=world.cities[0];
  world.units=[];world.cities=[];
  Object.assign(tiles[city.tile],empty);
  for(const t of tiles)if(t.col>=27&&t.col<=46&&t.row>=14&&t.row<=31)Object.assign(t,empty);
  for(const [i,{key,id,group}] of RIVERLANDS.entries()){
    const t=tiles[(17+Math.floor(i/14))*width+30+i%14];
    slots[key]=t.id;
    if(['shipwreck','fishery','harbor','lighthouse','shipyard','seaport','royal_dockyard','sydney_opera'].includes(key))t.terrain='coast';
    if(id<='011')t.feature=key;
    else if(key==='cityState')t.cityState=world.cityStates.states[0].id;
    else if(key==='ruin')t.ruin=true;
    else if(id<='021')t.archaeology=key==='shipwreck'?key:'antiquity';
    else if(id<='028'){
      t.cityId=100+i;t.owner=0;
      world.cities.push({...city,tile:t.id,id:t.cityId,visualEra:[0,1,2,4,5,7][Number(id)-23]});
    }else if(id<='046'){
      if(key==='horse-ranch'){t.improvement='pasture';t.resource='horses';}
      else if(key==='sericulture'){t.improvement='plantation';t.resource='silk';}
      else t.improvement=key;
    }else if(id<='063')t.resource=key;
    else if(NATURAL_WONDERS[key]){
      t.terrain=NATURAL_WONDERS[key].terrains[0];t.naturalWonder=key;
    }else if(attached.includes(key)){
      t.cityId=100+i;t.owner=0;
      const wallLevel=BUILDINGS[key].wallLevel??0;
      world.cities.push({...city,tile:t.id,id:t.cityId,buildings:[key],districts:[],visualEra:2,
        wallLevel,walls:wallLevel?100:0,wallMax:100});
    }else if(group==='城邦改良'){
      t.owner=0;t.improvement=key;
    }else if(group==='特色区域'){
      const item=DISTRICT_VARIANTS[key].base;
      t.owner=0;t.district={kind:'district',item,variant:key,stage:item,city:world.cities[0].id};
    }else if(id>='163'){
      t.owner=0;t.district={kind:'wonder',item:key,city:world.cities[0].id};
    }else{
      let item=key;
      while(BUILDINGS[item]?.kind==='building')item=BUILDINGS[item].building;
      if(key==='hydroplant')item='industrial';
      t.owner=0;t.district={kind:'district',item,stage:key,city:world.cities[0].id};
    }
  }
  return {world,slots,center:22*width+37};
}

await mkdir(out,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim(),errors=[];
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU==='1'?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1260,height:784},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if((m.type()==='error'&&!m.text().includes('net::ERR_FAILED'))||m.text().includes('GL_INVALID_'))errors.push(m.text().slice(0,600));
  });
  page.on('request',req=>{if(!(req.url().startsWith(url)||req.url().startsWith('blob:'+url+'/'))||req.url().includes('/api/'))errors.push(req.url());});
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  await page.route(url,route=>route.fulfill({contentType:'text/html',headers:{
    'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self' blob:; object-src 'none'; base-uri 'self'"
  },body:`<!doctype html><style>body{margin:0}canvas{position:absolute;inset:0;width:100%;height:100%}#mini{display:none}</style>
    <canvas id="map"></canvas><canvas id="mini"></canvas>`}));
  await page.goto(url);
  const setup=async()=>{
    await page.evaluate(async({world,center})=>{
      const {MapRenderer}=await import('/map3d.js');
      const r=window.r=new MapRenderer(document.querySelector('#map'),document.querySelector('#mini'),()=>{},()=>{});
      r.menuOpen=true;r.reduced=true;r.showResources=true;r.setState(world);
      window.l=r.riverlands;
      window.draw=()=>{r.menuOpen=false;r.render();r.menuOpen=true;};
      window.focusPlot=(id=center,z=2.6)=>{
        r.targetCam=null;r.cam=r.position(r.game.map.tiles[id]);r.zoom=z;
        r.cam.y-=r.heightAt(r.game.map.tiles[id])*.8/.6+5;
        r.dirty=true;draw();
      };
      window.change=(id,fields)=>{
        const next=structuredClone(r.game);Object.assign(next.map.tiles[id],fields);
        r.setState(next);draw();
      };
      window.onPlot=id=>[...l.sites].filter(([,sites])=>sites.some(s=>s.id===id)).map(([k])=>k);
      window.atDistance=id=>onPlot(id).length===1&&onPlot(id)[0].startsWith('distant:');
      window.masked=id=>{
        const e=l.structures.get(id)||l.resources.get(id);
        // Native 3D registers a plot without creating an atlas quad.
        if(!e?.geometry)return !!e&&l.masks.has(e);
        return !!e.geometry.index&&e.geometry.index.array.subarray(e.start,e.end).every(n=>n===e.start);
      };
      focusPlot();
    },{world:valley,center:base.id});
    // All loaders are started by the initial paint. Keep the scene parked
    // until the asynchronous GLB and atlas decoders have actually finished.
    await page.waitForFunction(()=>!!(r.modelsReady&&r.facilityReady&&r.resourceReady&&
      r.modernizationReady&&r.textureReady&&r.villageModel),null,{polling:250,timeout:120000}).catch(async error=>{
      console.log(errors,await page.evaluate(()=>[r.modelsReady,r.facilityReady,r.resourceReady,r.modernizationReady,r.textureReady,!!r.villageModel,r.villageModelError,r.zoom,r.cam]));
      throw error;
    });
  };
  const settle=async()=>{
    for(let i=0;i<3;i++){
      await page.evaluate(()=>{if(r.dirty)draw();});
      await page.waitForFunction(()=>!l.pending.size);
      if(!await page.evaluate(()=>r.dirty))break;
    }
    await page.evaluate(()=>{if(r.dirty)draw();});
  };
  const blocked='**/{037-mine,010-forest}.glb';
  await page.route(blocked,route=>route.abort());
  await setup();await settle();
  assert(await page.evaluate(id=>l.failed.has('mine')&&!masked(id)&&onPlot(id).join()==='distant:shape:mine'&&l.structures.has(id),mine));
  // Even an offline client missing both files should keep the plot legible.
  assert(await page.evaluate(id=>{
    l.models.delete('distant:shape:mine');r.dirty=true;draw();
    return onPlot(id).join()==='distant:ore';
  },mine));
  assert(await page.evaluate(()=>{
    const visible=r.terrainGroup.children.filter(m=>m.visible&&m.count>0);
    return l.failed.has('forest')&&!l.trees.has('forest')&&visible.some(m=>m.geometry.userData.canopy==='forest')&&
      visible.some(m=>m.userData.stems?.includes('forest'));
  }));
  console.log('PASS failed GLBs keep the fallback mine and simple trees with trunks');
  await page.unroute(blocked);await page.reload();await setup();await settle();
  // A camp remembered outside current sight still has a model. Unknown
  // ground must not retain its silhouette after a projection change.
  const savedFarm=await page.evaluate(id=>structuredClone(r.game.map.tiles[id]),farm);
  await page.evaluate(id=>change(id,{improvement:null,resource:null,camp:true,visible:false}),farm);
  await settle();
  await page.evaluate(id=>focusPlot(id,1.1),farm);
  await settle();
  const relief=await page.evaluate(id=>{
    const miniatures=[...l.models].filter(([key])=>key.startsWith('distant:shape:'));
    const invalid=miniatures.filter(([,m])=>!(m.geometry.boundingSphere.radius>0&&Number.isFinite(m.geometry.boundingSphere.radius)&&m.geometry.attributes.position.count>=3&&m.geometry.attributes.color));
    const keys=onPlot(id);
    focusPlot(id,2.6);
    return {count:miniatures.length,invalid:invalid.map(([k])=>k),keys};
  },farm);
  assert(relief.count>=216);assert.deepEqual(relief.invalid,[]);assert.deepEqual(relief.keys,['distant:shape:outpost']);
  console.log('PASS decoded',relief.count,'miniatures and routed remembered outpost at distance');
  const campState=await page.evaluate(({id,saved})=>{
    const count=()=>l.wayside.sites.get('outpost')?.filter(s=>s.id===id).length||0;
    const remembered=count()===1&&!onPlot(id).length;
    focusPlot(id,1.1);draw();
    change(id,{hidden:true});
    const hidden=count()===0&&!onPlot(id).length;
    change(id,{hidden:false,visible:true,camp:false,...saved});focusPlot(id,2.6);
    return {remembered,hidden};
  },{id:farm,saved:savedFarm});
  assert.deepEqual(campState,{remembered:true,hidden:true});
  await settle();
  console.log('PASS remembered outpost and unknown tile suppression');
  const sample=await page.evaluate(({farm,mine})=>{
    const pt=r.screen(r.game.map.tiles[farm]),batch=l.batches.get('farm'),fields=l.batches.get('furrows');
    return {farm:onPlot(farm),mine:onPlot(mine),masked:masked(farm)&&masked(mine),
      depth:batch?.material.depthWrite&&batch.material.depthTest,instanced:batch?.count,fields:fields?.count,
      picked:r.pick(pt.x,pt.y)?.id,failed:[...l.failed],stats:r.worldRenderStats};
  },{farm,mine});
  console.log('Valley',sample);
  assert.deepEqual(sample.farm,['farm']);assert.deepEqual(sample.mine,['mine']);
  assert(sample.masked&&sample.depth&&sample.instanced===1&&sample.fields===1);
  assert.equal(sample.picked,farm);assert.deepEqual(sample.failed,[]);
  const cropContact=await page.evaluate(()=>{
    let tagged=0,rows=0,maxGap=-Infinity;
    for(const name of ['farm','furrows']){
      const g=l.models.get(name).geometry,tag=g.getAttribute('motionTag');
      for(const i of g.index.array)if(tag.getX(i)!==0)tagged++;
    }
    for(const [k,sites] of l.streets.sites){
      if(!k.startsWith('ears:'))continue;
      for(const {id,matrix} of sites){
        rows++;
        const a=matrix.elements,p=r.position(r.game.map.tiles[id]);
        for(const end of [-.5,0,.5]){
          const x=a[12]+end*a[8],z=a[14]+end*a[10];
          if(Math.hypot(x-p.x,z-p.y)>35.01)throw Error('crop outside host plot');
          maxGap=Math.max(maxGap,a[13]+end*a[9]-r.surfaceHeight(x,z));
        }
      }
    }
    return {tagged,rows,maxGap};
  });
  assert(cropContact.rows>0&&!cropContact.tagged&&cropContact.maxGap<.08,JSON.stringify(cropContact));
  console.log('PASS no turntable plates or duplicate GLB grain; rows rooted on the sampled ground',cropContact);
  const regrowth=await page.evaluate(({farm,center})=>{
    const rows=()=>[...l.streets.sites].filter(([name])=>name.startsWith('ears:'))
      .flatMap(([name,sites])=>sites.filter(s=>s.id===farm).map(s=>[name,...s.matrix.elements]));
    const initial=rows();
    focusPlot(center,1.42);const far=rows().length;
    l.streets.fields.delete(r.game.map.tiles[farm]);
    focusPlot(center,2.6);const restored=rows();
    change(farm,{pillaged:true});const damaged=rows().length;
    change(farm,{pillaged:false});
    return {initial,restored,far,damaged,repaired:rows()};
  },{farm,center:base.id});
  assert(regrowth.initial.length>0&&!regrowth.far&&!regrowth.damaged);
  assert.deepEqual(regrowth.restored,regrowth.initial);
  assert.deepEqual(regrowth.repaired,regrowth.initial);
  console.log('PASS planted strips return in exactly the same places after zoom, cache eviction and repair');
  await shot('valley');
  const states=await page.evaluate(({id,center})=>{
    const stage=fields=>{change(id,fields);return [onPlot(id),masked(id)];};
    const memory=stage({visible:false}),hidden=stage({visible:true,hidden:true});
    const damage=stage({hidden:false,pillaged:true}),repair=stage({pillaged:false});
    const ranch=stage({improvement:'pasture',resource:'horses'}),pasture=stage({resource:'cattle'});
    stage({improvement:'farm',resource:'wheat'});
    const frames=r.staticFrames;
    r.reduced=false;r.time=3;r.unitFrame=true;draw();
    const moving=l.clock.value;r.time=3.33;r.unitFrame=true;draw();
    const animation=l.clock.value>moving&&r.staticFrames===frames;
    r.reduced=true;r.unitFrame=true;draw();
    const frozen=l.clock.value===0;
    focusPlot(center,.91);
    const far=!masked(id)&&atDistance(id)&&[...l.batches.entries()].every(([key,m])=>!m.visible||key.startsWith('distant:'));
    return {memory,hidden,damage,repair,ranch,pasture,far,animation,frozen};
  },{id:farm,center:base.id});
  assert.deepEqual(states,{memory:[['memory:farm'],false],hidden:[[],false],damage:[['ruin:farm'],true],repair:[['farm'],true],
    ranch:[['horse-ranch'],true],pasture:[['pasture'],true],far:true,animation:true,frozen:true});
  console.log('PASS memory, hidden, damage, repair, resource variants, far, shared clock and static reuse');
  await settle();
  assert.equal(await page.evaluate(id=>onPlot(id).join(),farm),'distant:shape:farm');
  const edges=await page.evaluate(({id,next})=>{
    const fieldMask=id=>{
      for(const m of r.terrainGroup.children){
        const a=m.geometry?.attributes;
        if(!a?.fishData)continue;
        const i=a.tileId.array.indexOf(id);
        if(i>=0)return a.fishData.getZ(i);
      }
    };
    const pair=()=>[fieldMask(id),fieldMask(next)];
    const initial=pair();
    change(id,{pillaged:true});const broken=pair();
    change(id,{pillaged:false});const repaired=pair();
    return {initial,broken,repaired};
  },{id:farm,next:farm+valley.map.width});
  assert(edges.initial.every(mask=>mask<-1)&&edges.broken[0]===0&&edges.broken[1]===-1,JSON.stringify(edges));
  assert.deepEqual(edges.repaired,edges.initial);
  console.log('PASS farm damage closes both edges, and repair restores the original terrain pattern');
  // GOLDEN-REED: the uphill pillar used to disappear while the downhill
  // skirt floated. Check the placed mesh, not just the tile centre.
  const ruin=valley.map.tiles.find(t=>t.ruin&&t.hill&&t.variant===691);
  await page.evaluate(id=>focusPlot(id,2.8),ruin.id);
  await settle();
  const arch=await page.evaluate(id=>{
    const shape=l.models.get('ruin').geometry,positions=shape.attributes.position;
    const site=l.sites.get('ruin').find(s=>s.id===id),point=shape.boundingBox.min.clone();
    let clearance=Infinity,burial=Infinity;
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i);
      const body=point.y>.35&&Math.hypot(point.x,point.z)<15.2,skirt=point.y<shape.boundingBox.min.y+.1;
      if(!body&&!skirt)continue;
      point.applyMatrix4(site.matrix);
      const gap=point.y-r.surfaceHeight(point.x,point.z);
      if(body)clearance=Math.min(clearance,gap);
      if(skirt)burial=Math.min(burial,-gap);
    }
    const p=r.screen(r.game.map.tiles[id]);
    return {clearance,burial,pick:r.pick(p.x,p.y)?.id};
  },ruin.id);
  assert(Number.isFinite(arch.clearance)&&arch.clearance>0&&Number.isFinite(arch.burial)&&arch.burial>0,JSON.stringify(arch));
  assert.equal(arch.pick,ruin.id);
  console.log('PASS hillside arch clears the slope, skirt stays grounded, pick hits the ruin',arch);
  const {world,slots,center}=exhibition();
  // All 14 columns must be inside the viewport above the near-tree LOD.
  await page.setViewportSize({width:1570,height:1080});
  await page.evaluate(({world,center,zoom})=>{r.setState(world);focusPlot(center,zoom);},{world,center,zoom:exhibitionZoom});
  await page.waitForFunction(()=>r.expansionFacilityReady);
  await settle();
  const atlas=await page.evaluate(({slots,attached})=>{
    const missing=[],overlap=[];
    for(const [key,id] of Object.entries(slots)){
      if(key==='forest'||key==='jungle'){
        const tree=r.terrainGroup.children.find(m=>m.visible&&m.geometry?.userData.canopy===key);
        if(!l.trees.has(key)||!tree||!(tree.geometry.drawRange.count>0&&
          tree.geometry.drawRange.count<tree.geometry.index.count))missing.push(key);
        continue;
      }
      const core=onPlot(id).filter(k=>k.startsWith('city-'));
      const ready=attached.includes(key)?l.attachments.get(id)?.has(key)&&core.length===1&&onPlot(id).length===2:onPlot(id).join()===key;
      if(!ready||!l.batches.get(key)?.visible)missing.push([key,id,onPlot(id)]);
      if((l.structures.has(id)||l.resources.has(id))&&!masked(id))overlap.push(key);
      for(const kind of ['tile','encounter','ruin','natural'])if(r.worldSprites.entries.get(`static:0:${kind}:${id}`)?.mesh.visible)overlap.push(key);
    }
    return {missing,overlap,failed:[...l.failed],stats:r.worldRenderStats};
  },{slots,attached});
  console.log('Exhibition',atlas);
  await shot('exhibition');
  assert.deepEqual(atlas.missing,[]);assert.deepEqual(atlas.overlap,[]);assert.deepEqual(atlas.failed,[]);
  const districts={};
  for(const [item,name] of [['barracks','barracks'],['missilesilo','missilesilo'],
    ['campus','datacenter'],['theater','mediahub'],['barracks','cybercommand']]){
    await page.evaluate(({id,item,name})=>{
      window.originalDistrictWorld=r.game;
      const district={item,kind:'district',city:r.game.cities[0].id,stage:name};
      change(id,{district,visible:true,pillaged:false});
    },{id:slots.campus,item,name});
    await settle();
    districts[name]=await page.evaluate(({id,name})=>{
      const intact=onPlot(id).join(),height=l.models.get(name).geometry.boundingBox.max.y;
      change(id,{pillaged:true});
      const broken=onPlot(id).join(),low=l.models.get('ruin:'+name).geometry.boundingBox.max.y;
      change(id,{pillaged:false,visible:false});
      const remembered=onPlot(id).join();
      change(id,{hidden:true});
      const hidden=!onPlot(id).length;
      r.setState(window.originalDistrictWorld);draw();
      delete window.originalDistrictWorld;
      return {intact,broken,remembered,hidden,shorter:low<height};
    },{id:slots.campus,name});
  }
  for(const [name,state] of Object.entries(districts))assert.deepEqual(state,{
    intact:name,broken:'ruin:'+name,remembered:'memory:'+name,hidden:true,shorter:true
  });
  const lighting=await page.evaluate(({lighthouse:id,well})=>{
    const tower=l.batches.get('lighthouse'),beam=tower.getObjectByName('lantern-beam');
    const lit=()=>tower.visible&&tower.count>0&&tower.count===beam.count;
    const coupled=lit()&&beam.instanceMatrix===tower.instanceMatrix&&beam.material.depthTest&&
      !beam.material.depthWrite&&beam.material.uniforms.clock===l.clock;
    const emission=['well','govplaza','empire_state','big_ben','city-information','broadcast']
      .every(k=>l.models.get(k).geometry.hasAttribute('_lamp'));
    // Flush any atlas completions since the screenshot, then measure two
    // consecutive ticks without allowing image callbacks between them.
    r.reduced=false;r.time=2.4;r.unitFrame=true;draw();
    const frames=r.staticFrames,first=beam.material.uniforms.clock.value;
    r.time=2.75;r.unitFrame=true;draw();
    const moving=first===2.4&&beam.material.uniforms.clock.value===2.75;
    const stable=r.staticFrames===frames;
    r.reduced=true;r.unitFrame=true;draw();
    const stopped=lit()&&!beam.material.uniforms.clock.value;
    change(id,{visible:false});const memory=!lit()&&!masked(id)&&onPlot(id).join()==='memory:lighthouse'&&!l.batches.get('memory:lighthouse').beacon;
    change(id,{hidden:true});const hidden=!lit();
    change(id,{visible:true,hidden:false,pillaged:true});const damage=!lit()&&onPlot(id).join()==='ruin:lighthouse'&&masked(id);
    change(id,{pillaged:false});const repaired=lit();
    change(well,{pillaged:true});const pump=onPlot(well).join()==='ruin:well'&&masked(well)&&!l.models.get('ruin:well').geometry.hasAttribute('motionTag');
    change(well,{pillaged:false});const restored=onPlot(well).includes('well');
    focusPlot(id,1.1);const far=!lit();
    return {coupled,emission,moving,stable,stopped,memory,hidden,damage,repaired,pump,restored,far};
  },slots);
  for(const [what,ok] of Object.entries(lighting))assert(ok,'Building lighting: '+what);
  console.log('PASS lamps, shared beacon clock and depth, fog, damage, pump repair and distant fallback');
  await page.evaluate(([id,z])=>focusPlot(id,z),[center,exhibitionZoom]);
  const special=await page.evaluate(({mountain,gate,quarters})=>{
    const fallback=()=>r.worldSprites.entries.has(`static:0:natural:${mountain}`);
    change(mountain,{visible:false});
    const memory=!fallback()&&onPlot(mountain).join()==='memory:mount_fuji';
    change(mountain,{hidden:true});
    const hidden=!fallback()&&!onPlot(mountain).length;
    change(mountain,{hidden:false,visible:true});
    const restored=!fallback()&&onPlot(mountain)[0]==='mount_fuji';
    const walls=n=>{
      const state=structuredClone(r.game);
      state.cities.find(c=>c.tile===gate).walls=n;
      r.setState(state);draw();
      return onPlot(gate).includes('tenshu_keep');
    };
    const damage=!walls(15)&&onPlot(gate).includes('damaged:tenshu_keep')&&
      !walls(0)&&onPlot(gate).includes('ruin:tenshu_keep')&&walls(100);
    // A replacement can be stored as a stage of the canonical district.
    const district=r.game.map.tiles[quarters].district;
    change(quarters,{district:{...district,item:'barracks',stage:'ikanda'}});
    const canonical=onPlot(quarters).join()==='ikanda'&&
      !r.worldSprites.entries.get(`static:0:tile:${quarters}`)?.mesh.visible;
    change(quarters,{district});
    focusPlot(mountain,.98);
    const far=!fallback()&&!l.attachments.size&&onPlot(mountain).join()==='distant:shape:mount_fuji';
    return {memory,hidden,restored,damage,canonical,far};
  },{mountain:slots.mount_fuji,gate:slots.tenshu_keep,quarters:slots.ikanda});
  for(const [what,ok] of Object.entries(special))assert(ok,'Natural wonder/gate lifecycle: '+what);
  console.log('PASS natural wonder reveal, memory, far view, canonical district and damaged gate replacement');
  const annexes=await page.evaluate(({gate,keys})=>{
    const before=r.game,state=structuredClone(before),city=state.cities.find(c=>c.tile===gate);
    focusPlot(gate,2.15);
    const center=r.position(state.map.tiles[gate]);
    let tested=0,farthest=0;
    for(const buildings of [keys.slice(0,2),keys.slice(0,3),keys]){
      city.buildings=buildings;
      r.setState(structuredClone(state));r.dirty=true;draw();
      for(const key of buildings){
        const m=l.sites.get(key)?.find(s=>s.id===gate)?.matrix.elements;
        if(!m)throw Error('Missing city attachment: '+key);
        const p=l.models.get(key).geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const x=Math.abs(p.getX(i)*m[0]+m[12]-center.x),z=Math.abs(p.getZ(i)*m[10]+m[14]-center.y);
          farthest=Math.max(farthest,2*x/Math.sqrt(3),z+x/Math.sqrt(3));
        }
        tested++;
      }
    }
    r.setState(before);draw();return {tested,farthest};
  },{gate:slots.tenshu_keep,keys:attached});
  assert(annexes.farthest<=35,JSON.stringify(annexes));
  console.log('PASS actual attachment vertices stay within the six plot edges',annexes);
  await page.evaluate(([id,z])=>focusPlot(id,z),[center,exhibitionZoom]);
  const skyline=await page.evaluate(slots=>{
    const widths={},gaps=[];
    for(const key of ['city-modern','city-information','broadcast','lab','stadium','spaceport','theater']){
      const id=slots[key],geometry=l.models.get(key).geometry;
      const site=l.sites.get(key).find(s=>s.id===id),m=site.matrix.elements;
      const {min,max}=geometry.boundingBox;
      widths[key]=(max.x-min.x)*m[0];
    }
    // Project the original vertices through Three's camera, independently
    // of the renderer's roof grid and the HUD projection helper.
    const vertex=r.camera.position.clone(),initial=r.viewAngle;
    for(const [yaw,pitch] of [[.83,54],[-1.5,26],[initial.yaw,initial.pitch]]){
      r.setViewAngle(yaw,pitch);r.dirty=true;draw();
      for(const key of ['city-modern','city-information']){
        const id=slots[key],matrix=l.sites.get(key).find(s=>s.id===id).matrix;
        const p=l.models.get(key).geometry.attributes.position,label=r.labelBlocks.find(b=>b.tile===id);
        let top=Infinity;
        for(let i=0;i<p.count;i++){
          vertex.fromBufferAttribute(p,i).applyMatrix4(matrix).project(r.camera);
          top=Math.min(top,(1-vertex.y)*r.height/2);
        }
        gaps.push(top-label.y-label.height);
      }
    }
    return {widths,gaps};
  },slots);
  for(const key of ['broadcast','lab','stadium','spaceport']){
    const w=skyline.widths;
    assert(w.theater<w[key]&&w[key]<Math.min(w['city-modern'],w['city-information']),key);
  }
  assert(skyline.gaps.every(gap=>gap>=3.9),'A tower overlaps its city banner: '+skyline.gaps);
  console.log('PASS dense landmarks fit between district and city scales, both skylines clear their labels');
  const lifecycle=await page.evaluate(({id,town,campus})=>{
    const tile=r.game.map.tiles[id],district=tile.district;
    const painted=()=>r.worldSprites.entries.has(`static:0:tile:${id}`);
    const completed=onPlot(id).includes('eiffel')&&!painted();
    change(id,{district:null,construction:{...district,stage:'started'}});
    const foundation=onPlot(id).join()==='started:eiffel'&&!painted();
    change(id,{construction:{...district,stage:'building'}});
    const scaffold=foundation&&onPlot(id).join()==='building:eiffel'&&!painted()&&
      l.models.get('building:eiffel').geometry.boundingBox.max.y>l.models.get('started:eiffel').geometry.boundingBox.max.y;
    change(id,{visible:false});
    const hiddenWork=atDistance(id)&&!r.worldSprites.entries.get(`static:0:tile:${id}`)?.mesh.visible;
    change(id,{district,construction:null,visible:false});
    const memory=onPlot(id).join()==='memory:eiffel'&&!painted();
    change(id,{hidden:true});
    const hidden=!onPlot(id).length&&!painted();
    change(id,{visible:true,hidden:false});
    change(id,{pillaged:true});
    const rebuilt=onPlot(id).join()==='eiffel'&&!painted();
    change(id,{pillaged:false});
    const districtSite=r.game.map.tiles[campus].district;
    change(campus,{district:null,construction:{...districtSite,stage:'building'}});
    const construction=onPlot(campus).join()==='building:campus'&&
      l.models.get('building:campus').material.map===l.models.get('campus').material.map;
    change(campus,{district:districtSite,construction:null,pillaged:true});
    const ruin=l.models.get('ruin:campus');
    const wreck=onPlot(campus).join()==='ruin:campus'&&masked(campus)&&ruin.material.depthWrite&&
      ruin.geometry.boundingBox.max.y<l.models.get('campus').geometry.boundingBox.max.y;
    change(campus,{visible:false});
    const rememberedRuin=onPlot(campus).join()==='ruin:campus'&&!masked(campus);
    change(campus,{visible:true,pillaged:false});
    const repaired=onPlot(campus).join()==='campus'&&masked(campus)&&!l.batches.get('ruin:campus').visible;
    const damageTown=hp=>{
      const state=structuredClone(r.game);
      state.cities.find(c=>c.tile===town).hp=hp;r.setState(state);draw();
      return onPlot(town);
    };
    const scorched=damageTown(115);
    const burning=scorched.includes('damaged:city-modern')&&scorched.includes('embers')&&masked(town);
    const collapsed=damageTown(44).join()==='ruin:city-modern'&&masked(town);
    const restored=damageTown(200).join()==='city-modern'&&masked(town);
    const houses=()=>[...l.streets.sites].flatMap(([key,sites])=>key==='linden'?[]:
      sites.filter(s=>s.id===town).map(s=>s.matrix.elements.join(',')));
    const resize=population=>{
      const world=structuredClone(r.game);
      world.cities.find(c=>c.tile===town).population=population;
      r.setState(world);draw();return houses();
    };
    const small=resize(4),large=resize(16);
    const stable=small.length>0&&small.length<large.length&&small.every(s=>large.includes(s));
    change(town,{visible:false});
    const fog=!houses().length;
    change(town,{visible:true});
    const back=houses().length===large.length;
    focusPlot(town,1.1);
    const distant=!l.streets.sites.size&&[...l.streets.batches.values()].every(m=>!m.visible);
    return {completed,scaffold,hiddenWork,memory,hidden,rebuilt,construction,wreck,rememberedRuin,repaired,
      burning,collapsed,restored,stable,fog,back,distant};
  },{id:slots.eiffel,town:slots['city-modern'],campus:slots.campus});
  for(const [caseName,pass] of Object.entries(lifecycle))assert(pass,'Wonder/street lifecycle: '+caseName);
  console.log('PASS distinct wonder and district stages, city collapse, repair, memory, fog, stable residential growth and distant view');
  await page.evaluate(([id,z])=>focusPlot(id,z),[center,exhibitionZoom]);
  const checks=await page.evaluate(({slots,center,empty,zoom})=>{
    const plots=r.game.map.tiles,library=plots[slots.library].district;
    const capacity=()=>[...l.batches.values()].reduce((a,b)=>a+b.instanceMatrix.count,0);
    // Each newly encountered miniature gets a reusable batch on first view.
    focusPlot(center,.93);focusPlot(center,zoom);
    const start=capacity();
    for(let i=0;i<3;i++){focusPlot(center,.93);focusPlot(center,zoom);}
    const bounded=start===capacity();
    change(slots.library,{district:{...library,stage:'university'}});
    const upgraded=onPlot(slots.library);
    change(slots.ruin,{ruin:false});const cleared=onPlot(slots.ruin);
    change(slots.wheat,{visible:false});const remembered=onPlot(slots.wheat);
    r.showResources=false;r.dirty=true;draw();
    const resourceOff=!masked(slots.copper)&&!onPlot(slots.copper).length;
    r.showResources=true;r.dirty=true;draw();
    const resourceOn=masked(slots.copper)&&onPlot(slots.copper)[0]==='copper';
    const seam=plots.find(t=>t.col===0&&t.terrain==='plains'&&!t.cityState);
    change(seam.id,{...empty,improvement:'farm'});
    const p=r.position(seam);r.cam={x:r.cameraBounds.right-4,y:p.y};r.dirty=true;draw();
    const copies=l.sites.get('farm')?.filter(s=>s.id===seam.id&&Math.abs(s.matrix.elements[12]-p.x-r.cameraBounds.period)<.01).length;
    const cropRows=offset=>[...l.streets.sites].flatMap(([key,sites])=>key.startsWith('ears:')?
      sites.filter(s=>s.id===seam.id).map(s=>{
        const a=[...s.matrix.elements];a[12]-=offset;
        return key+':'+a.map(n=>n.toFixed(6)).join(',');
      }):[]).sort();
    const wrapped=cropRows(r.cameraBounds.period);
    focusPlot(seam.id,2.6);
    const sameRows=wrapped.length>0&&JSON.stringify(cropRows(0))===JSON.stringify(wrapped);
    change(seam.id,{visible:false});
    const memoryClear=cropRows(0).length===0;
    change(seam.id,{hidden:true});
    const fogClear=cropRows(0).length===0;
    return {upgraded,cleared,remembered,resourceOff,resourceOn,bounded,copies,sameRows,memoryClear,fogClear};
  },{slots,center,empty,zoom:exhibitionZoom});
  assert.deepEqual(checks,{upgraded:['university'],cleared:[],remembered:['memory:wheat'],resourceOff:true,resourceOn:true,bounded:true,copies:1,
    sameRows:true,memoryClear:true,fogClear:true});
  console.log('PASS all',RIVERLANDS.length,'routed, upgrade, removal, resource switch, bounded zoom and seam');
  const woods=await page.evaluate(({slots,empty})=>{
    const tile=r.game.map.tiles.find(t=>t.col===0&&t.terrain==='plains'&&!t.cityState);
    change(tile.id,{...empty,feature:'jungle'});
    const p=r.position(tile);
    const crowns=(group,x)=>group.children.flatMap(m=>{
        if(!m.visible||m.geometry?.userData.canopy!=='jungle')return [];
        if(m.geometry.drawRange.count<m.geometry.index.count)throw Error('Missing close-up jungle fringe');
      const a=m.instanceMatrix.array,c=m.instanceColor.array,out=[];
      for(let i=0;i<m.count;i++){
        if(Math.hypot(a[i*16+12]-x,a[i*16+14]-p.y)>30)continue;
        out.push([...a.slice(i*16,i*16+16),...c.slice(i*3,i*3+3)].join(','));
      }
      return out;
    }).sort();
    focusPlot(tile.id,2.8);
    const initial=crowns(r.terrainGroup,p.x);
    focusPlot(slots.forest,2.8);
    const away=crowns(r.terrainGroup,p.x);
    r.cam={x:r.cameraBounds.right-4,y:p.y};r.dirty=true;draw();
    const copy=crowns(r.worldCopies.get(1).children[0],p.x);
    focusPlot(tile.id,2.8);
    const home=crowns(r.terrainGroup,p.x);
    change(tile.id,{visible:false});
    const memory=crowns(r.terrainGroup,p.x);
    change(tile.id,{hidden:true});
    const hidden=crowns(r.terrainGroup,p.x);
    return {initial,away,copy,home,memory,hidden};
  },{slots,empty});
  assert(woods.initial.length>0);
  assert.deepEqual(woods.away,[]);assert.deepEqual(woods.hidden,[]);
  for(const k of ['copy','home','memory'])assert.deepEqual(woods[k],woods.initial,k);
  console.log('PASS woodland transforms and pigments after pan, wrap, memory and hiding');
  // Exercise real public work orders for both authored and procedural landmarks.
  const works=Object.entries(PRODUCTION).filter(([,s])=>s.kind==='wonder'||s.kind==='district')
    .map(([item,{kind}],i)=>({item,kind,id:(18+Math.floor(i/12))*world.map.width+31+i%12}));
  const heights=new Map();
  for(const stage of ['started','building']){
    await page.evaluate(({world,works,stage,empty,center})=>{
      const tiles=world.map.tiles,city=world.cities[0].id;
      for(const {id,item,kind} of works){
        Object.assign(tiles[id],empty,{owner:0,construction:{city,item,kind,stage}});
      }
      world.cities=world.cities.filter(c=>!tiles[c.tile].construction);
      r.setState(world);focusPlot(center,1.68);
    },{world,works,stage,empty,center});
    await settle();
    const result=await page.evaluate(({works,stage})=>{
      const sizes=[];
      for(const {id,item} of works){
        const expected=stage+':'+item;
        const keys=onPlot(id),batch=l.batches.get(expected);
        if(keys.join()!==expected||!batch?.visible||r.worldSprites.entries.get(`static:0:tile:${id}`)?.mesh.visible)
          throw Error(`${expected} not displayed alone: ${keys}`);
        const {geometry:g}=batch;
        if(!g.index.count||!g.boundingBox.max.toArray().every(Number.isFinite))throw Error('Invalid '+expected);
        {
          // Measure the silhouette, not the pigment: a tower jib sits well
          // above the working floor. No old site should have that overhang.
          const {position,uv}=g.attributes;
          let top=0;
          for(let j=0;j<uv.count;j++)if(uv.getX(j)>=0)top=Math.max(top,position.getY(j));
          const tower=g.boundingBox.max.y-top>10;
          const mayUseTower=['burj_khalifa','sydney_opera','three_gorges_dam','iter_reactor',
            'cern_lhc','spaceport','airport','fast_telescope'].includes(item);
          if(tower!==(mayUseTower&&stage==='building'))throw Error('Unexpected skyline: '+expected);
        }
        sizes.push([item,g.boundingBox.max.y]);
      }
      return {sizes,surface:r.surfaceRevision};
    },{works,stage});
    if(stage==='started')heights.set('surface',result.surface);
    else assert.equal(result.surface,heights.get('surface'),'progress alone must not rebuild the land');
    for(const [item,height] of result.sizes){
      if(stage==='started')heights.set(item,height);
      else assert(height>heights.get(item),`No visible rise for ${item}`);
    }
  }
  console.log('PASS both construction stages for',works.length,'wonders and districts, without rebuilding terrain');
  // Render a second board with the six projected districts and six patron sites.
  const sites=RIVERLANDS.filter(e=>['特色区域','城邦改良'].includes(e.group));
  await page.setViewportSize({width:1192,height:814});
  const cells=await page.evaluate(({world,empty,sites,slots})=>{
    const {tiles,width}=world.map;
    const source=sites.map(({key})=>({...tiles[slots[key]]}));
    for(const tile of tiles)if(tile.row>=13&&tile.row<=32&&tile.col>=28&&tile.col<=46){
      Object.assign(tile,empty,{owner:null,road:false,rail:false});
      if((tile.col===34||tile.col===39)&&tile.row%2)tile.feature='forest';
    }
    world.cities=[];
    const cells=source.map((s,i)=>{
      const id=(20+2*Math.floor(i/4))*width+35+i%4;
      Object.assign(tiles[id],{owner:0,district:s.district,improvement:s.improvement});
      return id;
    });
    r.setState(world);focusPlot(cells[5],4.3);
    r.cam.x=(r.position(tiles[cells[5]]).x+r.position(tiles[cells[6]]).x)/2;
    r.dirty=true;draw();
    return cells;
  },{world,empty,sites,slots});
  await settle();
  assert.deepEqual(await page.evaluate(ids=>ids.map(id=>onPlot(id)),cells),sites.map(e=>[e.key]));
  await shot('precincts');
  const school=cells[1];
  await page.evaluate(id=>change(id,{district:{...r.game.map.tiles[id].district,stage:'library'}}),school);
  await settle();
  assert.deepEqual(await page.evaluate(id=>onPlot(id).sort(),school),['library','seowon']);
  await page.evaluate(id=>change(id,{visible:false}),school);
  await settle();
  assert.deepEqual(await page.evaluate(id=>onPlot(id),school),['memory:seowon']);
  await page.evaluate(id=>change(id,{visible:true,pillaged:true}),school);
  await settle();
  assert.deepEqual(await page.evaluate(id=>onPlot(id),school),['ruin:seowon']);
  await page.evaluate(id=>change(id,{pillaged:false,district:null,
    construction:{kind:'district',item:'campus',variant:'seowon',stage:'building'}}),school);
  await settle();
  assert.deepEqual(await page.evaluate(id=>onPlot(id),school),['building:seowon']);
  await page.evaluate(id=>focusPlot(id,.95),cells[5]);
  await settle();
  assert.deepEqual(await page.evaluate(ids=>ids.map(id=>onPlot(id)),cells.filter(id=>id!==school)),
    sites.filter(e=>e.key!=='seowon').map(e=>['distant:shape:'+e.key]));
  console.log('PASS leader district and city-state relief, institution, memory, pillage and construction');
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(({world,id})=>{r.setState(world);focusPlot(id,2);},{world:valley,id:base.id});
  await settle();
  assert(await page.evaluate(id=>onPlot(id)[0]==='farm'&&masked(id),farm));
  await shot('mobile');
  assert.deepEqual(errors,[]);
  await writeFile(path.join(out,'checks.json'),JSON.stringify({sample,states,atlas,checks},null,2)+'\n');
  console.log('PASS mobile and production CSP');
}finally{
  await browser?.close();server.kill();
}
