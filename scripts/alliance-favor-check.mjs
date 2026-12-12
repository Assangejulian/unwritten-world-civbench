import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as C from '../src/court.mjs';
import {RESOURCES} from '../src/rules.mjs';
import {stockCap} from '../src/strategic-stock.mjs';
import {projectSeat,readSection} from '../src/environment/projection.mjs';
import {field} from './imperial-fixture.mjs';

const act=(g,p,a)=>E.applyAction(g,p,a);
const accept=(g,p)=>act(g,p,{type:'acceptCourt',offer:g.court.offers.at(-1).id});

{
  const {g,p,q}=field();p.diplomaticFavor=40;q.diplomaticFavor=60;
  const money=q.gold;
  act(g,p,{type:'tradeDeal',player:q.id,deal:{give:{favor:20},receive:{gold:50,favor:5}}});
  assert.equal(p.diplomaticFavor,40);assert.equal(q.diplomaticFavor,60);assert.equal(q.gold,money);
  const restore=E.restore(E.serialize(g));
  assert.equal(restore.court.offers.at(-1).deal.give.favor,20);
  assert.equal(projectSeat(g,p.id).court.catalogues.find(c=>c.player===q.id).favor,60);
  assert.equal(readSection(projectSeat(g,q.id),'empire').items.find(c=>c.id===q.id).diplomaticFavor,60);
  accept(g,q);
  assert.equal(p.diplomaticFavor,25);assert.equal(q.diplomaticFavor,75);assert.equal(q.gold,money-50);
  assert.throws(()=>accept(g,q));assert.equal(q.diplomaticFavor,75);
  g.turn+=7;
  act(g,p,{type:'tradeDeal',player:q.id,deal:{give:{favor:20},receive:{gold:50}}});
  p.diplomaticFavor=5;const goldAfter=q.gold;
  assert.throws(()=>accept(g,q),/外交支持不足/);
  assert.equal(q.gold,goldAfter);assert.equal(q.diplomaticFavor,75);
  assert.throws(()=>C.normalizeBundle({favor:-1}),/范围/);
  console.log('Bilateral favor trade, atomic failed revalidation, no double settlement and save/projection passed.');
}

{
  const {g,p,q,home,other}=field();
  act(g,p,{type:'friendship',player:q.id});accept(g,q);
  g.turn+=6;
  act(g,p,{type:'typedAlliance',player:q.id,allianceType:'research'});accept(g,q);
  const r=p.relations[q.id],qr=q.relations[p.id],original=r.allianceUntil,started=r.since;
  assert.throws(()=>act(g,p,{type:'typedAlliance',player:q.id,allianceType:'research'}));
  p.boosts=[];q.techs=['mining','writing'];q.research='pottery';
  g.routes.push({id:g.nextId++,owner:p.id,from:home.id,to:other.id,remaining:25,path:[home.tile,other.tile]});
  for(let t=started+1;t<=started+25;t++){g.turn=t;C.courtTurn(g,E.event,{boost:E.boost});}
  assert.ok(r.alliancePoints>=30);assert.equal(C.allianceLevel(r),2);
  assert.ok(p.boosts.includes('mining'));
  assert.ok(!p.boosts.includes('pottery'));assert.ok(!p.boosts.includes('writing'));assert.equal(C.allianceCityBonus(g,home).science,2);
  // Friendship is expired; the live agreement, not a new friendship, authorizes renewal.
  assert.equal(C.isFriend(g,p.id,q.id),false);
  const originalPoints=[r.alliancePoints,qr.alliancePoints],stamp=r.allianceResearchTurn;
  assert.ok(E.legalActions(g,p).some(a=>a.type==='typedAlliance'&&a.player===q.id&&a.allianceType==='research'));
  assert.throws(()=>act(g,p,{type:'typedAlliance',player:q.id,allianceType:'military'}));
  act(g,p,{type:'typedAlliance',player:q.id,allianceType:'research'});
  assert.equal(g.court.offers.at(-1).renewal,true);assert.equal(r.allianceUntil,original);
  accept(g,q);
  assert.equal(r.allianceUntil,original+C.COURT_RULES.duration);assert.equal(r.since,started);
  assert.deepEqual([r.alliancePoints,qr.alliancePoints],originalPoints);assert.equal(r.allianceResearchTurn,stamp);
  const saved=E.restore(E.serialize(g));
  assert.equal(saved.players[p.id].relations[q.id].allianceUntil,r.allianceUntil);
  assert.equal(C.allianceLevel(saved.players[p.id].relations[q.id]),2);
  g.turn=Math.floor(r.allianceUntil/20);C.courtTurn(g,E.event,{boost:E.boost});
  assert.equal(r.status,'peace');assert.equal(r.openBorders,false);
  console.log('Real trade points, research milestone, eligible renewal without prior friendship and expired borders passed.');
}

{
  const {g,p,q,z}=field();
  let next=0;
  const pair=(owner,resource)=>Array.from({length:2},()=>Object.assign(g.map.tiles[++next],{
    owner:owner.id,resource,improvement:RESOURCES[resource].improvement
  }));
  // Deposit order and partner order deliberately differ from resource order.
  const silk=pair(p,'silk'),gold=pair(p,'gold');
  pair(q,'spices');pair(z,'gems');
  p.met=[z.id,q.id];
  const deals=()=>C.courtActions(g,p).filter(a=>a.type==='tradeDeal');
  const quotes=()=>deals().map(a=>[a.player,a.deal.give.resources[0].key,a.deal.receive.resources[0].key]);
  const expected=key=>[[z.id,key,'gems'],[q.id,key,'spices']];
  let scans=0;
  const iterate=g.map.tiles[Symbol.iterator];
  g.map.tiles[Symbol.iterator]=function(){scans++;return iterate.call(this);};
  try{
    assert.deepEqual(quotes(),expected('gold'));
    assert.equal(scans,1,'one map walk for all partners');
    g.court.ready[p.id+':'+q.id]=g.court.ready[p.id+':'+z.id]=2000;
    assert.deepEqual(quotes(),[]);
    assert.equal(scans,1,'no scan when all contacts are on cooldown');
    g.court.ready={};
  }finally{delete g.map.tiles[Symbol.iterator];}
  gold[1].pillaged=true;
  assert.deepEqual(quotes(),expected('silk'),'changes within the same turn invalidate the prior decision');
  silk[0].pillaged=true;
  const iron=pair(p,'iron');iron[1].pillaged=true;
  g.settings.strategicStock=1;p.strategicStock={iron:stockCap(g,p)};
  assert.deepEqual(quotes(),[],'an unrevealed deposit is not tradable');
  p.techs=['bronze'];
  assert.deepEqual(quotes(),expected('iron'));
  p.strategicStock.iron=0;
  assert.deepEqual(quotes(),[],'a single copy needs a near-full stockpile');
  p.strategicStock.iron=stockCap(g,p);
  act(g,p,deals().find(a=>a.player===q.id));
  iron[0].pillaged=true;
  assert.throws(()=>accept(g,q),/可出借资源不足/);
  assert.equal(g.court.deals.length,0,'acceptance rechecks the live supply atomically');
  console.log('One supply scan preserves resource and partner order, cooldown, reveal, stockpile and live revalidation.');
}
