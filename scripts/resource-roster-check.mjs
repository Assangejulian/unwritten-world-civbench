// Standalone, in-memory checks. No save directory, browser or running match.
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {RESOURCES,TECHS,IMPROVEMENTS,YIELD_KEYS,resourceImprovement,developedResource,
  improvementFor,harvestSpec,tileYield,isWater} from '../src/rules.mjs';
import {generateMap} from '../src/world.mjs';
import {courtView,courtLendable} from '../src/court.mjs';
import {congressTargetName,congressView} from '../src/congress.mjs';
import {recommendedAidTerms} from '../src/peace-terms.mjs';
import {allocateLuxuries} from '../src/luxury-allocation.mjs';
import {field} from './imperial-fixture.mjs';

const keys=Object.keys(RESOURCES),allTech=Object.keys(TECHS);
const byCategory=k=>keys.filter(key=>RESOURCES[key].category===k);
assert.deepEqual(['bonus','luxury','strategic'].map(k=>byCategory(k).length),[11,29,7]);
const seen=new Set(),amberHabitat=new Set();
for(let i=0;i<6;i++){
  const map=generateMap('GOODS-'+i,84,54,8,'random',true,{resourceAbundance:'standard'});
  for(const t of map.tiles){
    if(!t.resource)continue;
    seen.add(t.resource);
    if(t.resource==='amber')amberHabitat.add(isWater(t));
    const item=resourceImprovement(t);
    assert(IMPROVEMENTS[item],t.resource+' lacks an improvement on '+t.terrain);
    assert.equal(item==='fishery',isWater(t));
    assert.equal(improvementFor({techs:allTech},{...t,feature:null}),item);
  }
}
assert.deepEqual(seen,new Set(keys));
assert.deepEqual(amberHabitat,new Set([true,false]));
console.log('PASS six seeded standard maps, all 47 deposits and both amber habitats');

{
  const {g,p,home,tile}=field(),t=tile(4,3);
  p.techs=allTech;
  for(const [key,water] of [...keys.map(k=>[k,RESOURCES[k].improvement==='fishery']),['amber',true]]){
    const spec=RESOURCES[key];
    Object.assign(t,{owner:p.id,territoryCity:home.id,terrain:water?'coast':'grass',
      resource:key,feature:null,improvement:null,pillaged:false,visible:true});
    const item=water?'fishery':spec.improvement,gate=IMPROVEMENTS[item].tech;
    if(gate)assert.notEqual(improvementFor({...p,techs:allTech.filter(k=>k!==gate)},t),item);
    assert.equal(improvementFor(p,t),item);
    assert.equal(!!harvestSpec(p,t),spec.category==='bonus');
    const rich=tileYield(t,p),plain=tileYield({...t,resource:null},p);
    for(const yieldKey of YIELD_KEYS)assert.equal(rich[yieldKey]-plain[yieldKey],spec[yieldKey]||0,key+' '+yieldKey);
    const u=E.addUnit(g,p.id,'builder',t.id);
    E.refreshVisibility(g);
    E.applyAction(g,p,{type:'improve',unit:u.id,item});
    assert(developedResource(t),key);
    assert.equal(E.playerResources(g,p)[key],1,key);
    assert.equal(courtLendable(g,p.id,key),1,key);
    assert.deepEqual(courtView(g,p.id).catalogues.find(c=>c.player===p.id).resources,[{key,amount:1}]);
    const city=E.cityYields(g,home);
    assert.equal(city.luxuryAmenities,spec.category==='luxury'?1:0,key);
    if(spec.category==='luxury')assert.equal(congressTargetName('luxuries',key),spec.name);
    t.pillaged=true;
    assert.equal(E.playerResources(g,p)[key],undefined);
    assert.equal(courtLendable(g,p.id,key),0);
    g.units=g.units.filter(v=>v!==u);
  }
}
console.log('PASS builder orders, yield deltas, amenity allocation, trade, congress and pillage');

{
  const {g,p,q,home,tile}=field(),land=tile(4,3),sea=tile(3,4);
  Object.assign(land,{owner:p.id,resource:'amber',improvement:'mine'});
  Object.assign(sea,{owner:p.id,resource:'amber',terrain:'coast',improvement:'fishery'});
  assert.equal(E.playerResources(g,p).amber,2);
  assert.equal(recommendedAidTerms(g,p).resource,'amber');
  land.improvement='farm';
  assert.equal(E.playerResources(g,p).amber,1);
  assert.equal(recommendedAidTerms(g,p).resource,null);
  const agenda=[{topic:'luxuries',targets:byCategory('luxury'),ballots:{}}];
  g.congress.current={id:1,openedTurn:g.turn,closesTurn:g.turn+1,participants:[0,1],weights:{},agenda};
  assert.deepEqual(congressView(g,p.id).current.agenda[0].developed,['amber']);
  g.congress.current=null;
  land.improvement='mine';
  g.congress.resolutions=[{topic:'luxuries',target:'amber',choice:'support',expires:g.turn+2}];
  assert.equal(E.cityYields(g,home).luxuryAmenities,2);
  g.congress.resolutions[0].choice='oppose';
  assert.equal(E.cityYields(g,home).luxuryAmenities,0);
  g.congress.resolutions[0].expires=g.turn;
  assert.equal(E.cityYields(g,home).luxuryAmenities,1);
  g.court.deals.push({from:p.id,to:q.id,endsAt:1000,status:'active',resources:[{key:'amber',amount:1}]});
  assert.equal(courtLendable(g,p.id,'amber'),1);
  assert.equal(E.playerResources(g,q).amber,1);
  assert.equal(courtLendable(g,q.id,'amber'),0);
  const cities=Array.from({length:6},(_,id)=>({id,population:1}));
  assert.deepEqual([...allocateLuxuries(cities,{honey:3,maize:2},()=>0,g).count.values()],[1,1,1,1,0,0]);
}
console.log('PASS cross-habitat duplicates, aid surplus, active trade and resolution expiry');

{
  const g=E.createGame({size:'small',players:2,seed:'CITY-GOODS',playMode:'turns',barbarians:false,autosaveEnabled:false});
  const p=g.players[0],u=g.units.find(u=>u.owner===p.id&&u.type==='settler'),center=g.map.tiles[u.tile];
  center.resource='gems';
  E.applyAction(g,p,{type:'found',unit:u.id});
  assert.equal(E.playerResources(g,p).gems,1);
  assert.equal(courtLendable(g,p.id,'gems'),1);
  const saved=E.serialize(g),restored=E.restore(saved);
  assert.equal(restored.map.tiles[center.id].resource,'gems');
  assert.deepEqual(restored.map.tiles.map(t=>t.resource),g.map.tiles.map(t=>t.resource));
  center.resource='uranium';
  assert.equal(E.playerResources(g,p).uranium,undefined);
  assert.equal(courtLendable(g,p.id,'uranium'),0);
  p.techs.push('atomic');
  assert.equal(E.playerResources(g,p).uranium,1);
}
console.log('PASS retained city deposits, strategic reveal gate and save identity');
