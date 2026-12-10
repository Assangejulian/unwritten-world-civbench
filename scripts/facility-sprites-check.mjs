import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
const hooks=registerHooks({resolve(specifier,context,next){
  if(specifier==='/rules.mjs')return next(new URL('../src/rules.mjs',import.meta.url).href,context);
  return next(specifier,context);
}});
const {facilityFrame,facilityPlacement,facilityMeshes}=await import('../web/facility-art.js');
const {EXPANSION_FACILITY_FRAMES,checkedExpansionBounds,isExpansionFacility}=await import('../web/facility-expansion.js');
const {structureTileKey}=await import('../web/map-render-cache.js');
const THREE=await import('../web/vendor/three/three.module.js');
hooks.deregister();

const root=new URL('../web/assets/modernization/',import.meta.url);
const data=JSON.parse(fs.readFileSync(new URL('facility-expansion.json',root),'utf8'));
const art=fs.readFileSync(new URL('facility-expansion.webp',root));
assert.equal(art.toString('ascii',0,4),'RIFF');
assert.equal(art.toString('ascii',8,12),'WEBP');
assert.equal(art.toString('ascii',12,16),'VP8X');
assert(art[20]&16,'Atlas must carry real alpha, not painted background/shadows');
const size={width:art.readUIntLE(24,3)+1,height:art.readUIntLE(27,3)+1};
const bounds=checkedExpansionBounds(data,size);
assert(art.length<175*1024,'Keep compressed atlas smaller than 175 KiB');
assert.throws(()=>checkedExpansionBounds({...data,width:data.width+1},size));
assert.throws(()=>checkedExpansionBounds({...data,frames:data.frames.map((b,i)=>i===1?{...data.frames[0],frame:b.frame}:b)},size),/Overlapping/);
assert.deepEqual(EXPANSION_FACILITY_FRAMES,['hydroplant','windplant','solarplant','neighborhood','nationalpark']);
assert.equal(isExpansionFacility('aqueduct'),false);
const texture=new THREE.Texture();texture.image=size;
const renderer={expansionFacilityBounds:bounds,expansionFacilityTexture:texture,structureGroup:new THREE.Group(),
 surfaceHeight:(x,z)=>12+Math.sin(x/4)*4+Math.sin(z/8)*5,mapSurfaceLight:true,tileStructureDepths:new Map()};
const entries=[];
for(const [i,frame] of EXPANSION_FACILITY_FRAMES.entries()){
  const district={item:i<3?'industrial':frame},city={buildings:i<3?['factory',frame]:[]};
  assert.equal(facilityFrame({district},city),frame);
  assert(facilityPlacement(frame,2).width<facilityPlacement(frame,0).width,'crowded plots remain compact');
  const visible={district:{...district,stage:frame},visible:true};
  assert.notEqual(structureTileKey(visible),structureTileKey({...visible,visible:false}));
  assert.equal(structureTileKey({...visible,hidden:true}),'');
  const x=55+70*i,z=63;entries.push({frame,x,z,y:renderer.surfaceHeight(x,z),tile:i,remembered:i===4});
}
facilityMeshes(renderer,entries,'expansion');
assert.deepEqual(Object.values(renderer.expansionFacilityFrameCounts),[1,1,1,1,1]);
assert.equal(renderer.tileStructureDepths.size,5);
assert.equal(renderer.structureGroup.children.length,2,'batch sprites by visibility in a map area');
const visible=renderer.structureGroup.children.find(m=>!m.userData.remembered);
const remembered=renderer.structureGroup.children.find(m=>m.userData.remembered);
for(const mesh of [visible,remembered]){
  assert(!mesh.isInstancedMesh,'static atlas contains single planes, not building models');
  assert(mesh.material.depthTest&&mesh.material.depthWrite&&mesh.material.alphaTest>0);
  assert.equal(mesh.material.map,texture);
  assert.equal(mesh.name,'facility-expansion-atlas');
  assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
}
assert.equal(visible.geometry.attributes.position.count,4*6,'two triangles per cutout');
assert.equal(remembered.geometry.attributes.position.count,6);
assert.equal(visible.castShadow,true);assert.equal(remembered.castShadow,false);
console.log('PASS five transparent 2D sprites, size and frame validation, slope depth, compact placement, batched draw and no fog-memory shadow');
