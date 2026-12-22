// Standalone geometry and symbol coverage. No game server, save or driver.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {RESOURCES,resourceImprovement} from '../src/rules.mjs';
import * as T from '../web/vendor/three/three.module.js';
import {RESOURCE_MARKS} from '../web/resource-badges.js';
import {isMarineResource} from '../web/marine-models.js';
const hooks=registerHooks({resolve(spec,ctx,next){
  return next(spec==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:spec,ctx);
}});
const {populateResources,resourceSceneryVisible,RESOURCE_FRAMES}=await import('../web/resource-art.js');
const {FIELD_RESOURCES}=await import('../web/resource-models.js');
hooks.deregister();

const keys=Object.keys(RESOURCES);
assert.deepEqual(Object.keys(RESOURCE_MARKS).sort(),[...keys].sort());
assert.equal(new Set(Object.values(RESOURCE_MARKS).map(mark=>mark.path)).size,keys.length);
for(const key of keys){
  assert.equal(RESOURCE_MARKS[key].kind,RESOURCES[key].category,key);
  assert(RESOURCE_MARKS[key].facets.length>0,key);
  assert(FIELD_RESOURCES.has(key)||isMarineResource(key)||RESOURCE_FRAMES.includes(key)||key==='copper',key);
}
const sites=[];
for(const resource of keys){
  if(!FIELD_RESOURCES.has(resource)&&!isMarineResource(resource))continue;
  const t={id:sites.length,resource,terrain:isMarineResource(resource)?'coast':'grass'};
  sites.push(t,{...t,id:t.id+1,visible:false});
  assert(resourceSceneryVisible(t));
  assert(!resourceSceneryVisible({...t,hidden:true}));
  assert(!resourceSceneryVisible({...t,improvement:resourceImprovement(t)}));
  if(isMarineResource(resource))assert(!resourceSceneryVisible({...t,terrain:'plains'}));
}
sites.push({id:sites.length,resource:'amber',terrain:'coast'});
const renderer={game:{map:{tiles:sites}},resourceGroup:new T.Group(),
  position:t=>({x:t.id*60,y:5}),heightAt:()=>4,surfaceHeight:(x,z)=>4+z*.21};
populateResources(renderer);
assert.equal(renderer.resourceFrameCounts.amber,3);
assert.equal(renderer.resourceFrameCounts.pearls,2);
assert.equal(renderer.resourceFrameCounts.whales,2);
let near=0,far=0;
for(const key of new Set(sites.map(t=>t.resource))){
  const prefix=isMarineResource(key)?'marine-':'field-';
  const batches=renderer.resourceGroup.children.filter(m=>m.name===prefix+key);
  assert.equal(batches.length,2,key);
  const high=batches.find(m=>m.userData.minZoom),low=batches.find(m=>m.userData.maxZoom);
  assert.equal(high.userData.minZoom,low.userData.maxZoom);
  assert(high.geometry.index.count>low.geometry.index.count,key);
  near+=high.geometry.index.count/3;
  far+=low.geometry.index.count/3;
  for(const mesh of batches){
    const g=mesh.geometry;
    assert(mesh.isInstancedMesh&&mesh.userData.trimScenery);
    assert.equal(mesh.count,renderer.resourceFrameCounts[key]);
    assert(Number.isFinite(mesh.boundingSphere.radius));
    assert(mesh.instanceMatrix.array.every(Number.isFinite));
    assert(g.index.array.every(i=>i<g.attributes.position.count));
    for(const attr of Object.values(g.attributes)){
      assert.equal(attr.count,g.attributes.position.count);
      assert(attr.array.every(Number.isFinite));
    }
    g.computeBoundingBox();
    const b=g.boundingBox;
    assert(Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.min.z),Math.abs(b.max.z))<22,key);
    assert(b.max.y>1&&b.max.y<20,key);
  }
}
for(const t of sites)t.improvement=resourceImprovement(t);
renderer.resourceGroup.clear();populateResources(renderer);
assert.equal(renderer.resourceGroup.children.length,0);
console.log('PASS resource marks, instancing, bounds, improved and hidden sites',{symbols:keys.length,near,far});
