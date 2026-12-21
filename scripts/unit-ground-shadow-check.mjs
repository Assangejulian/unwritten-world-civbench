import assert from 'node:assert/strict';
import {register} from 'node:module';
const rules=new URL('../src/rules.mjs',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s==='/rules.mjs')return n(${JSON.stringify(rules)},c);return n(s,c);}`));
const {unitShadowFootprint,surfaceUnitShadowFootprint,UnitGroundShadows}=await import('../web/unit-ground-shadow.js');
const {MAP_SUN}=await import('../web/map-surface-light.js');
const {Scene}=await import('../web/vendor/three/three.module.js');
const flat=()=>12,up=x=>12+x*.55,down=x=>12-x*.55;
const cast=(fn,sun=MAP_SUN)=>unitShadowFootprint(0,0,21,6.5,5,sun,fn);
const [f,u,d]=[flat,up,down].map(fn=>cast(fn));
assert(u.reach<f.reach&&f.reach<d.reach);
assert(f.tip[0]>0&&f.tip[1]>0);
assert(cast(flat,[420,680,530]).tip.every(x=>x<0));
for(const [foot,fn] of [[f,flat],[u,up],[d,down]])for(let i=0;i<foot.vertices.length;i+=7){
  const [x,y,z]=foot.vertices.slice(i,i+3);assert(Math.abs(y-fn(x,z)-.38)<1e-9);
}
const clipped=cast((x,z)=>x+z>9?null:12);
assert(clipped.clipped&&clipped.reach<f.reach);
for(let i=0;i<clipped.vertices.length;i+=7)assert(clipped.vertices[i]+clipped.vertices[i+2]<=9);
assert.equal(cast(()=>null),null);
const renderer={scene:new Scene(),terrainRevision:1,cam:{x:0,y:0},zoom:1,surfaceHeight:flat,tileAtWorld:()=>({terrain:'grass',visible:true})};
const batch=new UnitGroundShadows(renderer,MAP_SUN);
const draw=(x=0,offset=0)=>{batch.begin();batch.add(3,x,0,false,offset);batch.end();return batch.stats;};
const first=draw();assert.equal(first.solves,1);assert.equal(first.casters,1);assert(first.triangles>0);
renderer.zoom=3;renderer.cam={x:80,y:100};const camera=draw();
assert.deepEqual(first.samples,camera.samples);assert.equal(camera.solves,0);
assert.equal(draw(0,100).samples[0].tip[0],first.samples[0].tip[0]+100);
const moved=draw(6);assert.notDeepEqual(moved.samples,first.samples);
renderer.unitShadowFogRevision=1;renderer.tileAtWorld=()=>({terrain:'grass',visible:false});
assert.equal(draw(6).casters,0);
console.log('Unit shadows: slope contact, sun direction, wrapping, camera cache, pose motion and fog all passed',u.reach,f.reach,d.reach);

const tracked=unitShadowFootprint(4,8,24,8.4,6.4,MAP_SUN,up,true);
assert.equal(tracked.contact.x,4);
assert(tracked.contact.halfWidth>tracked.contact.halfDepth*3);
assert(tracked.tip[0]>tracked.contact.x&&tracked.tip[1]>tracked.contact.z);
let core=0,trail=0,maxX=-Infinity,minX=Infinity;
for(let i=0;i<tracked.vertices.length;i+=7){
  const [x,y,z,u,v,reach,mode]=tracked.vertices.slice(i,i+7);
  assert(Math.abs(y-up(x,z)-.38)<1e-9);
  if(mode===2){core++;maxX=Math.max(x,maxX);minX=Math.min(x,minX);assert(Math.abs(z-tracked.contact.z)<=tracked.contact.halfDepth+1e-9);}
  if(mode===1){trail++;assert(reach>0);}
}
assert(core>0&&trail>0);assert(Math.abs((maxX+minX)*.5-tracked.contact.x)<1e-9);
console.log('Tracked shadow: centered wide contact mesh, narrower trailing channel, terrain height parity passed');

const sea=(x,z)=>z>-12&&z<12?0:null;
const shipShadow=surfaceUnitShadowFootprint(0,0,MAP_SUN,sea,{kind:'sea',heading:0});
const cargoShadow=surfaceUnitShadowFootprint(0,0,MAP_SUN,sea,{kind:'transport',heading:0,large:true});
assert(shipShadow.vertices.length>0&&cargoShadow.vertices.length>0&&cargoShadow.reach>shipShadow.reach);
for(const item of [shipShadow,cargoShadow])for(let i=0;i<item.vertices.length;i+=7){
  const [x,y,z,u,v,alt,mode]=item.vertices.slice(i,i+7);
  assert(sea(x,z)===0&&y===.20&&mode===3);
}
assert.equal(surfaceUnitShadowFootprint(0,14,MAP_SUN,sea,{kind:'sea'}),null);
const flying=(height,kind='air',receiver=flat)=>surfaceUnitShadowFootprint(0,0,MAP_SUN,receiver,{kind,heading:0,height});
const low=flying(20),high=flying(54),park=flying(0),hover=flying(54,'drone');
assert(park.reach===0&&high.reach>low.reach*2);
assert(high.tip[0]>low.tip[0]&&high.tip[1]>low.tip[1]);
assert.equal(flying(60,'air',(x,z)=>x+z>22?null:7),null);
assert(high.vertices[6]===4&&hover.vertices[6]===5);
const mixed=(x,z)=>x>9?0:.35*x;
const overShore=flying(20,'air',mixed);assert(overShore.vertices.length>0);
for(let i=0;i<overShore.vertices.length;i+=7){
  const [x,y,z]=overShore.vertices.slice(i,i+3);assert(Math.abs(y-mixed(x,z)-.35)<1e-9);
}
renderer.tileAtWorld=()=>({terrain:'coast',visible:true});renderer.surfaceHeight=()=>0;renderer.unitShadowFogRevision++;
batch.begin();batch.add(33,0,0,false,0,false,{kind:'sea',height:0,heading:0});batch.add(32,0,0,false,0,false,{kind:'air',height:32,heading:0});batch.end();
assert.deepEqual(batch.stats.samples.map(s=>s.kind),['sea','air']);assert(batch.stats.triangles>0);
console.log('Ships, transports, flight height, water/land receivers, fog and batching passed');

// Inspect the receiver mesh, not just the reported heading. The long axis
// must rotate with the rig, without rotating the sun's cast direction.
function extents({vertices},mode){
  const points=[];
  for(let i=0;i<vertices.length;i+=7)if(vertices[i+6]===mode)points.push(vertices.slice(i,i+3));
  return [0,2].map(axis=>{
    const coords=points.map(p=>p[axis]);
    return Math.round(Math.max(...coords)-Math.min(...coords));
  });
}
const bow=surfaceUnitShadowFootprint(0,0,MAP_SUN,flat,{kind:'sea',hull:28,keel:true,heading:Math.PI/2});
assert.deepEqual(extents(bow,3),[12,56]);
const road={terrain:'grass',visible:true,road:true};
renderer.tileAtWorld=()=>road;
const motor=heading=>{
  batch.begin();
  batch.add('motor',0,0,false,0,true,{kind:'walker',vehicle:true,height:14,trackLength:12,trackBreadth:6,heading});
  batch.end();return batch.instances[0].entry.footprint;
};
const across=motor(0),along=motor(Math.PI/2);
assert.deepEqual(extents(across,2),[24,12]);
assert.deepEqual(extents(along,2),[12,24]);
assert.deepEqual(across.tip,along.tip);
assert(along.vertices[1]>.48);
assert.equal(motor(Math.PI/2),along);
road.roadPillaged=true;renderer.structureRevision=1;
assert(motor(Math.PI/2).vertices[1]<.48);
console.log('PASS directional track and keel contacts, road clearance and cache invalidation');

const {unitShadowCalibration}=await import('../web/unit-shadow-calibration.js');
const {UNITS}=await import('../src/rules.mjs');
const {UNIQUE_UNITS}=await import('../src/unique-content.mjs');
assert.equal(Object.keys(UNIQUE_UNITS).length,25);
for(const type of Object.keys(UNIQUE_UNITS))assert(UNITS[type]);
const offsets=['destroyer','missilecruiser','assaultship','mechanized','modernarmor','rocketartillery','bomber','jetfighter'];
for(const type of offsets){
  const a=unitShadowCalibration(type,null,1),b=unitShadowCalibration(type,null,-1);
  assert(a&&b&&a.x!==0&&a.x===-b.x&&a.z===b.z);
}
for(const type of ['dharma_elephant','maurya_war_elephant','hwacha','maryannu_chariot']){
  const a=unitShadowCalibration(type,null);
  const profile=unitShadowFootprint(0,0,21,8,6,MAP_SUN,flat,false,a.contact);
  assert(a.contact>14.5&&profile.contact.halfWidth===a.contact);
}
assert(unitShadowCalibration('ptolemaic_flagship',null).hull>unitShadowCalibration('sea_dog',null).hull);
assert.equal(unitShadowCalibration('warrior',null),null);
assert.deepEqual(unitShadowCalibration('tank','cargo'),unitShadowCalibration('builder','cargo'));
console.log('Roster calibration: specialty contacts, long hulls, mirrored offsets and embarkation profiles passed');

const indexedRenderer={scene:new Scene(),terrainRevision:1,surfaceHeight:flat,tileAtWorld:()=>({terrain:'grass',visible:true})};
const indexed=new UnitGroundShadows(indexedRenderer,MAP_SUN),geo=indexed.mesh.geometry;
const drawIndexed=(units)=>{
  indexed.begin();
  for(const [id,x,offset=0] of units)indexed.add(id,x,0,false,offset);
  indexed.end();
  return {...indexed.stats};
};
const readIndices=()=>Array.from(geo.index.array.slice(0,geo.drawRange.count));
const readVertices=()=>Array.from(geo.attributes.position.array.slice(0,indexed.vertexCount*3));
const acknowledgeUploads=()=>{for(const attr of [...Object.values(geo.attributes),geo.index])attr.onUploadCallback();};
const initial=drawIndexed([[1,0],[2,20],[3,40]]);
assert(geo.index.array instanceof Uint16Array);
assert.equal(initial.vertices,135);
assert.equal(initial.triangles,192);
assert.deepEqual(readIndices().slice(0,12),[0,1,2,2,1,3,1,4,3,3,4,5]);
const initialIndices=readIndices(),initialVertices=readVertices();
acknowledgeUploads();
assert.equal(drawIndexed([[1,0],[2,20],[3,40]]).updatedBytes,0);
const next=drawIndexed([[1,0],[2,20],[3,41]]);
assert.equal(next.solves,1);
assert.equal(next.updatedBytes,45*7*4);
assert.deepEqual(geo.attributes.position.updateRanges,[{start:270,count:135}]);
assert.deepEqual(geo.index.updateRanges,[]);
assert.deepEqual(readIndices(),initialIndices);
assert.deepEqual(readVertices().slice(0,270),initialVertices.slice(0,270));
assert.notDeepEqual(readVertices().slice(270),initialVertices.slice(270));
// If another unit moves before rendering, the unsent earlier vertices remain queued.
drawIndexed([[1,1],[2,20],[3,41]]);
assert.deepEqual(geo.attributes.position.updateRanges,[{start:0,count:405}]);
acknowledgeUploads();
const shifted=drawIndexed([[1,1,100],[2,20],[3,41]]);
assert.equal(shifted.solves,0);
assert.equal(shifted.updatedBytes,45*7*4);
assert(Math.abs(geo.attributes.position.getX(0)-initialVertices[0]-101)<.0001);
// Removing a caster shifts later indices/vertices; empty batches hide without leaving a stale draw range.
assert.equal(drawIndexed([[2,20],[3,41]]).triangles,128);
assert.equal(Math.max(...readIndices()),89);
assert.equal(drawIndexed([]).triangles,0);
assert.equal(geo.drawRange.count,0);
assert.equal(indexed.mesh.visible,false);
assert.equal(drawIndexed([[3,41]]).triangles,64);
assert.equal(Math.max(...readIndices()),44);
console.log('Indexed batch: same triangle order; moving one of three only queues 1,260 bytes, idle queues zero; unconsumed ranges, wrapping, shrinking and reappearing passed');

// One receiver cache for foot soldiers, mounted ranks and equipment.
renderer.tileAtWorld=()=>({terrain:'grass',visible:true});
renderer.surfaceHeight=flat;
renderer.sky={altitudeStep:16};renderer.sun={intensity:2.5};
const ranks=(heading=0)=>{
  batch.begin();
  for(let i=0;i<3;i++)batch.add('rank'+i,i*8,0,i===1,0,false,{kind:'walker',height:14,heading,vehicle:i===2,hull:8});
  batch.end();
  return batch.stats;
};
const noon=ranks();
assert.equal(noon.casters,3);
assert.deepEqual(batch.instances.map(i=>i.entry.footprint.vertices[6]),[6,7,8]);
assert.equal(ranks(1).updatedBytes,0);
renderer.sky.altitudeStep=10;renderer.sun.intensity=1;
const dusk=ranks();
assert.equal(dusk.solves,3);assert(dusk.samples[0].reach>noon.samples[0].reach);
assert(batch.mesh.material.uniforms.sunStrength.value<.5);
assert.equal(ranks().updatedBytes,0);
console.log('PASS rank contours, instanced cache and sky elevation');
