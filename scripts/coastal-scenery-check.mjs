import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import * as THREE from '../web/vendor/three/three.module.js';
import {RESOURCES} from '../src/rules.mjs';

// Keep the pre-test bytes in memory, not a copy of a private save in output/.
const artOnly=process.argv.includes('--art-only');
const savePath=process.env.CIV_TEST_SAVE||new URL('../saves/autosave.json',import.meta.url);
const before=artOnly?null:await readFile(savePath);

// Load browser modules without a DOM, using their actual geometry and visibility logic.
const hooks=registerHooks({resolve(spec,ctx,next){return next(spec==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:spec,ctx);}});
const {resourceSceneryVisible,populateResources,RESOURCE_FRAMES}=await import('../web/resource-art.js'),{shoreProfile,groundMaterial}=await import('../web/terrain-art.js');
hooks.deregister();
const checks=[],metrics={},pass=name=>{checks.push(name);console.log('PASS '+name);};
for(const [resource,spec]of Object.entries(RESOURCES)){
  const tile={resource,terrain:spec.improvement==='fishery'?'coast':'grass',cityId:null,district:null,improvement:null};assert(resourceSceneryVisible(tile));
  assert(!resourceSceneryVisible({...tile,improvement:spec.improvement}));assert(!resourceSceneryVisible({...tile,improvement:'lumbermill'}));assert(!resourceSceneryVisible({...tile,hidden:true}));assert(!resourceSceneryVisible({...tile,cityId:0}));assert(!resourceSceneryVisible({...tile,district:{item:'campus'}}));
}
assert(!resourceSceneryVisible({resource:'fish',terrain:'grass'}));pass('Every completed improvement hides resource scenery; hidden, city, district, and dry fish plots stay clear');
const image={width:1280,height:1280},renderer={resourceReady:true,resourceTexture:new THREE.Texture(image),resourceBounds:RESOURCE_FRAMES.map((_,i)=>({left:i%4*320,right:i%4*320+320,top:Math.floor(i/4)*320,bottom:Math.floor(i/4)*320+320})),resourceGroup:new THREE.Group(),position:t=>({x:t.id*65,y:0}),heightAt:()=>3,game:{map:{tiles:RESOURCE_FRAMES.map((resource,id)=>({id,resource,terrain:resource==='fish'?'coast':'grass'}))}}};
renderer.surfaceHeight=renderer.heightAt;
for(const resource of ['crabs','turtles'])renderer.game.map.tiles.push({id:renderer.game.map.tiles.length,resource,terrain:'coast'});
populateResources(renderer);
const vertices=renderer.resourceGroup.children.filter(mesh=>mesh.name==='resource-atlas').reduce((sum,mesh)=>sum+mesh.geometry.attributes.position.count,0);
assert.equal(vertices,(RESOURCE_FRAMES.length-1)*6);
for(const key of ['fish','crabs','turtles']){
  const meshes=renderer.resourceGroup.children.filter(mesh=>mesh.name==='marine-'+key);
  assert.equal(meshes.length,2);assert.equal(renderer.resourceFrameCounts[key],1);
  assert(meshes.every(mesh=>mesh.isInstancedMesh&&mesh.count===1&&!mesh.material.map&&mesh.geometry.attributes.stroke));
  const members=key==='fish'?5:3;
  for(const {geometry}of meshes){
    const {pose,position,stroke}=geometry.attributes;
    assert.equal(new Set(Array.from({length:pose.count},(_,i)=>pose.getW(i))).size,members);
    assert.equal(position.count,pose.count);assert.equal(position.count,stroke.count);
    assert(geometry.boundingSphere.radius<28);
  }
  const contact=renderer.resourceGroup.children.find(mesh=>mesh.name==='water-contact-'+key);
  assert.equal(contact.geometry.attributes.position.count,members*4);
  assert.equal(contact.material.uniforms.tide.value,renderer.marineClock.value);
  assert.equal(contact.material.depthWrite,false);
  assert(!resourceSceneryVisible({resource:key,terrain:'grass'}));
}
assert(RESOURCE_FRAMES.every(key=>renderer.resourceFrameCounts[key]===1));
pass('All three aquatic species use near and field geometry with no billboard and no texture');
for(const tile of renderer.game.map.tiles)tile.improvement=RESOURCES[tile.resource].improvement;renderer.resourceGroup.clear();populateResources(renderer);assert.equal(renderer.resourceGroup.children.length,0);assert(Object.values(renderer.resourceFrameCounts).every(n=>n===0));pass('Completed quarries, mines, farms, and fisheries have no duplicate resource meshes');
globalThis.Path2D=class{constructor(path){this.path=path;}};const {drawResource}=await import('../web/visuals.js');const circles=[],context=new Proxy({},{get:(_,name)=>name==='arc'?(...args)=>circles.push(args):()=>{},set:()=>true});drawResource(context,{resource:'stone',improvement:'quarry'},{x:100,y:100},1.98,'');assert.equal(circles.length,1);assert(circles[0][2]<11);pass('A completed quarry still draws its small circular stone badge');
const radius=35,tiles=[{id:0,q:0,r:0,terrain:'grass'},{id:1,q:1,r:0,terrain:'coast'}],index=new Map(tiles.map(t=>[t.q+','+t.r,t])),position=t=>({x:radius*Math.sqrt(3)*(t.q+t.r/2),y:radius*1.5*t.r}),shore=shoreProfile(tiles,index,position,radius),edge=radius*Math.sqrt(3)/2;
assert.equal(shore.edges,1);assert(Math.abs(shore.distanceAt(edge,0,true))<.00001);assert(Math.abs(shore.distanceAt(edge+5,0,true)-5)<.00001);assert(Math.abs(shore.distanceAt(edge-5,0,false)+5)<.00001);assert(Math.abs(shore.distanceAt(edge+5,0,true)+shore.distanceAt(edge-5,0,false))<.00001);pass('Shore distances meet continuously across adjacent land and water tiles');
// The test edge is at x=30.31. Cross x=120 without losing the shoreline.
for(const x of [119,120,121,135])assert(Math.abs(shore.distanceAt(x,0,true)-(x-edge))<1e-5,'abrupt depth across a spatial bin');
const unknown=tiles.map(t=>({...t,hidden:t.id===0})),unknownShore=shoreProfile(unknown,new Map(unknown.map(t=>[t.q+','+t.r,t])),position,radius);assert.equal(unknownShore.edges,0);assert.equal(unknownShore.distanceAt(edge,0,true),120);pass('Unknown shores do not appear as sand or surf through the fog');
const material=groundMaterial(new THREE.Texture(),new THREE.Texture()),shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);assert.equal(material.userData.resources,shader.uniforms.showResourceScenery);assert.equal(material.userData.time,shader.uniforms.waterTime);metrics.shader={vertexLength:shader.vertexShader.length,fragmentLength:shader.fragmentShader.length,cacheKey:material.customProgramCacheKey()};pass('Water animation and fish visibility controls reach the actual material uniforms');
if(!artOnly){
  const bytes=await readFile(savePath);
  assert(bytes.equals(before),'Save changed during the scenery checks');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  metrics.save={turn:JSON.parse(bytes).turn,sha256,unchanged:true};
  pass('Save bytes are identical before and after the scenery checks');
  if(process.env.CIV_TEST_SAVE_SHA256){
    assert.equal(sha256,process.env.CIV_TEST_SAVE_SHA256,'Save diverged from the supplied baseline');
    pass('Save matches the independently recorded SHA-256');
  }
  if(!process.env.CIV_TEST_SAVE){
    const backup=await readFile(new URL('../output/before-shore-resource-update.json',import.meta.url)).catch(error=>{
      if(error.code!=='ENOENT')throw error;
      return null;
    });
    metrics.save.matchesBackup=backup?bytes.equals(backup):null;
    if(backup)assert(metrics.save.matchesBackup,'Save differs from the archived shore baseline');
  }
  await writeFile(new URL('../output/coastal-scenery-checks.json',import.meta.url),JSON.stringify({passed:true,gameLaunched:false,checks,metrics},null,2));
}
