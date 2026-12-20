import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as THREE from '../web/vendor/three/three.module.js';

const hooks=registerHooks({resolve(specifier,context,next){
  return next(specifier==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:specifier,context);
}});
const {boardView}=await import('../web/world-camera.js');
const {WorldSprites}=await import('../web/world-sprites.js');
hooks.deregister();

function canvas(){
  const context={draws:[],setTransform(){},clearRect(){},drawImage(image){this.draws.push(image);},
    getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(255)};}};
  return {width:0,height:0,context,getContext:()=>context};
}
globalThis.document={createElement:canvas};
const renderer={scene:new THREE.Scene(),camera:new THREE.OrthographicCamera(-100,100,100,-100,1,500),
  viewAngle:boardView(),cam:{x:0,y:0},width:100,height:100,zoom:1,dpr:1,groundCtx:{},mapFx:{contact:2},projectGround:()=>({x:50,y:50}),surfaceHeight:()=>0};
renderer.camera.position.set(0,40,40);renderer.camera.lookAt(0,0,0);renderer.camera.updateMatrixWorld();
const sprites=new WorldSprites(renderer),calls=[];
sprites.castShadow=(r,e,bounds,ratio,w,h,key,source)=>calls.push({key,source});
const wall={},decor={},wonder={},village={},anchor={x:0,y:0},bounds={x:30,y:15,width:40,height:45};
const cityPaint=sc=>{sc.drawImage(wall,0,0);sc.drawImage(decor,0,0);return {key:'city-state'};};
const shadowDecor=sc=>{sc.drawImage(decor,0,0);};
const wonderPaint=sc=>{sc.drawImage(wonder,0,0);return {key:'arena-state'};};
const villagePaint=sc=>{sc.drawImage(village,0,0);return {key:'village-state'};};

sprites.begin('static');
const baseline=sprites.draw('static','city',anchor,bounds,cityPaint);
const geometry=baseline.geometry.attributes.position.array.slice(),bitmap=baseline.mesh.material.map;
sprites.draw('static','arena',anchor,bounds,wonderPaint);
sprites.draw('static','village',anchor,bounds,villagePaint);
assert.equal(calls.length,3);
assert(calls.every(c=>!c.source),'the original silhouettes are the default path');

calls.length=0;sprites.begin('static');
const trial=sprites.draw('static','city',anchor,bounds,cityPaint,{paintShadow:false,shadowPaint:shadowDecor});
sprites.draw('static','arena',anchor,bounds,wonderPaint,{paintShadow:false});
sprites.draw('static','village',anchor,bounds,villagePaint);
assert.equal(calls.length,2,'arena and wall silhouettes are not painted over their world shadows');
assert.deepEqual(calls[0].source.context.draws,[decor],'unrelated attachment still casts its own shadow');
assert(calls[0].key.endsWith(':partial')&&!calls[1].source);
assert.equal(trial.mesh.material.map,bitmap,'the shown sprite texture is untouched during the trial');
assert.deepEqual(trial.geometry.attributes.position.array,geometry,'the shown sprite depth geometry is untouched');
calls.length=0;sprites.begin('static');
sprites.draw('static','city',anchor,bounds,cityPaint,{paintShadow:false,shadowPaint:()=>{}});
assert.equal(calls.length,0,'no empty replay should create a new shadow');
sprites.draw('static','city',anchor,bounds,cityPaint);
assert.equal(calls.length,1,'turning the trial off immediately restores the full original silhouette');
console.log('PASS same-view shadow switching keeps the visible sprite and depth; shared city attachments and other sprites keep their shadows');
