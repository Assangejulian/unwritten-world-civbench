// node scripts/facility-condition-check.mjs
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hooks=registerHooks({resolve(spec,ctx,next){return next(spec==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:spec,ctx);}});
const {cityBodyCondition,tileBodyCondition}=await import('../web/facility-condition.js');
const {FACILITY_FRAMES,MODERNIZATION_FRAMES,facilityMeshes,facilityFrame}=await import('../web/facility-art.js');
const {EXPANSION_FACILITY_FRAMES}=await import('../web/facility-expansion.js');
const {uniqueDistrictKey,WONDER_STRUCTURE_ART,UNIQUE_STRUCTURE_ART,CIV6_DISTRICT_ART}=await import('../web/unique-structures.js');
const {structureTileKey}=await import('../web/map-render-cache.js');
const {BUILDINGS,WONDERS}=await import('../src/rules.mjs');
const THREE=await import('../web/vendor/three/three.module.js');
hooks.deregister();
assert.deepEqual([200,160,159,80,79,0,null,undefined].map(hp=>cityBodyCondition({hp})),[0,0,1,1,2,2,0,0]);
assert.equal(cityBodyCondition({hp:1,remembered:true}),0);
assert.equal(tileBodyCondition({improvement:'mine',roadPillaged:true}),0);
assert.equal(tileBodyCondition({district:{kind:'wonder'},pillaged:true}),0);
assert.equal(tileBodyCondition({district:{kind:'district'},pillaged:true}),2);
assert.equal(structureTileKey({road:true,visible:true}),structureTileKey({road:true,visible:false}));
for(const base of [{improvement:'farm'},{district:{kind:'district',item:'industrial'}},{district:{kind:'wonder',item:'pyramids'}}]){
  assert.notEqual(structureTileKey({...base,visible:true}),structureTileKey({...base,visible:false}));
  assert.equal(structureTileKey({...base,hidden:true}),'');
}
const d={kind:'district',item:'campus',stage:'jiphyeonjeon'}, other={buildings:['library','lab']};
assert.equal(uniqueDistrictKey({district:d},other),'jiphyeonjeon');
assert.equal(uniqueDistrictKey({district:d,visible:false},null),'jiphyeonjeon');
assert.equal(uniqueDistrictKey({district:d,hidden:true},other),null);
assert.equal(uniqueDistrictKey({district:{...d,stage:'library'},visible:false},{buildings:['jiphyeonjeon']}),null);
assert.equal(facilityFrame({district:{item:'campus'},visible:false},other),'campus');
assert.deepEqual(Object.keys(WONDER_STRUCTURE_ART).sort(),Object.keys(WONDERS).sort());
for(const k of [...Object.keys(UNIQUE_STRUCTURE_ART),...Object.keys(CIV6_DISTRICT_ART)])assert(BUILDINGS[k],k);
for(const [atlas,frames,boundsKey,textureKey] of [
 ['base',FACILITY_FRAMES,'facilityBounds','facilityTexture'],['modern',MODERNIZATION_FRAMES,'modernizationBounds','modernizationTexture'],
 ['expansion',EXPANSION_FACILITY_FRAMES,'expansionFacilityBounds','expansionFacilityTexture'],
]){
 const texture=new THREE.Texture();texture.image={width:640,height:512};
 const r={[textureKey]:texture,[boundsKey]:frames.map((_,i)=>({left:i%6*100,right:i%6*100+80,top:Math.floor(i/6)*96,bottom:Math.floor(i/6)*96+75})),structureGroup:new THREE.Group(),surfaceHeight:()=>2,mapSurfaceLight:true};
 const entries=frames.flatMap((frame,i)=>[false,true].flatMap(remembered=>(frame.startsWith('city-')?[0,1,2]:[0,2]).map(condition=>({frame,condition,remembered,x:10+i*2,y:2,z:12,tile:i}))));
 facilityMeshes(r,entries,atlas);
 for(const mesh of r.structureGroup.children){
  const {remembered,facilityCondition:level}=mesh.userData;
  const geo=mesh.geometry,wear=geo.getAttribute('conditionUV');
  assert.equal(!!wear,!!level);assert.equal(mesh.material.map,texture);
  const shader={fragmentShader:'#include <map_fragment>\n#include <alphatest_fragment>\n#include <alphahash_fragment>',vertexShader:'#include <begin_vertex>',uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  assert.equal(shader.fragmentShader.includes('vec3 charcoal'),!!level);
  assert.equal(shader.fragmentShader.includes('diffuseColor.rgb=vec3(dot'),remembered);
  assert.equal(mesh.material.opacity,remembered?.65:1);assert(!(remembered&&mesh.castShadow));
  if(level){assert.equal(wear.count,geo.getAttribute('position').count);assert(Array.from(wear.array).every(x=>x>=0&&x<=1));}
  if(remembered&&level)assert(shader.fragmentShader.indexOf('vec3 charcoal')<shader.fragmentShader.indexOf('diffuseColor.rgb=vec3(dot'));
 }
}
console.log('PASS healthy, damaged, critical, repaired and remembered states across 3 facility atlases; unique-stage routing and complete authored wonder mapping');
