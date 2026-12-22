// Exercise the v3 congress through actual votes, settlement, saves and player projections.
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as C from '../src/congress.mjs';
import * as R from '../src/rules.mjs';
import * as H from '../src/heritage.mjs';
import * as CS from '../src/city-states.mjs';
import * as Cyber from '../src/cyber.mjs';
import {applyReward} from '../src/epoch.mjs';
import {tradeLedger} from '../src/trade-yields.mjs';
import {allocateLuxuries} from '../src/luxury-allocation.mjs';
import {dispatchPower} from '../src/power-grid.mjs';
import {spreadReligion,theologicalTarget} from '../src/religion.mjs';
import {field} from './imperial-fixture.mjs';

const seed=E.serialize(field().g);
function world(era=2){
 const g=E.restore(seed),[p,q,z]=g.players,[home,other,third]=g.cities;
 for(const o of g.players){
  o.techs=Object.keys(R.TECHS).filter(k=>R.TECHS[k].era<=era);
  o.civics=['code'];o.research=o.civic=null;o.diplomaticFavor=500;
 }
 g.settings.victories=['score','diplomacy'];
 const tile=(x,y)=>g.map.tiles[32*y+x];
 return {g,p,q,z,home,other,third,tile};
}
const turn=g=>C.congressTurn(g,E.event);
function open(g){
 g.turn=g.congress.nextTurn;turn(g);const c=g.congress.current;
 assert(c);return c;
}
function close(g){
 g.turn=g.congress.current.closesTurn;turn(g);
}
function cast(g,p,a,choice,target,extra=0){
 E.applyAction(g,p,{type:'voteCongress',congress:g.congress.current.id,topic:a.topic,choice,target,extra});
}
function enact(g,topic,choice,target){
 let a;
 for(let i=0;i<6;i++){
  a=open(g).agenda.find(v=>v.topic===topic);
  if(a)break;
  close(g);
 }
 assert(a,topic);
 for(const p of g.players)cast(g,p,a,choice,target);
 close(g);const r=R.resolution(g,topic);
 assert.equal(r?.choice,choice);assert.equal(r.target,target);return r;
}
function expire(g){g.turn=Math.max(...g.congress.resolutions.map(r=>r.expires));turn(g);}
const errors=[];
function check(title,f){
 try{f();console.log('PASS',title);}catch(e){errors.push(e);console.error('FAIL',title,e.stack);}
}

check('All twelve motions are reachable in the proper eras, with two distinct motions and a conditional leadership ballot',()=>{
 const topics=new Set();
 for(const era of [2,3,4,5,6,7,8]){
  const {g,p,tile}=world(era);p.religion='wisdom';
  Object.assign(tile(3,4),{owner:p.id,improvement:'mine',resource:'gems'});
  assert.equal(g.congress.version,3);
  assert.equal(C.congressView(g,p.id).modern,era>=4);
  for(let i=0;i<5;i++){
   const c=open(g);
   assert.equal(c.agenda.length,era>=5?3:2);
   assert.equal(new Set(c.agenda.map(a=>a.topic)).size,c.agenda.length);
   for(const a of c.agenda){
    const def=C.CONGRESS_TOPICS[a.topic];assert(def.era<=era);
    if(a.topic!=='leadership')assert.equal(def.era,era<4?2:era<6?4:6);
    assert(a.targets.length);if(def.targetType!=='civ')for(const k of a.targets)assert(C.congressTargetName(a.topic,k));
    topics.add(a.topic);
   }
   for(const x of C.congressActions(g,p))E.applyAction(g,p,x);
   close(g);C.validateCongress(g);
  }
 }
 assert.equal(topics.size,13);
});
check('Target validation, sealed ballots, aggregate A/B tally, refund tiers, secrecy, one-time score and save round trips',()=>{
 const {g,p,q,z}=world();const c=open(g),a=c.agenda[0];
 assert.equal(a.topic,'charter');
 for(const t of [99,'1',undefined])assert.throws(()=>cast(g,p,a,'support',t));
 assert.throws(()=>cast(g,p,a,'abstain',q.id));
 assert.equal(p.diplomaticFavor,500);
 cast(g,p,a,'support',q.id,3);cast(g,q,a,'support',p.id,1);cast(g,z,a,'oppose',p.id,4);
 assert.throws(()=>cast(g,p,a,'support',q.id,1));
 assert.deepEqual(E.restore(E.serialize(g)).congress,g.congress);
 const malformed=JSON.parse(E.serialize(g));malformed.congress.current.agenda[0].ballots[p.id].target=30;
 assert.throws(()=>E.restore(JSON.stringify(malformed)));
 p.met=[q.id];
 const view=C.congressView(g,p.id);
 assert.equal(view.seats.find(s=>s.id===z.id).points,null);
 assert.equal(view.current.weights[z.id],undefined);assert.deepEqual(Object.keys(view.current.agenda[0].ballots),['0']);
 close(g);
 assert.deepEqual(a.tally,{support:6,oppose:5,abstain:0});assert.equal(a.result.target,q.id);
 assert.deepEqual(g.players.map(o=>o.diplomaticFavor),[440,495,500]);
 assert.deepEqual(g.players.map(o=>o.diplomaticPoints),[1,0,0]);
 const saved=E.restore(E.serialize(g));turn(saved);assert.deepEqual(saved.congress,g.congress);
 assert.deepEqual(Object.keys(C.congressView(g,p.id).history[0].agenda[0].ballots),['0']);
});
check('Signed slates are all-or-nothing and private through observation, spectator snapshots, history and reload',()=>{
 const {g,p,q,z}=world(),c=open(g),[first,second]=c.agenda;
 assert.equal(second.topic,'luxuries');
 assert.deepEqual(second.targets,Object.keys(R.RESOURCES).filter(k=>R.RESOURCES[k].category==='luxury'));
 const submit=votes=>E.applyAction(g,p,{type:'voteCongress',congress:c.id,votes});
 const one={topic:first.topic,choice:'support',target:q.id,extra:2};
 const two={topic:second.topic,choice:'oppose',target:'silk',extra:1};
 assert.throws(()=>submit([one]));assert.throws(()=>submit([one,one]));
 assert.throws(()=>submit([one,{...two,target:'wheat'}]));
 p.diplomaticFavor=39;assert.throws(()=>submit([one,two]));
 assert.equal(p.diplomaticFavor,39);assert.deepEqual(first.ballots,{});assert.deepEqual(second.ballots,{});
 p.diplomaticFavor=40;submit([two,one]);assert.equal(p.diplomaticFavor,0);assert.throws(()=>submit([two,one]));
 for(const x of [q,z]){cast(g,x,first,'oppose',z.id,2);cast(g,x,second,'oppose','silk');}
 for(const [view,state] of [[-1,E.snapshot(g,-1)],[p.id,E.snapshot(g,p.id)],[q.id,E.observation(g,q)]]){
  const s=state.congress||state.world?.congress;
  assert(s);assert(!s.seats.some(x=>'submitted' in x||'weight' in x));
  const visible=view<0?[]:[String(view)];
  assert.deepEqual(Object.keys(s.current.weights),visible);
  for(const a of s.current.agenda){
   assert.deepEqual(Object.keys(a.ballots),visible);
   for(const k of ['submitted','targetTally','result','tally'])assert(!(k in a));
  }
 }
 close(g);
 const saved=E.restore(E.serialize(g));
 const [a,b]=C.congressView(saved,p.id).history[0].agenda;
 assert.deepEqual(a.targetTally[q.id],[3,0]);assert.deepEqual(a.targetTally[z.id],[0,6]);
 assert.equal(a.ballots[p.id].refund,30);assert.equal(b.ballots[p.id].points,1);
 assert.deepEqual(b.targetTally.silk,[0,4]);
 assert.deepEqual(Object.keys(a.ballots),['0']);
 const observer=E.snapshot(saved,-1);
 assert(observer.congress.history[0].agenda.every(a=>!Object.keys(a.ballots).length));
 assert(observer.players.every(o=>o.diplomaticLedger.every(x=>!x.source.startsWith('congress:'))));
});
check('Complete target sets include undeveloped luxuries, specialty districts, every city-state and great person class, revealed fuels and era-specific forces',()=>{
 for(const era of [2,4,5]){
  const {g,p,q}=world(era);p.religion='wisdom';q.religion='sea';
  const lists={};
  for(let i=0;i<5;i++){
   for(const a of open(g).agenda)lists[a.topic]=a.targets;
   close(g);
  }
  if(era===2){
   assert.deepEqual(new Set(lists.doctrine),new Set(['sea','wisdom']));
   for(const key of ['campus','theater','holy','commercial','barracks','harbor','industrial','waterpark','entertainment','preserve'])assert(lists.patronage.includes(key));
  }else{
   assert.deepEqual(lists.protection,Object.keys(R.CITY_STATE_TYPES));assert.equal(lists.scholars.length,9);
   assert.deepEqual(lists.fuel,era===4?['coal']:['coal','oil']);
  }
  assert.deepEqual(lists.arms||lists.forces,['melee','cavalry','ranged','siege','naval','recon',...(era>=5?['air']:[])]);
 }
});
check('Trade charter increases capacity and pays both ends, embargo cancels routes and returns merchants',()=>{
 const {g,p,q,home,other}=world(),cap=E.tradeCapacity(g,q);
 g.routes=[{owner:p.id,from:home.id,to:other.id,destinationOwner:q.id,trader:234,path:[home.tile,other.tile]}];
 const before=tradeLedger(g,p,home,other,g.routes[0]).yields.gold;
 const recipient=E.cityYields(g,other).gold;
 enact(g,'charter','support',q.id);
 assert.equal(E.tradeCapacity(g,q),cap+1);
 assert.equal(tradeLedger(g,p,home,other,g.routes[0]).yields.gold,before+4);
 assert(E.cityYields(g,other).gold>recipient);
 expire(g);assert.equal(E.tradeCapacity(g,q),cap);
 enact(g,'charter','oppose',q.id);assert.equal(g.routes.length,0);assert.equal(p.traderReturns[0].id,234);
});
check('Luxury law only subsidizes developed duplicates and can suspend all amenities of the target',()=>{
 const {g,p,tile}=world();
 Object.assign(tile(3,4),{owner:p.id,resource:'silk',improvement:'plantation'});
 const allocation=n=>allocateLuxuries(g.cities,{silk:n},()=>0,g).count.values().next().value;
 assert.equal(allocation(2),1);enact(g,'luxuries','support','silk');
 assert.equal(allocation(2),2);assert.equal(allocation(1),1);
 expire(g);enact(g,'luxuries','oppose','silk');assert.equal(allocation(2),0);
});
check('District law adjusts the district chain, annexes only open sites on completion, and blocks new orders while banned',()=>{
 const {g,p,home}=world();home.population=8;
 const site=()=>E.productionOptions(g,p,home,{allSites:true}).find(a=>a.item==='campus');
 assert(site());const base=E.productionRate(g,home,{item:'library'},10);
 enact(g,'patronage','oppose','campus');assert(!site());expire(g);
 enact(g,'patronage','support','campus');const plot=site();assert(plot);
 assert(Math.abs(E.productionRate(g,home,{item:'library'},10)-base*1.35)<.01);
 const before=g.map.tiles.filter(t=>t.owner===p.id).length;
 E.applyAction(g,p,{type:'produce',city:home.id,item:'campus',tile:plot.tile});
 home.production.progress=home.production.cost;E.finishTurn(g,{actions:false});
 assert(home.buildings.includes('campus'));assert(g.map.tiles.filter(t=>t.owner===p.id).length>before);
 E.restore(E.serialize(g));
});
check('Arms law changes purchase and upgrade quotes, construction costs and maintenance',()=>{
 const {g,p,home}=world(),type='warrior';
 enact(g,'arms','support','melee');
 const baseline={...g,congress:null};
 assert(R.purchaseCost(g,type,p,home)<R.purchaseCost(baseline,type,p,home));
 assert(E.unitUpgradeCost(g,'warrior','swordsman',p)<E.unitUpgradeCost(baseline,'warrior','swordsman',p));
 expire(g);enact(g,'arms','oppose','melee');
 assert.equal(E.orderCost(g,home,{item:type,cost:100}),150);
 assert(R.purchaseCost(g,type,p)>R.purchaseCost({...g,congress:null},type,p));
 assert(R.unitUpkeep('swordsman',p,g).maintenance>R.unitUpkeep('swordsman',p).maintenance);
});
check('Doctrine changes theological duels, faith pressure and peaceful expulsion without starting a war',()=>{
 const {g,p,q,home,tile}=world();p.religion='wisdom';q.religion='sea';
 const apostle=E.addUnit(g,p.id,'apostle',tile(3,4).id),mission=E.addUnit(g,q.id,'missionary',tile(4,4).id);
 const strength=()=>theologicalTarget(g,p,apostle,mission).damage;
 const base=strength();enact(g,'doctrine','support',p.religion);assert(strength()>base);expire(g);
 const spread=()=>{home.faithPressure={secular:80};spreadReligion(g,q,mission,home);return home.faithPressure[q.id];};
 const normal=spread();enact(g,'doctrine','oppose',q.religion);assert.equal(spread(),normal/2);
 const u=E.addUnit(g,p.id,'warrior',tile(4,3).id);
 assert(E.attackTargets(g,p,u).some(t=>t.targetUnit===mission.id));
 E.applyAction(g,p,{type:'attack',unit:u.id,targetUnit:mission.id});assert(!g.units.includes(mission));assert.equal(p.relations[q.id].status,'peace');
});
check('Scholar funding changes passive rates, direct awards and patronage, or preserves progress under a freeze',()=>{
 const {g,p,home}=world(4);home.buildings.push('campus','library');
 const key=H.greatPersonCandidate(g,'scientist').key;
 const rate=()=>H.greatPersonRate(g,p,'scientist'),price=()=>H.recruitmentTerms(g,p,key).gold;
 const n=rate(),gold=price();assert(n>0);
 enact(g,'scholars','support','scientist');assert.equal(rate(),n*1.5);assert(price()<gold);
 expire(g);enact(g,'scholars','oppose','scientist');assert.equal(rate(),0);
 const before=p.greatPeople.points.scientist;applyReward(g,p,{gp:{scientist:12}});assert.equal(p.greatPeople.points.scientist,before);
});
check('Borders change growth and land buying, and service treaties change combat on both sides',()=>{
 const {g,p,home}=world(4);const grow=()=>R.cityGrowth(g,home,{netFood:20,housing:10}).rate;
 const value=grow(),site=g.map.tiles.find(t=>E.canBuyTile(g,p,home,t));assert(site);
 enact(g,'borders','support',p.id);assert.equal(grow(),value*1.25);expire(g);
 enact(g,'borders','oppose',p.id);assert(!E.canBuyTile(g,p,home,site));expire(g);
 const u=E.addUnit(g,p.id,'warrior',home.tile);
 const strength=()=>E.unitStrength(g,u),base=strength();
 enact(g,'forces','support','melee');assert.equal(strength(),base+4);
 const archer=E.addUnit(g,p.id,'archer',g.map.tiles.find(t=>t.terrain===g.map.tiles[home.tile].terrain&&!g.units.some(v=>v.tile===t.id)).id);
 const unaffected=E.unitStrength(g,archer);
 R.resolution(g,'forces').target='land';
 assert.equal(strength(),base+4);assert.equal(E.unitStrength(g,archer),unaffected+4);
 expire(g);
 enact(g,'forces','oppose','melee');assert.equal(strength(),base-4);
});
check('Fossil subsidies and sanctions change actual power dispatch, not only the tooltip',()=>{
 const {g,home}=world(4);home.buildings.push('factory','lab','coalplant');
 const coal=()=>dispatchPower(g,[home],{coal:20}).usedFuel.coal;
 assert.equal(coal(),1);enact(g,'fuel','support','coal');assert.equal(coal(),1);
 home.buildings.push('broadcast','stadium');assert.equal(coal(),1);
 expire(g);assert.equal(coal(),2);enact(g,'fuel','oppose','coal');assert.equal(coal(),4);
});
check('Protected states amplify suzerain yields, freeze envoys and penalize declarations',()=>{
 const {g,p,q,home}=world(4);p.envoys=2;
 const s={id:1,tile:400,type:'science',capturedBy:null,wars:[],met:[p.id],envoys:{0:3},territory:[],name:'Test'};
 g.cityStates.states=[s];const yieldOf=()=>CS.cityStateBonuses(g,home).science;
 const base=yieldOf();enact(g,'protection','support','science');assert.equal(yieldOf(),base*1.5);expire(g);
 enact(g,'protection','oppose','science');assert.equal(CS.canSendCityEnvoy(p,s,g),false);
 assert.throws(()=>CS.applyCityStateAction(g,p,{type:'sendCityEnvoy',state:1},{event:E.event}));
 assert.equal(p.envoys,2);CS.applyCityStateAction(g,p,{type:'warCityState',state:1},{event:E.event});
 assert(p.warWeariness>=25);assert(q.relations[p.id].grievances>=40);
});
check('Nuclear policy removes half the stock once, or blocks new weapons and silos when the stock was empty',()=>{
 const {g,p,q,home}=world(8);p.nuclearStockpile=2;p.thermonuclearStockpile=1;
 enact(g,'nonproliferation','oppose',p.id);assert.equal(R.nuclearTotal(p),1);
 const saved=E.restore(E.serialize(g));turn(saved);assert.equal(R.nuclearTotal(saved.players[0]),1);
 expire(g);enact(g,'nonproliferation','oppose',q.id);assert.equal(E.productionRate(g,g.cities[1],{item:'atomicbomb'},42),0);
 expire(g);enact(g,'nonproliferation','support',q.id);assert.equal(E.orderCost(g,home,{item:'atomicbomb',cost:100}),150);
});
check('Digital law affects real cyber odds, time and defense',()=>{
 const {g,p,q,other}=world(8);other.buildings.push('datacenter','cybercommand');
 const compute=Cyber.computeOf(g,q),defense=Cyber.cyberDefense(g,q);
 enact(g,'digital','support',q.id);assert(Cyber.computeOf(g,q)>compute);assert(Cyber.cyberDefense(g,q)>=defense+6);
 assert.equal(Cyber.cyberChance(g,p,'disinformation',q),0);expire(g);
 const normal=Cyber.cyberChance(g,p,'datatheft',q);
 const before=Cyber.cyberActions(g,p).find(a=>a.op==='datatheft'&&a.player===q.id);assert(before);
 enact(g,'digital','oppose',q.id);
 assert(Cyber.cyberChance(g,p,'datatheft',q)>normal);
 const action=Cyber.cyberActions(g,p).find(a=>a.op==='datatheft'&&a.player===q.id);
 assert.equal(action.hint.periods,before.hint.periods/2);Cyber.applyCyberAction(g,p,action,E.event);
 const op=g.cyber.ops.at(-1);assert.equal(op.readyAt-op.startedAt,action.hint.periods*20);
});
check('The AI can counter a known leader but anonymous scores cannot influence its choice',()=>{
 const {g,p,q}=world(5);open(g);q.diplomaticPoints=18;p.met=[];
 const vote=()=>C.congressActions(g,p).find(a=>a.topic==='leadership');
 assert.equal(vote().target,p.id);
 p.met=[q.id];assert.equal(vote().target,q.id);assert.equal(vote().choice,'lose');
});
check('Earlier save generations retain symmetric votes, old schedules and legacy price-free string ballots',()=>{
 for(const ver of [1,2]){
  const {g}=world(2);g.congress.version=ver;const c=open(g);
  assert.deepEqual(c.agenda.map(a=>a.topic),['science','trade']);
  for(const p of g.players)c.agenda[0].ballots[p.id]='support';
  const copy=E.restore(E.serialize(g));close(copy);
  assert.equal(C.congressEffects(copy).science,.15);
 }
});
if(errors.length)process.exitCode=1;
