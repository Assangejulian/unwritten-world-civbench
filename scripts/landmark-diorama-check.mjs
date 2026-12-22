// Check the actual in-game sizes and distant silhouettes, without a live session.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {miniatureScaleLimit, paintedStructureSize} from '../web/structure-layout.js';

function read(file){
  const data=readFileSync(new URL('../web/assets/'+file,import.meta.url));
  assert.equal(data.toString('ascii',0,4),'glTF',file);
  assert.equal(data.readUInt32LE(8),data.length);
  return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}
const distant=read('relief-miniatures.glb');
for(const [id,key,kind,cap,low,high] of [
  ['018','outpost',null,440,11,15],
  ['134','canal','district',440,7,12],
  ['178','great_lighthouse','wonder',830,47,53],
  ['182','terracotta_army','wonder',830,14,20],
  ['256','giants_causeway',null,830,14,20]
]){
  const near=read('map-3d/'+id+'-'+key+'.glb');
  const node=distant.nodes.find(n=>n.name===key);
  assert(node,key);
  assert.equal(near.meshes.length,1);
  assert.equal(near.meshes[0].primitives.length,1);
  const a=near.meshes[0].primitives[0],b=distant.meshes[node.mesh].primitives[0];
  const box=near.accessors[a.attributes.POSITION],far=distant.accessors[b.attributes.POSITION];
  const span=box.max.map((v,i)=>v-box.min[i]);
  assert(span.every((v,i)=>Math.abs(v-node.extras.span[i])<.001),key+' footprint');
  assert(near.accessors[a.indices].count/3<=8500,key+' mesh budget');
  assert(distant.accessors[b.indices].count/3<=cap,key+' distant budget');
  for(const density of [0,1,2]){
    const width=kind?paintedStructureSize(kind,key,density).width:53;
    const scale=key==='outpost'?1:Math.min(miniatureScaleLimit(key),width/span[0]);
    const rise=box.max[1]*scale;
    assert(rise>=low&&rise<=high,key+' rise '+rise);
    assert(Math.abs(rise-far.max[1]*scale)<1.75,key+' skyline mismatch');
  }
  console.log('PASS',key,'profile and geometry budget');
}
