// Exercise the same painted leader roster at both mesh resolutions.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LEADERS,DEFAULT_LEADER_KEYS} from '../src/rules.mjs';
import {fortStyle,fortificationModel} from '../web/fortification-models.js';

const manifest=new URL('../web/assets/fortifications/manifest.json',import.meta.url);
const art=JSON.parse(await readFile(manifest,'utf8')).records.map(r=>r.key).filter(key=>key!=='barracks');
assert.deepEqual(art.slice().sort(),LEADERS.map(l=>l.key).sort());
assert.equal(fortStyle({owner:4,style:'shaka'},DEFAULT_LEADER_KEYS),'shaka');
assert.equal(fortStyle({owner:4,style:'unknown'},DEFAULT_LEADER_KEYS),DEFAULT_LEADER_KEYS[4]);
assert.equal(fortStyle({owner:99},DEFAULT_LEADER_KEYS),'qin');

let peakClose=0,peakFar=0;
for(const key of art){
  assert.equal(fortStyle({owner:1,style:key},DEFAULT_LEADER_KEYS),key);
  const counts=[];
  for(const near of [false,true]){
    const {geometry,material}=fortificationModel(key,near);
    const {position,normal,color}=geometry.attributes;
    assert.equal(position.count%3,0,key);
    assert.equal(position.count,color.count,key);
    assert.equal(position.count,normal.count,key);
    assert(material.vertexColors&&!material.map,key+' should only use vertex pigments');
    const {min,max}=geometry.boundingBox;
    assert(min.y<0&&max.y>8&&max.y<24,key+' foundation or roof height');
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i);
      assert(Math.hypot(x,z)<23,key+' encroached on the street');
      const length=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
      assert(Math.abs(length-1)<1e-5,key+' invalid face normal');
    }
    assert(color.array.every(c=>c>=0&&Number.isFinite(c)),key);
    counts.push(position.count/3);
    geometry.dispose();
    material.dispose();
  }
  assert(counts[0]<counts[1]&&counts[0]<=1050&&counts[1]<=7200,key+' triangle budget '+counts);
  peakFar=Math.max(peakFar,counts[0]);
  peakClose=Math.max(peakClose,counts[1]);
}
console.log('PASS',{styles:art.length,peakClose,peakFar});
