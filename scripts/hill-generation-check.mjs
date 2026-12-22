import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createGame,restore,serialize} from '../src/engine.mjs';
import {dist,isWater,RESOURCES} from '../src/rules.mjs';
import {visibleRiverEdges} from '../src/river-network.mjs';
import {generateMap,neighbors,tilesInRange} from '../src/world.mjs';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
// These slot hashes were measured before diversifying the resource roster.
// Preserve the entire watershed, all deposit positions and each strategic key.
const slotHashes={
  continents:'207773ede1af41095fb19405b9d11878aea328e339bd99022887244b3e4ed393',
  pangaea:'660228c06eb85a657193014bd6b58f0eecc259f47f3ef6935be48f93294a97fb',
  islands:'9a6efc3c3e617014d9d9344478d6d48294c092657c51ffd2bced1df001bc075f'
};
const topology=map=>[map.starts,map.tiles.map(t=>t.terrain)];
const presetHashes={
  continents:'c684f8269ec312cff165b6ecadeeaeadf66eb9b8ec46698f81d2ef81b4df5911',
  pangaea:'f1b5771ffcc1d426fdd516a6d9e36205a8e765bf4b52efb93f585be131cb0b55',
  islands:'5effa634836fdec4090533d55fd8a16efc51d1b0249f9cf0add8c87ba3cd8eaf'
};
const previousTopology=[
  ['DIVERSITY-0',true,'5e8a2b565977d2b3673b6c30b0639e83f77fb526ca8f192b036cf4711cfcdcb1'],
  ['DIVERSITY-1',false,'0ce0f637d527594a4b5e4d230f47d8873601421898e7c1ef086e4111be56343d'],
  ['DIVERSITY-2',true,'58d78f4c08406e2c8376da9542daeaf7c62187f9c22841f333d33dc1d78851ea'],
  ['DIVERSITY-3',true,'7d15f9e382ef0a1b7322e5fc6cd1d79f75f8e894941be006533a324657de7290']
];
// Pin full watershed outputs separately from the existing terrain and spawn contract.
for(const [type,hash] of Object.entries(presetHashes)){
  const {index,...record}=generateMap('DIVERSITY-0',106,66,8,type);
  assert.equal(digest(record),hash,type);
  for(const t of record.tiles)if(t.resource&&RESOURCES[t.resource].category!=='strategic')t.resource='deposit';
  assert.equal(digest(record),slotHashes[type],type+' preserved deposits');
}
for(const [seed,wrapX,hash] of previousTopology){
  assert.equal(digest(topology(generateMap(seed,106,66,8,'random',wrapX))),hash,seed);
}
console.log('PASS watershed presets are reproducible; Random coasts, biomes, mountains and starts are unchanged');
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
  for(const edge of edges){
    assert.equal(edge.tiles.length,2,'a channel must run between two real banks');
    for(const {tile,dir} of edge.tiles){
      assert(!isWater(tile)&&tile.terrain!=='mountain'&&tile.river&&tile.riverEdges.includes(dir));
      assert.equal(new Set(tile.riverEdges).size,tile.riverEdges.length);
    }
  }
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
    assert.equal(queue.filter(key=>vertices.get(key).water).length,1,map.seed+' must drain into one mouth per basin');
    const degree=queue.reduce((sum,key)=>sum+links.get(key).length,0);
    assert.equal(degree,2*(queue.length-1),map.seed+' forms a drainage loop');
  }
}

const buckets=Array.from({length:5},()=>[0,0]),hillShares=[];
let singles=0,totalHills=0,lowBanks=0,banks=0,woods=0,forestedBanks=0,landTiles=0,nearby=0,lowNearby=0;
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
    const wooded=tile.feature==='forest'||tile.feature==='jungle';
    woods+=Number(wooded);landTiles++;
    if(tile.river){banks++;lowBanks+=Number(!tile.hill);forestedBanks+=Number(wooded);}
    else if(neighbors(map,tile).some(n=>n.river)){nearby++;lowNearby+=Number(!tile.hill);}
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
// Springs intentionally originate on high ground. Compare the valley
// with its immediate shoulders, excluding remote flatland and open sea.
assert(lowBanks/banks>lowNearby/nearby+.06,'water should follow local low ground');
assert(forestedBanks/banks>woods/landTiles,'riverbanks should attract more woodland');
console.log('PASS acyclic drainage, balanced banks and riparian woodland',{banks,lowBanks,nearby,lowNearby,forestedBanks});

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
