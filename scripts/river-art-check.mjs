import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hooks=registerHooks({resolve(specifier,ctx,next){
  return next(specifier==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:specifier,ctx);
}});
const {waterways}=await import('../web/terrain-art.js');
const {spatialMeshes}=await import('../web/spatial-meshes.js');
hooks.deregister();
const height=(x,z)=>6+Math.sin(x/40)*2+z*.02;
const edge=(a,b,c,d)=>[a,height(a,b),b,c,height(c,d),d];
const flat=[...edge(0,0,35,0),...edge(35,0,70,0)], opts={mouthAt:(x,z)=>x===70&&z===0};
const river=waterways(flat,height,null,opts);
assert.deepEqual(['segments','chains','junctions','mouths','headwaters'].map(k=>river.userData[k]),[2,1,0,1,1]);
const {position,uv,riverStyle,surfaceOffset}=river.geometry.attributes;
assert.equal(position.count,30*6,'unchanged strip triangle budget');
for(const a of [uv,riverStyle,surfaceOffset])assert.equal(a.count,position.count);
let source=0,mid=0,mouth=0;
for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i),d=uv.getY(i),fade=riverStyle.getY(i);
  assert(Math.abs(position.getY(i)-height(x,z)-surfaceOffset.getX(i))<1e-5);
  if(x===0){assert(d<.001&&fade<.15);source=Math.max(source,Math.abs(z));}
  if(Math.abs(x-35)<2){assert.equal(fade,1);mid=Math.max(mid,Math.abs(z));}
  if(x===70){assert(Math.abs(d-70)<.001&&fade===0);assert.equal(riverStyle.getX(i),1);mouth=Math.max(mouth,Math.abs(z));}
}
assert(source>0&&source<mid*.30&&mouth>mid*.90);
assert.deepEqual(waterways([...edge(70,0,35,0),...edge(35,0,0,0)],height,null,opts).geometry.attributes.uv.array,uv.array);
const branch=waterways([...flat,...edge(35,0,35,35),...edge(35,0,0,0),...edge(0,0,0,0)],height,null);
assert.deepEqual(['segments','chains','junctions','headwaters'].map(k=>branch.userData[k]),[3,3,1,3]);
assert(branch.material.forceSinglePass&&branch.material.depthTest&&!branch.material.depthWrite);
assert.equal((branch.material.fragmentShader.match(/texture2D\(waterNormal/g)||[]).length,2);
const parts=spatialMeshes(branch,30,30);
assert(parts.length>1&&parts.every(m=>m.material===branch.material&&m.geometry.attributes.riverStyle.count===m.geometry.attributes.position.count));
const bend=(sign)=>{
  const strip=waterways([...edge(0,0,35,sign*20),...edge(35,sign*20,70,0)],height,null,opts);
  const {riverStyle}=strip.geometry.attributes;
  return Array.from({length:riverStyle.count},(_,i)=>riverStyle.getW(i));
};
assert(Math.min(...bend(1))<-.2&&Math.max(...bend(-1))>.2,'the gravel shoal must swap banks with the bend');
const flow=paths=>{
  let width;
  waterways(paths,height,null,{...opts,contact:{add(p){if(Math.abs(p.x-52)<1)width=Math.hypot(p.nx,p.nz);}}});
  return width;
};
assert(flow([...flat,...edge(35,0,35,35)])>flow(flat),'the shared reach should broaden below a confluence');
console.log('PASS river geometry, source taper, downstream flow, mouth, confluence, depth, and texture budget');
