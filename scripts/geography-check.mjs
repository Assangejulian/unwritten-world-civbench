import assert from 'node:assert/strict';
import {createGame,restore,serialize,snapshot} from '../src/engine.mjs';
import {visibleGeography} from '../src/geography.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {fitLegend} from '../web/geography.js';
import {headlandHeight,terrainProfile} from '../web/terrain-relief.js';
import {releaseCopyPath} from './release-assets.mjs';

const game=createGame({seed:'ARCHIPELAGO-RIVER',size:'small',players:4,leaders:['cleopatra','peter','caesar','shaka']});
const all=snapshot(game),egypt=snapshot(game,0);
const has=(rows,key)=>rows.some(row=>row.name.endsWith('|'+key));
assert(has(egypt.geography,'Nile'));
assert(has(all.geography,'Rhine')&&has(all.geography,'Alps'));
assert.deepEqual(snapshot(restore(serialize(game))).geography,all.geography);
assert(!has(visibleGeography(game,1,all.map.tiles),'Nile'),'unmet civilization leaked');
assert.equal(visibleGeography(game,0,[]).length,0);
for(const row of egypt.geography)for(const id of row.path){
  const t=egypt.map.tiles[row.kind?id:Math.floor(id/6)];
  assert(!t.hidden);
  if(row.kind)assert.equal(t.terrain,'mountain');
  else assert(t.riverEdges.includes(id%6));
}
const transport=new StateTransport();
transport.response(egypt.id,1,0,null,null,()=>({...egypt,geography:[]}));
const {delta}=transport.response(egypt.id,2,0,1,egypt.id,()=>egypt);
assert.deepEqual(delta.fields.geography,egypt.geography);
assert.equal(delta.tiles.length,0);

const curve=[{x:0,y:28},{x:65,y:10},{x:120,y:10},{x:176,y:33}];
for(const points of [curve,[...curve].reverse()]){
  const glyphs=fitLegend(points,[17,17,17],6,8,.5);
  assert(glyphs[0].x<glyphs[1].x&&glyphs[1].x<glyphs[2].x);
  assert(glyphs[0].angle<glyphs[2].angle);
}
assert(!fitLegend([{x:0,y:0},{x:8,y:0}],[17,17],6,8,.5));
const plain={id:1,q:1,r:0,terrain:'grassland'},water={terrain:'coast'};
const profile=terrainProfile(plain,[water]);
assert(profile.strand);
assert(headlandHeight(profile,19,4,.7,.7,0,3)>3);
assert.equal(headlandHeight(profile,30,0,1,1,0,0),0);
assert.equal(headlandHeight(profile,0,0,0,0,0,3),3);
for(const extra of [{cityId:0},{riverEdges:[1]},{feature:'marsh'},{district:{item:'campus'}}])
  assert(!terrainProfile({...plain,...extra},[water]).strand);
assert(!terrainProfile(plain,[{...water,district:{item:'harbor'}}]).strand);
for(const kit of ['castle-kit-source','fantasy-town-source']){
  const dir='web/assets/'+kit+'/Models/';
  assert(releaseCopyPath(dir+'GLB format/Textures/colormap.png'));
  assert(!releaseCopyPath(dir+'FBX format/Textures/colormap.png'));
}
console.log('Geographic names, visibility, transport, curve fitting and coastal relief passed.');
