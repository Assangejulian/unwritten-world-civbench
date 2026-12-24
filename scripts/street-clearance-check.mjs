// Check world coordinates, not screenshots. Never create or load a game save.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Matrix4} from '../web/vendor/three/three.module.js';
import {streetRank,useFieldDetail} from '../web/map-effects.js';
registerHooks({resolve(id,ctx,next){
  return next(id==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:id,ctx);
}});
const {StreetClearance,streetOffset}=await import('../web/street-clearance.js');
const pitch=35*Math.sqrt(3);
const tiles=[];
for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  tiles.push({x:(i+j/2)*pitch,y:j*52.5,id:tiles.length,terrain:'grass'});
}
const r={position:t=>t,game:{map:{tiles}},heightAt:()=>0,zoom:1.8,mapFx:{detail:1},
  gpu:{shadowMap:{}},tileAtWorld(x,z){
    let tile,dist=Infinity;
    for(const t of tiles){
      const dx=x-t.x,local=this.wrapWorld?dx-5*pitch*Math.round(dx/(5*pitch)):dx;
      const d=local**2+(z-t.y)**2;
      if(d<dist){tile=t;dist=d;}
    }
    return tile;
  }
};
const city=tiles[12];city.cityId=0;
const start=streetOffset(r,0,0);
assert.equal(start.z,23);
assert.deepEqual(streetOffset(r,pitch,0),{x:0,z:0});
let samples=0;
for(const z of [.48,1.8,2.8,5.2]){
  r.zoom=z;
  for(let j=0;j<6;j++){
    let last={x:0,z:start.z};
    for(let i=0;i<=120;i++){
      const x=Math.cos(j*Math.PI/3)*pitch*i/120,y=Math.sin(j*Math.PI/3)*pitch*i/120;
      const p=streetOffset(r,x,y),now={x:x+p.x,z:y+p.z};
      assert(Math.hypot(now.x-last.x,now.z-last.z)<1.2,'Discontinuous street offset');
      last=now;samples++;
    }
  }
}
r.wrapWorld=true;r.cameraBounds={period:5*pitch};
assert.deepEqual(streetOffset(r,5*pitch,0),start);
city.visible=false;assert.deepEqual(streetOffset(r,0,0),{x:0,z:0});city.visible=true;
const src=new Matrix4().makeRotationY(.13).setPosition(5,1,6),before=src.clone();
let output;
const batch={visible:true,count:1,placements:[{id:12,matrix:src}],instanceMatrix:{},setMatrixAt(i,m){output=m.clone();}};
r.riverlands={batches:new Map([['city',batch]]),streets:{batches:new Map()},wayside:{batches:new Map()}};
const scene=new StreetClearance(r);
for(let n=0;n<120;n++){
  scene.protect(0,start.z,8);scene.end(n%3===0);assert(output.elements[14]<6);
  scene.end(false);assert(output.equals(before));assert(src.equals(before));
}
// Rotating the view must keep every flank on the garrison tile and in front of the city.
for(let degree=0;degree<360;degree+=10){
  const angle=degree*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  r.viewAngle={s,c,key:degree};
  const {x,z,frontage}=streetOffset(r,0,0);
  scene.protect(x,z,12);scene.end(false);
  assert(output.elements[12]*s+output.elements[14]*c<0);
  for(const wing of [-1,1]){
    const [dx,dz]=streetRank(r.viewAngle,frontage,wing,8,11);
    assert.equal(r.tileAtWorld(x+dx,z+dz),city);
    assert((x+dx)*s+(z+dz)*c>19);
  }
}
r.viewAngle={s:0,c:1,key:0};
scene.end(false);
const buffer=new Float32Array(32),matrix=new Matrix4().makeScale(3,14,3);
matrix.setPosition(0,9,3).toArray(buffer);matrix.setPosition(38,9,3).toArray(buffer,16);
const trees={count:2,userData:{treePivot:.5},instanceMatrix:{array:buffer},matrixWorld:new Matrix4()};
const original=buffer.slice();
scene.indexTrees(trees);
for(let i=0;i<40;i++){
  scene.protect(0,0,12);scene.end(false);
  assert(buffer[5]<5&&buffer[5]>0);
  assert(Math.abs(buffer[13]-buffer[5]*.5-2)<1e-5,'Roots stay grounded');
  assert.deepEqual(buffer.slice(16),original.slice(16));
  scene.end(false);assert.deepEqual(buffer,original);
}
scene.protect(0,0,12);scene.end(false);scene.resetTrees();
assert.deepEqual(buffer,original,'Restore before culling can reorder visible instances');
// An occupied rural plot keeps the yard and occupants in different lanes.
city.cityId=null;
for(const [resource,improvement] of [[null,'farm'],['horses',null],['horses','pasture'],['ivory',null],['citrus',null],['sheep','pasture']]){
  Object.assign(city,{resource,improvement});
  const lane=streetOffset(r,0,0);
  assert.equal(lane.z,19);
  scene.protect(0,lane.z,12);scene.end(true);
  const scale=Math.hypot(...output.elements.slice(0,3));
  assert(scale>=.88&&scale<=1,'The farmstead must remain legible');
  assert(output.elements[14]<0,'Move props behind the occupants');
  scene.end(false);assert(output.equals(before));assert(src.equals(before));
}
r.zoom=2.8;assert(!useFieldDetail(r));r.movingCamera=true;
assert(!useFieldDetail(r),'Dragging the camera must retain close-up meshes');
r.zoom=2.2;assert(useFieldDetail(r,true)&&!useFieldDetail(r,false),'Keep hysteresis during a drag');
r.zoom=2.8;
r.mapFx.detail=2;assert(!useFieldDetail(r));
r.mapFx.detail=0;r.zoom=5.2;assert(useFieldDetail(r));
console.log('PASS',samples,'route samples, wrap, fog, 120 matrix resets, mesh detail');
