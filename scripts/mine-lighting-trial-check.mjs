// Structural A/B parity for the mine atlas path without a browser or asset copies.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(process.cwd()+'/').href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s==='/rules.mjs')return n(${JSON.stringify(root)}+'src/rules.mjs',c);return n(s,c);}`));
const THREE=await import('../web/vendor/three/three.module.js');
const {FACILITY_FRAMES,facilityMeshes,mineLightingBiome}=await import('../web/facility-art.js');
const entries=[
  {frame:'mine',tile:0,x:0,y:4,z:0},
  {frame:'mine',tile:1,x:60,y:6,z:0},
  {frame:'mine',tile:2,x:120,y:5,z:0},
  {frame:'holy',tile:3,x:180,y:3,z:0},
  {frame:'farm',tile:4,x:240,y:5,z:0},
  {frame:'mine',tile:5,x:300,y:5,z:0,remembered:true},
  {frame:'mine',tile:6,x:360,y:5,z:0},
];
const tiles=['grass','desert','snow','grass','grass','snow','snow'].map((terrain,id)=>({terrain,hidden:id===6}));
const texture=new THREE.Texture({width:1536,height:1024});
const renderer=enabled=>({game:{map:{tiles}},structureLightingTrial:enabled,structureGroup:new THREE.Group(),facilityTexture:texture,
  facilityBounds:FACILITY_FRAMES.map((_,i)=>({left:i%6*256+5,right:i%6*256+250,top:Math.floor(i/6)*256+7,bottom:Math.floor(i/6)*256+241})),
  surfaceHeight:(x,z)=>3+x*.015+z*.04});
const off=renderer(false),on=renderer(true);
facilityMeshes(off,entries);facilityMeshes(on,entries);
assert.deepEqual(mineLightingBiome({terrain:'tundra'}),3);
assert.deepEqual(mineLightingBiome({terrain:'desert'}),2);
assert.deepEqual(mineLightingBiome({terrain:'grass'}),1);
assert.deepEqual(mineLightingBiome({terrain:'snow',hidden:true}),0);
assert.deepEqual(off.facilityMineLightingCounts,{moss:0,sand:0,snow:0});
assert.deepEqual(on.facilityMineLightingCounts,{moss:1,sand:1,snow:1});
assert.deepEqual(on.tileStructureDepths,off.tileStructureDepths);
assert.equal(on.structureGroup.children.length,off.structureGroup.children.length);
for(const [i,b] of on.structureGroup.children.entries()){
  const a=off.structureGroup.children[i];
  for(const prop of ['renderOrder','castShadow'])assert.equal(a[prop],b[prop]);
  for(const name of ['position','normal','uv'])assert.deepEqual(a.geometry.getAttribute(name).array,b.geometry.getAttribute(name).array);
  for(const prop of ['map','alphaTest','opacity','depthWrite','depthTest','side'])assert.equal(a.material[prop],b.material[prop]);
}
const tinted=on.structureGroup.children.find(m=>m.userData.mineLightingTrial);
const appearance=tinted.geometry.getAttribute('mineLighting'),modes=entries.filter(e=>!e.remembered&&e.frame!=='farm').flatMap((_,i)=>Array(6).fill([1,2,3,0,0][i]));
assert.deepEqual(Array.from({length:appearance.count},(_,i)=>appearance.getZ(i)),modes);
assert.equal(on.structureGroup.children.filter(m=>m.geometry.getAttribute('mineLighting')).length,1);
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};
tinted.material.onBeforeCompile(shader);assert.match(shader.vertexShader,/vMineLighting=mineLighting/);
assert.match(shader.fragmentShader,/if\(vMineLighting\.z>\.5\)/);assert.doesNotMatch(shader.fragmentShader,/diffuseColor\.a\s*=/);
console.log('Mine lighting A/B PASS: three terrain modes; mesh count, depth, position, UVs, atlas and alpha unchanged.');
