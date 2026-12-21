import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGame,restore,serialize} from '../src/engine.mjs';
import {dist,isWater} from '../src/rules.mjs';
import {visibleRiverEdges} from '../src/river-network.mjs';
import {generateMap,neighbors,tilesInRange} from '../src/world.mjs';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const wholeMap=({index,...record})=>record;
const topology=map=>[map.starts,map.tiles.map(t=>t.terrain)];
const presetHashes={
  continents:'8f1308498295071007d24e35ce9231e0ac3c60aecb7bbd0eb4a2ab620eb18c8d',
  pangaea:'0252ebed525c31b101a47b11fa44c4009465c84e2c47ce4bb495b1a302243898',
  islands:'eedb5e47ddcb4771521b0d9054ff914ed35645acce676ddbb5c7fb2a5a4ee330'
};
const previousTopology=[
  ['DIVERSITY-0',true,'5e8a2b565977d2b3673b6c30b0639e83f77fb526ca8f192b036cf4711cfcdcb1'],
  ['DIVERSITY-1',false,'0ce0f637d527594a4b5e4d230f47d8873601421898e7c1ef086e4111be56343d'],
  ['DIVERSITY-2',true,'58d78f4c08406e2c8376da9542daeaf7c62187f9c22841f333d33dc1d78851ea'],
  ['DIVERSITY-3',true,'7d15f9e382ef0a1b7322e5fc6cd1d79f75f8e894941be006533a324657de7290']
];
// These digests are from main 4884913e before the gameplay changes, with index aliases excluded.
for(const [type,hash] of Object.entries(presetHashes)){
  assert.equal(digest(wholeMap(generateMap('DIVERSITY-0',106,66,8,type))),hash,type);
}
for(const [seed,wrapX,hash] of previousTopology){
  assert.equal(digest(topology(generateMap(seed,106,66,8,'random',wrapX))),hash,seed);
}
console.log('PASS presets are byte-identical; no Random coast, biome, mountain or start moved');
for(const [seed,previousHills,previousFoothills] of [['WORLD-DEPTH',592,139],['CIVBENCH-TERRAIN-2',635,263]]){
  const map=generateMap(seed,74,46,8), hills=map.tiles.filter(t=>t.hill);
  const direct=hills.filter(t=>neighbors(map,t).some(n=>n.terrain==='mountain'));
  assert(Math.abs(hills.length-previousHills)<=map.starts.length,'only preserving spawn-center flags may change the total');
  assert(direct.length>previousFoothills,'redistribute the existing hill budget into foothills');
}
console.log('PASS representative small seeds retain their hill budget while gaining foothills');

function assertRiverMouths(map){
  const {vertices,edges}=visibleRiverEdges(map),links=new Map(),seen=new Set();
  assert(edges.length>0,'keep rivers on representative seeds');
  for(const edge of edges)for(const [from,to] of [[edge.a,edge.b],[edge.b,edge.a]]){
    if(!links.has(from))links.set(from,[]);
    links.get(from).push(to);
  }
  for(const start of links.keys()){
    if(seen.has(start))continue;
    const queue=[start];seen.add(start);
    for(let i=0;i<queue.length;i++)for(const next of links.get(queue[i]))if(!seen.has(next)){
      seen.add(next);queue.push(next);
    }
    assert(queue.some(key=>vertices.get(key).water),map.seed+' has a disconnected river');
  }
}

const buckets=Array.from({length:5},()=>[0,0]),hillShares=[];
let singles=0,totalHills=0;
for(let i=0;i<16;i++){
  const args=['RELIEF-CHECK-'+i,106,66,8,'random',i%2===0];
  const map=generateMap(...args),distance=new Map(),queue=map.tiles.filter(t=>t.terrain==='mountain');
  if(i<2)assert.deepEqual(generateMap(...args),map,'same full settings must reproduce');
  if(i<8)assertRiverMouths(map);
  for(const t of queue)distance.set(t.id,0);
  for(let j=0;j<queue.length;j++){
    const place=queue[j],next=distance.get(place.id)+1;
    if(next>3)continue;
    for(const tile of neighbors(map,place))if(!isWater(tile)&&!distance.has(tile.id)){
      queue.push(tile);distance.set(tile.id,next);
    }
  }
  let walkable=0,hills=0;
  for(const tile of map.tiles){
    if(isWater(tile)||tile.terrain==='mountain'){
      assert(!tile.hill,'only walkable land may become a hill');
      continue;
    }
    walkable++;
    const bucket=buckets[distance.get(tile.id)??4];
    bucket[0]++;bucket[1]+=Number(tile.hill);
    if(!tile.hill)continue;
    hills++;
    if(neighbors(map,tile).every(t=>!t.hill))singles++;
  }
  totalHills+=hills;hillShares.push(hills/walkable);
  for(const id of map.starts){
    const tile=map.tiles[id],land=neighbors(map,tile).filter(t=>!isWater(t)&&t.terrain!=='mountain');
    assert(!isWater(tile)&&tile.terrain!=='mountain'&&land.length>=3);
    assert(land.some(t=>t.resource==='wheat')&&land.some(t=>t.resource==='iron'||t.resource==='horses'));
    assert(map.starts.every(other=>other===id||dist(tile,map.tiles[other],map)>=4));
  }
}
const rates=buckets.slice(1).map(([all,hills])=>hills/all);
assert(rates[0]>.72&&rates.every((r,i)=>!i||r<rates[i-1]),'foothills taper into open land');
assert(rates[3]>.12&&rates[3]<.40,'isolated uplands coexist with major plains');
assert(singles/totalHills<.04,'most hills belong to a cluster');
assert(Math.max(...hillShares)-Math.min(...hillShares)>.14,'regional profiles vary between seeds');
console.log('PASS foothill-to-open-land rates '+rates.map(n=>Math.round(n*100)+'%').join(' → '));
console.log('PASS generated rivers reach water across eight Random seeds');

const game=createGame({seed:'DIVERSITY-14',size:'huge',players:8,mapType:'random',wrapX:true,barbarians:false,naturalWondersEnabled:false});
const center=game.map.tiles[2189],ring=tilesInRange(game.map,center,3);
assert.equal(center.q,59);assert.equal(center.r,20);
assert.equal(ring.filter(t=>t.hill).length,25);
assert.equal(ring.filter(t=>t.terrain==='mountain').length,4);
const after=game.map.tiles.map(t=>t.hill);
for(const tile of ring)if(!isWater(tile)&&tile.terrain!=='mountain')tile.hill=!tile.hill;
// Simulate authoritative older tile flags; restore must respect what is
// serialized rather than deriving them from the seed with today's generator.
const saved=serialize(game),restored=restore(saved);
assert.notDeepEqual(after,restored.map.tiles.map(t=>t.hill));
assert.deepEqual(game.map.tiles.map(t=>t.hill),restored.map.tiles.map(t=>t.hill));
assert.deepEqual(topology(game.map),topology(restored.map));
console.log('PASS new-game terrain reaches the engine and existing saved hill flags are restored verbatim');
