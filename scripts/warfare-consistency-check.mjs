import assert from 'node:assert/strict';
import test from 'node:test';
import * as E from '../src/engine.mjs';
import {cityStateOwner} from '../src/city-states.mjs';
import {FREE_CITY_OWNER} from '../src/free-city-owner.mjs';
import {settleUnitMaintenance,stockCost} from '../src/strategic-stock.mjs';
import {beginWar,allowBorderExit,canEnterTerritory,publicDiplomacy} from '../src/warfare.mjs';
import {gameRandom} from '../src/world.mjs';
import {envoyBudget} from '../src/peace-terms.mjs';
import {courtAssessment,courtTurn} from '../src/court.mjs';
import {neighbors} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';

test('mutiny clears national supply penalties and preserves a loadable world',()=>{
  const {g,p,tile}=field();
  for(let i=0;i<6;i++)E.addUnit(g,p.id,'tank',tile(4+i,5).id);
  p.gold=0;p.unpaidPeriods=3;p.militaryArrears=100;
  settleUnitMaintenance(g,p);
  assert(g.units.every(u=>u.supplyShortage));
  for(let seed=1;seed<1000;seed++){
    if(gameRandom({rngState:seed})<.25){g.rngState=seed;break;}
  }
  E.finishTurn(g,{actions:false});
  const rebels=g.units.filter(u=>u.mutiny);
  assert(rebels.length>0);
  assert(rebels.every(u=>u.owner===-1&&u.supplyShortage===undefined));
  assert(g.units.some(u=>u.owner===p.id&&u.supplyShortage));
  const restored=E.restore(E.serialize(g));
  assert.deepEqual(restored.units,g.units);
});

test('nuclear previews recognize independent enemies and respect fog and neutral cities',()=>{
  const {g,p,other,tile}=field();
  other.owner=FREE_CITY_OWNER;
  const sea=tile(21,4);sea.terrain='coast';
  const carrier=E.addUnit(g,p.id,'nuclearsubmarine',sea.id);
  g.cityStates.states.push({id:1,capturedBy:null,wars:[p.id]});
  const guard=E.addUnit(g,cityStateOwner(1),'warrior',tile(27,3).id);
  p.nuclearStockpile=1;
  p.visible=[other.tile,guard.tile,carrier.tile];
  const preview=()=>E.nuclearTargets(g,p,carrier).find(t=>t.tile===other.tile)?.hint;
  const hit=preview();
  assert.equal(hit.enemyCities,1);
  assert.equal(hit.enemyUnits,1);
  assert.equal(hit.neutral,false);
  p.visible=[other.tile,carrier.tile];
  assert.equal(preview().enemyUnits,0);
  p.visible=[other.tile,guard.tile,carrier.tile];
  other.owner=1;
  const adjacent=E.nuclearTargets(g,p,carrier).find(t=>t.tile===guard.tile);
  assert.equal(adjacent.hint.neutral,true);
  assert.equal(adjacent.hint.enemyCities,0);
});

test('airport mission hints rank only aircraft with a usable resource budget',()=>{
  const {g,p,q,tile,home}=field();
  p.techs=['flight','combustion'];home.population=8;
  beginWar(g,p,q,E.event);
  E.addUnit(g,q.id,'warrior',tile(8,3).id);
  p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];
  const site=tile(2,3);
  const expectMission=expected=>{
    const options=E.legalActions(g,p).filter(a=>a.type==='produce'&&a.item==='airport'&&a.city===home.id);
    assert(options.length);
    assert(options.every(a=>a.hint.airfield===expected));
    assert.equal(options.some(a=>a.hint.airTargets>0),expected);
  };
  Object.assign(site,{owner:p.id,resource:'oil',improvement:'well'});
  assert(E.playerResources(g,p).oil>0);
  p.strategicStock={oil:50};expectMission(false);
  Object.assign(site,{resource:null,improvement:null});
  p.strategicStock={aluminum:stockCost('bomber')};expectMission(true);
  p.strategicStock.aluminum--;expectMission(false);
  p.techs.push('robotics');
  p.strategicStock.aluminum=stockCost('drone');expectMission(true);
  p.strategicStock.aluminum=0;expectMission(false);
  delete g.settings.strategicStock;
  Object.assign(site,{resource:'aluminum',improvement:'mine'});expectMission(true);
  Object.assign(site,{resource:null,improvement:null});expectMission(false);
  p.techs.push('ai');expectMission(true);
});

function sign(g,p,q,deal){
  E.applyAction(g,p,{type:'tradeDeal',player:q.id,deal});
  E.applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
}

test('both sides price the full installment term and settle the final payment exactly once',()=>{
  for(const durationTurns of [10,20,30])for(const reverse of [false,true]){
    const {g,p,q}=field(),stream={goldPerTurn:3},cash={gold:55};
    const deal={durationTurns,give:reverse?cash:stream,receive:reverse?stream:cash};
    const assessment=courtAssessment(g,q,{from:p.id,to:q.id,kind:'tradeDeal',deal});
    assert.equal(assessment.utility,(reverse?-1:1)*(3*durationTurns-55));
    if(!reverse)assert.equal(assessment.accept,durationTurns!==10);
    const payer=reverse?q:p,recipient=reverse?p:q,total=p.gold+q.gold;
    sign(g,p,q,deal);
    const initial=payer.gold;
    for(let i=1;i<=durationTurns+1;i++){
      g.turn++;
      courtTurn(g,E.event);
      courtTurn(g,E.event);
      const d=g.court.deals[0];
      assert.equal(d.paid,3*Math.min(i,durationTurns));
      assert.equal(payer.gold,initial-d.paid);
      assert.equal(payer.gold+recipient.gold,total);
      assert.equal(d.status,i>=durationTurns?'ended':'active');
    }
  }
});

test('war still ends installment obligations before the next payment',()=>{
  const {g,p,q}=field();
  sign(g,p,q,{durationTurns:10,give:{goldPerTurn:3},receive:{gold:20}});
  beginWar(g,p,q,E.event);g.turn++;
  courtTurn(g,E.event);
  assert.equal(g.court.deals[0].paid,0);
  assert.equal(g.court.deals[0].status,'ended');
});

test('one-way borders expire, survive a save, and the grantor can revoke without closing the reverse grant',()=>{
  const {g,p,q,home,other}=field();
  sign(g,p,q,{durationTurns:10,give:{gold:20},receive:{openBorders:true}});
  const visitor=E.addUnit(g,p.id,'warrior',home.tile);
  assert(canEnterTerritory(g,visitor,g.map.tiles[other.tile]));
  assert(!q.relations[p.id].openBorders);
  assert(E.legalActions(g,q).some(a=>a.type==='closeBorders'&&a.player===p.id));
  const h=E.restore(E.serialize(g));
  h.turn+=9;courtTurn(h,E.event,{allowBorderExit});assert(h.players[p.id].relations[q.id].openBorders);
  h.turn++;courtTurn(h,E.event,{allowBorderExit});assert(!h.players[p.id].relations[q.id].openBorders);
  assert(!canEnterTerritory(h,h.units.find(u=>u.id===visitor.id),h.map.tiles[other.tile]));
  sign(g,q,p,{durationTurns:20,give:{gold:20},receive:{openBorders:true}});
  E.applyAction(g,q,{type:'closeBorders',player:p.id});
  assert(!p.relations[q.id].openBorders);
  assert(q.relations[p.id].openBorders);
});

test('a legacy shared deadline survives loading, then each side can send independently after three uses',()=>{
  const {g,p,q,home,other}=field();
  for(const [speaker,c] of [[p,other],[q,home]])speaker.knownCities[c.id]={id:c.id,owner:c.owner,name:c.name,tile:c.tile,isCapital:true};
  beginWar(g,p,q,E.event);
  const w=g.diplomacy.wars[0];w.uses=3;w.nextEnvoyAt=g.turn*20+200;
  const h=E.restore(E.serialize(g)),[a,b]=h.players;
  assert.equal(envoyBudget(h,a.id,b.id).cooldown,200);
  assert.equal(envoyBudget(h,b.id,a.id).cooldown,200);
  h.turn+=9;
  const launch=(speaker,target)=>E.applyAction(h,speaker,{type:'sendEnvoy',player:target.id,terms:{}});
  assert.throws(()=>launch(a,b),/冷却/);
  h.turn++;
  launch(a,b);launch(b,a);
  assert.equal(envoyBudget(h,a.id,b.id).used,5);
  assert.equal(envoyBudget(E.restore(E.serialize(h)),b.id,a.id).cooldown,200);
});

test('a blocked deployment removes envoy candidates without starting the cooldown or charging gold',()=>{
  const {g,p,q,home,other,third}=field();
  for(const c of [other,third])p.knownCities[c.id]={id:c.id,owner:c.owner,name:c.name,tile:c.tile,isCapital:true};
  beginWar(g,p,q,E.event);
  const places=[g.map.tiles[home.tile],...neighbors(g.map,g.map.tiles[home.tile])].filter(t=>t.owner===p.id);
  const guards=places.map(t=>E.addUnit(g,p.id,'warrior',t.id));
  const funds=p.gold;
  const options=()=>E.legalActions(g,p).filter(a=>a.type==='sendEnvoy');
  assert(options().some(a=>a.player===q.id),'friendly guards leave the civilian slot open');
  const blockers=places.map(t=>E.addUnit(g,p.id,'builder',t.id));
  assert.equal(options().length,0);
  const view=publicDiplomacy(g,p.id).negotiators[0];
  assert.match(view.budgets[0].blocked,/部署/);
  assert.equal(view.aidRequests.length,0);
  assert.throws(()=>E.applyAction(g,p,{type:'sendEnvoy',player:q.id,terms:{}}),/部署/);
  assert.equal(p.gold,funds);
  assert.equal(envoyBudget(g,p.id,q.id).cooldown,0);
  g.units=g.units.filter(u=>u!==blockers[0]);
  assert(options().some(a=>a.player===q.id));
  E.applyAction(g,p,{type:'sendEnvoy',player:q.id,terms:{}});
  assert(g.units.some(u=>u.type==='envoy'&&u.tile===guards[0].tile));
  assert.equal(p.gold,funds-10);
});
