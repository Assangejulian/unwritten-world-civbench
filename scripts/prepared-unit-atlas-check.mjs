import assert from 'node:assert/strict';
import {PREPARED_UNIT_ATLAS_URL} from '../web/prepared-unit-config.js';
import {preparedEntry} from '../web/prepared-unit-atlas.js';
import {PaintedUnitAtlas,PAINTED_UNITS} from '../web/painted-actions.js';

import {hasExclusiveAtlasSources,atlasExclusion} from './prepared-unit-release.mjs';

const type='tank',n=128,frames=Object.fromEntries(Array.from({length:20},(_,i)=>[
  'L'+i,{cell:i,meta:{resolution:n,painted:true,paintedIndex:i,baseSign:1,size:64,displaySize:65,topRatio:.24,baseline:.88}},
]));
const manifest={version:1,resolution:n,columns:4,units:{
  [type]:{file:type+'.png',width:4*n,height:5*n,death:false,frames},
}};
assert.equal(PREPARED_UNIT_ATLAS_URL,null);
assert.equal(new PaintedUnitAtlas().preparedUrl,null,'Development must not request generated artifacts');
assert.equal(preparedEntry(manifest,type,n),manifest.units[type]);
assert(Object.hasOwn(PAINTED_UNITS,type));
assert.equal(atlasExclusion(type),null);
assert.equal(atlasExclusion('bomber'),'renderer-dependent');
assert(!hasExclusiveAtlasSources('observationdrone'));
assert(!hasExclusiveAtlasSources('drone'));
assert.throws(()=>preparedEntry(manifest,'bomber',n),/Invalid prepared/);
for(const edit of [
  m=>m.version++,m=>m.resolution=64,m=>m.units[type].file='../tank.png',
  m=>delete m.units[type].frames.L19,m=>m.units[type].frames.L3.cell=2,
  m=>m.units[type].frames.L3.meta.paintedIndex=4,m=>m.units[type].death=true,
]){
  const altered=structuredClone(manifest);edit(altered);
  assert.throws(()=>preparedEntry(altered,type,n),/Invalid prepared/);
}
console.log('PASS prepared atlas is release-only; malformed frame index, pose, death layout, version and path fail closed');
