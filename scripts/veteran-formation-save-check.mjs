// Save regression through the same serial command path used by the player server.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {cityStateOwner} from '../src/city-states.mjs';
import {deckAircraft} from '../src/carrier-groups.mjs';
import {villageRewardOptions} from '../src/encounters.mjs';
import {veteranCapacity} from '../src/rules.mjs';
import {maxUnitHp} from '../src/air-warfare.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {gameRandom} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';

const invalid=/Invalid veteran training\./;
const byId=(g,id)=>g.units.find(u=>u.id===id);
const soldier=(f,type,x,y,level,veteranTraits,extra={})=>Object.assign(
  E.addUnit(f.g,f.p.id,type,f.tile(x,y).id),{level,xp:25*level,veteranTraits,...extra});
const merge=(u,v)=>({type:'mergeCorps',unit:u.id,targetUnit:v.id});
function start(f,t){const s=new GameSimulation(f.g);t.after(()=>s.dispose());assert(s.turnBased&&s.activePlayer===f.p.id);return s;}
function reload(g){return E.restore(E.serialize(g));}
function toLegacy(g){const raw=JSON.parse(E.serialize(g));delete raw.settings.veteranFormationRules;return raw;}
function mergeThroughPlayer(t,f,u,v){
  E.refreshVisibility(f.g);
  const s=start(f,t);
  assert(E.legalActions(f.g,f.p).some(a=>a.type==='mergeCorps'&&a.unit===u.id&&a.targetUnit===v.id));
  s.command(f.p,merge(u,v));
  assert(!byId(f.g,v.id));
  return reload(f.g);
}

test('two legal units can form a corps without losing the surviving unit’s own slots',t=>{
  const f=field(),u=soldier(f,'warriormonk',3,3,4,['medicine','terrain']),v=soldier(f,'warriormonk',4,3,4,['bastion']);
  reload(f.g);
  const after=mergeThroughPlayer(t,f,u,v);
  assert.equal(u.formation,'corps');
  assert.equal(veteranCapacity(u),2);
  assert.deepEqual(u.veteranTraits,['medicine','terrain']);
  assert.deepEqual(byId(after,u.id).veteranTraits,u.veteranTraits);
});

test('army inheritance deduplicates and uses the higher rank, not a fixed three slots',t=>{
  const f=field(),u=soldier(f,'warrior',3,3,1,['medicine'],{formation:'corps'}),
    v=soldier(f,'warrior',4,3,5,['assault','medicine','terrain']);
  const after=mergeThroughPlayer(t,f,u,v);
  assert.equal(u.formation,'army');assert.equal(u.level,5);assert.equal(u.xp,125);
  assert.deepEqual(byId(after,u.id).veteranTraits,['medicine','assault','terrain']);
});

test('a granted trait belongs to its original unit; a rank-zero survivor cannot invent a slot',t=>{
  const f=field(),u=soldier(f,'warrior',3,3,0,[]),v=soldier(f,'warrior',4,3,0,['terrain'],{trainedTrait:'terrain'});
  const after=mergeThroughPlayer(t,f,u,v);
  assert.equal(u.formation,'corps');
  assert.equal(veteranCapacity(u),0);assert.equal(u.trainedTrait,undefined);
  assert.deepEqual(byId(after,u.id).veteranTraits,[]);
});

function carrierFixture(){
  const f=field();
  const a=f.tile(11,11),b=f.tile(12,11);
  a.terrain=b.terrain='coast';
  const u=soldier(f,'aircraftcarrier',11,11,2,['helmsman']),v=soldier(f,'aircraftcarrier',12,11,2,['bombardment_sea']);
  const plane=host=>Object.assign(E.addUnit(f.g,f.p.id,'fighter',host.tile),{carrierId:host.id});
  return {f,u,v,plane,uPlane:plane(u),vPlane:plane(v)};
}
test('carrier consolidation retains both legal aircraft under the surviving carrier',t=>{
  const {f,u,v,uPlane,vPlane}=carrierFixture();
  reload(f.g);
  const after=mergeThroughPlayer(t,f,u,v),survivor=byId(after,u.id);
  const deck=deckAircraft(after,survivor).sort((x,y)=>x.id-y.id);
  assert.deepEqual(deck.map(a=>[a.id,a.carrierId,a.tile]),[[uPlane.id,u.id,u.tile],[vPlane.id,u.id,u.tile]]);
  assert.deepEqual(survivor.veteranTraits,['helmsman','bombardment_sea']);
});
test('carrier consolidation checks retained deck promotions, not the sum of both capacities',t=>{
  const {f,u,v,plane}=carrierFixture();
  u.veteranTraits=['flightDeck'];
  v.veteranTraits=['flightDeck','hangarDeck'];
  plane(u);plane(v);
  assert(E.canMergeCorps(f.g,f.p,u,v));
  const extra=plane(v);
  assert(!E.canMergeCorps(f.g,f.p,u,v));
  f.g.units=f.g.units.filter(x=>x!==extra);
  const after=mergeThroughPlayer(t,f,u,v),ship=byId(after,u.id);
  assert.deepEqual(ship.veteranTraits,['flightDeck','hangarDeck']);
  assert.equal(deckAircraft(after,ship).length,4);
});
test('carrier merger refuses excess aircraft and active service without altering state',t=>{
  const {f,u,v,plane,vPlane}=carrierFixture();
  const s=start(f,t);
  const rejectUnchanged=()=>{
    assert(!E.canMergeCorps(f.g,f.p,u,v));assert(!E.canMergeCorps(f.g,f.p,v,u));
    const before=E.serialize(f.g);
    assert.throws(()=>s.command(f.p,merge(u,v)),/无法整编/);
    assert.equal(E.serialize(f.g),before);
  };
  const extra=plane(u);
  reload(f.g);
  rejectUnchanged();
  f.g.units=f.g.units.filter(x=>x.id!==extra.id);
  assert(E.canMergeCorps(f.g,f.p,u,v));
  vPlane.activity={action:{type:'attack'},started:0,ends:2};
  rejectUnchanged();
  delete vPlane.activity;
  // A destination reservation counts as busy even before the aircraft reaches the deck.
  const inbound=E.addUnit(f.g,f.p.id,'fighter',f.home.tile);
  inbound.activity={action:{type:'rebase',carrier:v.id},started:0,ends:2};
  rejectUnchanged();
});

test('legacy formation recovery keeps the old acquisition order and is idempotent after resave',()=>{
  const f=field(),u=soldier(f,'warriormonk',3,3,4,['medicine','terrain'],{formation:'corps'}),
    v=soldier(f,'warrior',4,3,2,['assault'],{formation:'army'}),w=soldier(f,'warrior',5,3,2,['terrain'],{trainedTrait:'terrain'});
  f.tile(11,11).terrain='coast';
  const ship=soldier(f,'galley',11,11,2,['helmsman'],{formation:'corps'});
  const legacy=toLegacy(f.g);
  byId(legacy,u.id).veteranTraits.push('bastion');
  byId(legacy,v.id).veteranTraits.push('medicine');
  byId(legacy,ship.id).veteranTraits.push('bombardment_sea');
  const original=JSON.stringify(legacy),after=E.restore(original);
  assert.equal(JSON.stringify(legacy),original);
  assert.equal(after.settings.veteranFormationRules,1);
  for(const unit of [u,v,w,ship]){
    const got=byId(after,unit.id);
    assert.deepEqual(got.veteranTraits,unit.veteranTraits);
    for(const key of ['type','formation','level','xp','owner','tile','trainedTrait'])assert.equal(got[key],unit[key]);
  }
  const rewritten=E.serialize(after);
  assert.equal(E.serialize(E.restore(rewritten)),rewritten);
});

test('returned levies and mutineers keep capacity earned before their owner changed',()=>{
  const g=E.createGame({players:2,size:'small',seed:'VETERAN-RETURNED',barbarians:false});
  const state=g.cityStates.states[0];assert(state);
  const levy=E.addUnit(g,cityStateOwner(state.id),'warrior',state.tile),rebel=E.addUnit(g,-1,'warrior',g.map.starts[0]);
  Object.assign(levy,{cityState:state.id,level:2,xp:50,formation:'corps',veteranTraits:['terrain']});
  Object.assign(rebel,{mutiny:true,level:1,xp:25,formation:'army',veteranTraits:['bastion']});
  for(const unit of [levy,rebel])assert.deepEqual(byId(reload(g),unit.id).veteranTraits,unit.veteranTraits);
  const old=toLegacy(g);
  for(const unit of [levy,rebel])byId(old,unit.id).veteranTraits.push('medicine');
  const after=E.restore(JSON.stringify(old));
  for(const unit of [levy,rebel])assert.deepEqual(byId(after,unit.id).veteranTraits,unit.veteranTraits);
});

test('malformed traits, impossible formations and over-cap current saves still fail',()=>{
  const f=field(),u=soldier(f,'warrior',3,3,1,['assault'],{formation:'corps'});
  const old=JSON.stringify(toLegacy(f.g));
  for(const changes of [
    {formation:undefined},{formation:'fleet'},{owner:1000},{owner:-1},{owner:-42},
    {type:'builder'},{type:'fighter'},{type:'drone'},{level:-1},
    {type:'galley',veteranTraits:['assault','terrain']},
    {type:'galley',veteranTraits:['medicine','dogfight']},
    {veteranTraits:['assault','bombardment_sea']},{veteranTraits:['assault','assault']},
    {veteranTraits:['invented','assault']},{veteranTraits:['assault',['terrain']]},
    {veteranTraits:'assault'},{veteranTraits:['assault','medicine','terrain','bastion']},
  ]){
    const g=JSON.parse(old);Object.assign(byId(g,u.id),{veteranTraits:['assault','medicine'],...changes});
    assert.throws(()=>E.restore(JSON.stringify(g)),/Invalid (veteran training|unit formation)\./,JSON.stringify(changes));
  }
  const invalidNew=JSON.parse(E.serialize(f.g));
  byId(invalidNew,u.id).veteranTraits.push('medicine');
  assert.throws(()=>E.restore(JSON.stringify(invalidNew)),invalid);
  invalidNew.settings.veteranFormationRules=2;
  assert.throws(()=>E.restore(JSON.stringify(invalidNew)),/Invalid veteran formation rules\./);
  const badLegacy=JSON.parse(old);
  byId(badLegacy,u.id).veteranTraits.push('medicine');byId(badLegacy,u.id).tile=-1;
  assert.throws(()=>E.restore(JSON.stringify(badLegacy)),/存档实体数据无效/);
});

function upgradeFixture(){
  const f=field(),u=soldier(f,'hetairoi',3,3,0,['assault']);
  // Simulate a valid old unit with trait provenance implicit in its initial unit type.
  delete u.innateTraits;
  f.p.techs.push('castles');f.p.strategicStock={...f.p.strategicStock,horses:100};
  Object.assign(f.tile(4,3),{owner:f.p.id,resource:'horses',improvement:'pasture'});
  E.refreshVisibility(f.g);
  assert.equal(veteranCapacity(byId(reload(f.g),u.id)),1);
  return {f,u};
}
test('paid upgrades preserve earned and innate veteran traits from an old unit spelling',t=>{
  const {f,u}=upgradeFixture(),s=start(f,t);
  const option=E.unitUpgradeOptions(f.g,f.p,u).find(o=>o.item==='courser');
  assert(option?.available,JSON.stringify(option));
  s.command(f.p,{type:'upgrade',unit:u.id,item:option.item,expectedCost:option.goldCost});
  assert.equal(u.type,'courser');
  const after=byId(reload(f.g),u.id);
  assert.deepEqual(after.innateTraits,['assault']);
  assert.deepEqual(after.veteranTraits,['assault']);
});
test('a real move into a village preserves the same legacy innate slot on a free upgrade',t=>{
  const {f,u}=upgradeFixture(),target=f.tile(4,3);
  target.village=true;
  const s=start(f,t);
  const opts=villageRewardOptions(f.g,f.p,{...u,tile:target.id},{
    deploymentFree:E.deploymentFree,maxUnitHp,freeUpgrades:()=>['courser'],
  });
  const i=opts.findIndex(x=>x.key==='upgrade'),total=opts.reduce((n,x)=>n+x.weight,0);
  assert(i>=0);const min=opts.slice(0,i).reduce((n,x)=>n+x.weight,0),max=min+opts[i].weight;
  const rng=Array.from({length:4096},(_,i)=>i).find(rngState=>{
    const roll=gameRandom({rngState})*total;return roll>=min&&roll<max;
  });
  assert.notEqual(rng,undefined);f.g.rngState=rng;
  s.command(f.p,{type:'move',unit:u.id,tile:target.id});
  assert.equal(u.type,'courser');
  const after=byId(reload(f.g),u.id);
  assert.deepEqual(after.innateTraits,['assault']);
  assert.deepEqual(after.veteranTraits,['assault']);
});
