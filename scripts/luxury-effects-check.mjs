// No browser, save files, live sessions or pre-existing match logs required.
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {courtLendable} from '../src/court.mjs';
import {congressTurn,congressView,congressActions} from '../src/congress.mjs';
import {cityStatesTurn,suzerain,suzerainUniqueBonus} from '../src/city-states.mjs';
import {cityStateOwner} from '../src/trade-destinations.mjs';
import {governorBonus} from '../src/governors.mjs';
import {epochCityBonuses} from '../src/epoch.mjs';
import {uniqueCityBonuses} from '../src/leader-events.mjs';
import {evaluateAgendas,agendaContext} from '../src/leader-agendas.mjs';
import {field} from './imperial-fixture.mjs';

const keys=Object.keys(R.RESOURCES).filter(k=>R.RESOURCES[k].category==='luxury');
assert.equal(keys.length,29);
const seed=E.serialize(field().g);
function world(){
  const g=E.restore(seed),[p,q,z]=g.players,[home,other]=g.cities;
  for(const player of g.players){
    player.techs=Object.keys(R.TECHS).filter(k=>R.TECHS[k].era<=2);
    player.civics=['code'];player.diplomaticFavor=500;player.research=player.civic=null;
  }
  g.settings.victories=['score','diplomacy'];
  const tile=(x,y)=>g.map.tiles[y*g.map.width+x];
  return {g,p,q,z,home,other,tile};
}
function deposit(t,key,city=null,sea=R.RESOURCES[key].improvement==='fishery'){
  Object.assign(t,{owner:city?.owner??null,territoryCity:city?.id??null,resource:key,
    terrain:sea?'coast':'grass',feature:null,pillaged:false,improvement:null});
  t.improvement=R.resourceImprovement(t);
  return t;
}
function addState(g,tile){
  const state={id:1,name:'桑给巴尔',type:'military',tile:tile(14,10).id,territory:[tile(14,10).id,tile(15,10).id],
    hp:200,met:[0,1],wars:[],envoys:{0:3},capturedBy:null,population:2,culture:0,foundedTurn:1};
  g.cityStates.states=[state];tile(14,10).cityState=state.id;tile(15,10).cityStateTerritory=state.id;
  return state;
}
function vote(g,key,choice){
  for(let i=0;i<8;i++){
    g.turn=g.congress.nextTurn;congressTurn(g,E.event);
    const c=g.congress.current,a=c?.agenda.find(x=>x.topic==='luxuries');
    assert(c);
    if(a){
      assert(a.targets.includes(key),key);
      const projected=congressView(g,0).current.agenda.find(x=>x.topic==='luxuries');
      assert(projected.developed.includes(key),key);
      const recommendation=congressActions(g,g.players[0],E.playerResources).find(x=>x.topic==='luxuries');
      assert.equal(recommendation.target,key);
      assert.equal(recommendation.choice,'support');
      for(const p of g.players)E.applyAction(g,p,{type:'voteCongress',congress:c.id,topic:a.topic,choice,target:key,extra:0});
    }
    g.turn=c.closesTurn;congressTurn(g,E.event);
    if(!a)continue;
    const resolution=R.resolution(g,'luxuries');
    assert.equal(resolution.target,key);assert.equal(resolution.choice,choice);return resolution;
  }
  assert.fail('Missing luxury motion: '+key);
}
function supply(g,p,key,n){
  assert.equal(E.playerResources(g,p)[key]||0,n,key+' supply for '+p.id);
}
function deliveries(g,city,key,n){
  const y=E.cityYields(g,city);
  assert.equal(y.luxuryAmenities,n,key+' amenities for '+city.id);
  assert.deepEqual(y.luxuryResources,n?[key]:[]);
}
function trade(g,p,q,key){
  E.applyAction(g,p,{type:'tradeDeal',player:q.id,deal:{give:{resources:[{key,amount:1}]}}});
  E.applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
}

for(const key of keys){
  const {g,p,q,z,home,other,tile}=world();
  const t=deposit(tile(4,3),key,home),item=t.improvement;t.improvement=null;
  const base=E.cityYields(g,home).amenities;
  const u=E.addUnit(g,p.id,'builder',t.id);
  E.refreshVisibility(g);
  E.applyAction(g,p,{type:'improve',unit:u.id,item});
  assert.equal(E.cityYields(g,home).amenities,base+1,key);
  supply(g,p,key,1);deliveries(g,home,key,1);
  p.policies=['capitalism'];
  assert.equal(E.cityYields(g,home).amenities,base,key+' should offset the small-city penalty');
  p.policies=[];
  const t2=deposit(tile(3,4),key,home,key==='amber'||R.isWater(t));
  supply(g,p,key,2);deliveries(g,home,key,1);
  t2.pillaged=true;
  assert.equal(courtLendable(g,p.id,key),1);
  q.leaderKey='hatshepsut';
  trade(g,p,q,key);
  supply(g,p,key,0);supply(g,q,key,1);
  deliveries(g,home,key,0);deliveries(g,other,key,1);
  assert.equal(courtLendable(g,q.id,key),0);
  assert.equal(evaluateAgendas(g,q,p).historical.delta,10);
  p.relations[z.id].status=z.relations[p.id].status='war';
  u.tile=home.tile;
  const raider=E.addUnit(g,z.id,R.isWater(t)?'galley':'warrior',t.id);
  E.refreshVisibility(g);
  E.applyAction(g,z,{type:'pillage',unit:raider.id});
  assert.equal(t.pillaged,true);
  supply(g,q,key,0);deliveries(g,other,key,0);
  assert.notEqual(evaluateAgendas(g,q,p).historical.delta,10);
  g.units=g.units.filter(unit=>unit!==raider);
  u.tile=t.id;u.moves=2;u.acted=false;
  E.applyAction(g,p,{type:'repair',unit:u.id});
  supply(g,q,key,1);deliveries(g,other,key,1);
  assert.equal(evaluateAgendas(g,q,p).historical.delta,10);
  g.turn=g.court.deals.at(-1).endsAt/20;
  supply(g,p,key,1);supply(g,q,key,0);
  deliveries(g,home,key,1);deliveries(g,other,key,0);
  assert.notEqual(evaluateAgendas(g,q,p).historical.delta,10);
}
console.log('PASS 29 builder orders, policy offsets, duplicate copies, accepted deals, leader reactions, land/sea pillage, repair and expiry');

for(const key of keys){
  const {g,p,q,home,other,tile}=world(),s=addState(g,tile);
  const t=deposit(tile(15,10),key),item=t.improvement;t.improvement=null;
  assert.equal(suzerain(g,s),p.id);
  supply(g,p,key,0);
  const base=E.cityYields(g,home).amenities;
  assert.equal(suzerainUniqueBonus(g,p,home).amenities,2);
  t.improvement=item;
  supply(g,p,key,1);supply(g,q,key,0);
  assert.equal(courtLendable(g,p.id,key),0);
  assert.equal(E.cityYields(g,home).amenities,base+1);
  s.envoys[1]=3;supply(g,p,key,0);supply(g,q,key,0);
  assert.equal(E.cityYields(g,home).amenities,base-2);
  s.envoys[1]=4;supply(g,p,key,0);supply(g,q,key,1);
  deliveries(g,other,key,1);
  t.pillaged=true;supply(g,q,key,0);t.pillaged=false;
  s.wars.push(q.id);supply(g,p,key,1);supply(g,q,key,0);
  deposit(tile(4,3),key,home,key==='amber'||R.isWater(t));
  supply(g,p,key,2);deliveries(g,home,key,1);assert.equal(courtLendable(g,0,key),1);
  const law=vote(g,key,'support');deliveries(g,home,key,2);
  s.envoys[0]=2;deliveries(g,home,key,1);s.envoys[0]=3;
  g.turn=law.expires;congressTurn(g,E.event);deliveries(g,home,key,1);
}
console.log('PASS 29 exclusive city-state supplies, ties, war, loss, non-transferability, subsidies and expiration');

for(const key of keys){
  const {g,p,home,tile}=world();addState(g,tile);
  const stateTile=deposit(tile(15,10),key);
  deposit(tile(4,3),key,home);
  const law=vote(g,key,'oppose');
  deliveries(g,home,key,0);supply(g,p,key,2);
  assert.equal(suzerainUniqueBonus(g,p,home).amenities,2);
  stateTile.pillaged=true;deliveries(g,home,key,0);
  g.turn=law.expires;congressTurn(g,E.event);
  deliveries(g,home,key,1);
}
console.log('PASS all 29 luxury sanctions affect amenities only and preserve Zanzibar');

for(const key of keys){
  const {g,p,q,home,other,tile}=world();
  p.leaderKey='mansa-musa';p.techs=['currency'];p.civics=[];
  q.leaderKey='mansa-musa';q.techs=['currency'];q.civics=[];
  const t=deposit(tile(4,3),key,home),item=t.improvement;
  q.knownTiles={[t.id]:{...t}};
  assert.deepEqual(agendaContext(g).pair(q,p).land.luxuries,new Set([key]));
  q.knownTiles[t.id].pillaged=true;
  assert.deepEqual(agendaContext(g).pair(q,p).land.luxuries,new Set());
  home.worked=[t.id];
  p.governors.roster.gov_merchant={city:home.id,establishedAt:0,promotions:['a']};
  g.routes=[{from:home.id,to:other.id,owner:0}];
  home.buildings.push('mortuary_temple','grand_bazaar');
  function local(gold,bonus,tradeGold){
    const b=uniqueCityBonuses(g,p,home);
    assert.equal(b.flat.gold,gold,key+' bazaar');
    assert.equal(b.flat.production||0,bonus,key+' temple');
    assert.equal(b.flat.tourism||0,bonus,key+' temple tourism');
    assert.equal(governorBonus(g,home).flat.gold,tradeGold,key+' governor');
  }
  local(3,2,5);
  t.improvement='farm';local(0,0,3);
  assert.deepEqual(epochCityBonuses(g,home).flat,{});
  t.improvement=item;t.pillaged=true;local(0,0,3);
  t.pillaged=false;
  const t2=deposit(tile(3,4),key,home,key==='amber'||R.isWater(t));
  home.worked.push(t2.id);local(6,2,5);
  assert.deepEqual(epochCityBonuses(g,home).flat,{gold:3,faith:1});
  g.wonders.knossos_palace={city:home.id};tile(3,2).terrain='coast';
  assert.deepEqual(epochCityBonuses(g,home).flat,{gold:5,faith:1,culture:1});
  g.routes=[];t2.pillaged=true;trade(g,p,q,key);
  assert.deepEqual(epochCityBonuses(g,home).flat,{});
  assert.deepEqual(epochCityBonuses(g,other).flat,{gold:3,faith:1});
  const state=addState(g,tile);
  deposit(tile(15,10),key);
  E.evaluate(g,()=>assert.deepEqual(epochCityBonuses(g,home).flat,{gold:5,faith:1,culture:1}));
  state.envoys[0]=0;
  E.evaluate(g,()=>assert.deepEqual(epochCityBonuses(g,home).flat,{}));
}
console.log('PASS 29 goods for Currency, Mansa Musa, Knossos, two unique buildings, merchant governor, imports and exports');

for(const [key,sea] of [...keys.map(k=>[k,R.RESOURCES[k].improvement==='fishery']),['amber',true]]){
  const {g,p,tile}=world(),state=addState(g,tile);
  const site=deposit(tile(15,10),key,null,sea),item=site.improvement;
  site.improvement=null;
  if(item==='plantation')site.feature='jungle';
  const u=E.addUnit(g,cityStateOwner(state.id),'builder',state.tile);
  u.cityState=state.id;
  const turn=()=>{cityStatesTurn(g,{...E,deploymentFree:()=>false});g.turn++;};
  turn();assert.equal(u.tile,site.id,key+' city-state builder path');
  if(site.feature){
    turn();assert.equal(site.feature,null);supply(g,p,key,0);
  }
  turn();
  assert.equal(site.improvement,item,key+' city-state improvement');
  supply(g,p,key,1);
  const before=u.charges;
  site.pillaged=true;supply(g,p,key,0);
  turn();supply(g,p,key,1);
  assert.equal(u.charges,before,key+' repair charge');
}
console.log('PASS independent builders travel, clear, improve and repair all 29 goods, including both amber habitats');

{
  const {g,p,home,tile}=world(),cities=[home];
  for(const [x,y] of [[4,12],[10,4],[10,12],[17,4],[17,12]])cities.push(E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(x,y).id)));
  cities.forEach((c,i)=>c.population=1+i*3);
  for(const key of keys){
    deposit(tile(4,3),key,home);
    const allocations=E.evaluate(g,()=>cities.map(c=>E.cityYields(g,c).luxuryAmenities));
    assert.deepEqual(allocations,[0,0,1,1,1,1],key+' four neediest cities');
  }
}
{
  const {g,p,home,other,tile}=world();
  p.leaderKey='mansa-musa';p.techs=['currency'];p.civics=[];
  g.wonders.knossos_palace={city:home.id};tile(3,2).terrain='coast';
  p.governors.roster.gov_merchant={city:home.id,establishedAt:0,promotions:['a']};
  g.routes=[{from:home.id,to:other.id,owner:0}];
  home.worked=keys.slice(0,8).map((k,i)=>deposit(tile(3+i,4),k,home).id);
  assert.deepEqual(epochCityBonuses(g,home).flat,{gold:25,faith:6,culture:4});
  assert.equal(governorBonus(g,home).flat.gold,9);
}
console.log('PASS six-city priority, all 29 observed goods and per-source caps');
console.log('Covered:',keys.join(', '));
