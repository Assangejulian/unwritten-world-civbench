// Exercise the live age deck and rules using an isolated, deterministic world.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import * as A from '../src/ages.mjs';
import * as S from '../src/strategic-stock.mjs';
import * as C from '../src/cyber.mjs';
import {field} from './imperial-fixture.mjs';
import {dedicationPainting} from '../web/ui-b/era-art.js';
import {RECURRING_DEDICATIONS as deck} from '../src/age-data.mjs';
import {tradeLedger} from '../src/trade-yields.mjs';
import {protectedTrade} from '../src/trade-security.mjs';
import {religiousRecruitmentCost,updateFollowers} from '../src/religion.mjs';
import {settleDiplomaticFavor,diplomaticFavorIncome} from '../src/congress.mjs';
import {awardDiplomaticPoints} from '../src/victory-rules.mjs';
import {greatPersonRate} from '../src/heritage.mjs';
import {fieldActions,propose} from '../src/warfare.mjs';
import {climateCityEmissions} from '../src/climate.mjs';
import {spyCapacity} from '../src/espionage.mjs';

const base=E.serialize(field().g);
function world(){
 const g=E.restore(base),[p,q]=g.players,[c,o]=g.cities;
 return {g,p,q,c,o,t:g.map.tiles[c.tile]};
}
function offer(g,p,tier,era){
 const options=R.dedicationOptions(tier,era),count=tier==='heroic'?3:1;
 Object.assign(p.age,{tier,bonuses:[],objectiveProgress:{points:0,seen:[]},score:0,pending:{tier,era,options,count,index:g.ages.index,deadline:g.turn+3}});
 p.ageEffects=A.computeEffects(tier,[]);
 return options;
}
function pick(g,p,...items){
 const cards=items.map(k=>deck[k]);
 offer(g,p,items.length===3?'heroic':cards[0].tier,Math.max(...cards.map(b=>b.eraMin)));
 E.applyAction(g,p,{type:'ageBonus',items});
}
const cases=[];
function check(label,fn){
 try{fn();console.log('PASS',label);}catch(err){console.error('FAIL',label,err);cases.push(label);}
}
function district(g,c,tile,item){
 c.districts.push({item,tile});c.buildings.push(item);
 Object.assign(g.map.tiles[tile],{owner:c.owner,territoryCity:c.id,district:{city:c.id,item,kind:'district'}});
}
check('All 36 hands, 40 rules, 26 distinct portraits, locked eras, automatic choices, round trips',()=>{
 const arts=new Set(),all=new Set(),names=new Set();
 const {g,p}=world();
 for(let e=0;e<=8;e++)for(const tier of ['normal','golden','heroic','dark']){
   const hand=offer(g,p,tier,e),seen=new Set();
   assert.equal(hand.length,4);
   const ai=A.autoPick(p,tier,p.age.pending.count,g);
   assert.equal(new Set(ai).size,p.age.pending.count);
   for(const [slot,key] of hand.entries()){
     all.add(key);
     const b=deck[key],portrait=dedicationPainting(b,e);
     names.add(b.name);
     assert.equal(b.slot,slot);
     assert(e>=b.eraMin&&e<=b.eraMax);
     assert.equal(portrait,'paintings/'+b.theme+'.webp');
     assert.equal(readFileSync(new URL('../web/assets/ui/eras/'+portrait,import.meta.url)).toString('ascii',8,12),'WEBP');
     if(tier!=='dark')assert.equal(deck['g4_'+b.theme].name,deck['n4_'+b.theme].name);
     else assert.equal(b.description.split('。').filter(Boolean).length,2);
     seen.add(portrait);arts.add(portrait);
   }
   assert.equal(seen.size,4);
   const copy=E.restore(E.serialize(g)),owner=copy.players[p.id];
   assert.deepEqual(owner.age.pending.options,hand);
   E.applyAction(copy,owner,{type:'ageBonus',items:ai});
   const saved=E.serialize(copy),again=E.restore(saved);
   assert.deepEqual(again.players[p.id].ageEffects,owner.ageEffects);
   assert.deepEqual(again.players[p.id].boosts,owner.boosts);
   assert.equal(again.units.length,copy.units.length);
 }
 assert.deepEqual([all.size,names.size,arts.size],[40,26,26]);
 for(const gen of [2,3]){
   offer(g,p,'normal',1);
   p.age.pending.options=R.dedicationOptions('normal',1,gen);
   const old=E.restore(E.serialize(g));
   assert.deepEqual(old.players[0].age.pending.options,p.age.pending.options);
   p.age.pending.options[0]='n4_ink';
   assert.throws(()=>E.restore(E.serialize(g)),/pending era pool/);
 }
});
check('Normal goals use distinct events, paying 40 gold once at six and stopping at ten',()=>{
 const {g,p}=world();pick(g,p,'n4_astrolabe');const before=p.gold;
 for(const k of Object.keys(R.TECHS).slice(0,22)){E.boost(g,p,k);E.boost(g,p,k);}
 assert.equal(p.age.score,10);assert.equal(p.gold,before+40);
 const saved=E.restore(E.serialize(g));
 assert.equal(saved.players[0].gold,p.gold);
 assert.equal(saved.players[0].age.objectiveProgress.points,10);
 for(const [key,b] of Object.entries(deck))if(b.tier==='normal'){
   pick(g,p,key);
   const event=Object.keys(b.objective.events)[0];
   for(let i=0;i<12;i++)A.ageRecord(g,p,[event],'repeat');
   assert.equal(p.age.score,b.objective.events[event],key);
 }
});
check('Heroic expansion uses faith, deploys an extra-charge builder, grows a distant settlement and protects trade',()=>{
 const {g,p,c,t}=world();c.population=5;
 const cap=E.tradeCapacity(g,p);
 const gold=E.cityPurchases(g,p,c).find(r=>r.item==='builder').cost;
 pick(g,p,'g4_monument','g4_waters','g4_coinage');
 assert.equal(E.tradeCapacity(g,p),cap+1);
 assert(protectedTrade(g,{owner:p.id,from:c.id}));
 const rows=E.cityPurchases(g,p,c);
 const recruits=E.legalActions(g,p).filter(a=>a.city===c.id&&a.type==='recruitFaith');
 assert.equal(rows.find(r=>r.item==='builder'&&r.currency==='gold').cost,Math.ceil(gold*.75));
 for(const item of ['settler','trader','builder']){
   const f=rows.find(r=>r.currency==='faith'&&r.item===item);
   assert(f?.available,item);
   const quote=recruits.find(a=>a.item===item);
   assert.equal(quote?.hint.dedication,'g4_monument');
   assert.equal(quote.hint.faithCost,f.cost);
   const faith=p.faith;E.applyAction(g,p,f.action);assert.equal(p.faith,faith-f.cost);
 }
 const u=g.units.find(u=>u.type==='builder');assert.equal(u.charges,4);assert.equal(E.movementAllowance(g,u),3);
 const settler=g.units.find(u=>u.type==='settler');settler.tile=t.id+12;
 assert.equal(E.foundCity(g,p,settler).population,4);
 const galley=E.addUnit(g,p.id,'galley',t.id+5);
 const fast=E.movementAllowance(g,galley);pick(g,p,'g4_monument');
 assert.equal(fast,E.movementAllowance(g,galley)+2);
});
check('Gate halts current production, buying, queueing and founding, then expires',()=>{
 const {g,p,c,t}=world();c.population=5;
 E.applyAction(g,p,{type:'produce',item:'settler',city:c.id});
 const settler=E.addUnit(g,p.id,'settler',t.id+7);
 pick(g,p,'d4_gate');
 assert.equal(E.productionRate(g,c),0);
 for(const type of ['purchase','produce','recruitFaith'])assert.throws(()=>E.applyAction(g,p,{type,item:'settler',city:c.id}));
 assert.throws(()=>E.foundCity(g,p,settler));
 const y=tradeLedger(g,p,c,{...c,id:-2},{},{commercialOnly:true}).yields;
 assert.equal(y.food,5);assert.equal(y.production,4);
 assert.equal(A.ageUnitBonus(g,E.addUnit(g,p.id,'warrior',c.tile),true),3);
 g.turn=g.ages.startTurn+g.ages.length;A.ageTurn(g);
 assert(E.canSettle(g,p,g.map.tiles[settler.tile]));assert(E.productionRate(g,c)>0);
});
check('Commercial adjacency, district culture and one-off boost credit',()=>{
 const {g,p,c,t}=world();const a=g.map.tiles[t.id+1];a.river=true;
 district(g,c,a.id,'commercial');
 const y=E.cityYields(g,c);assert(E.adjacency(g,p,a,'commercial')>0);
 pick(g,p,'g4_astrolabe','g4_monument','g4_ink');
 const z=E.cityYields(g,c);assert(z.science>y.science&&z.culture>y.culture);
 E.boost(g,p,'writing');const n=p.researchProgress.writing;
 assert(n>0);E.boost(g,p,'writing');assert.equal(p.researchProgress.writing,n);
 A.ageBoost(g,p,'code',true);assert(p.civicProgress.code>0);
 a.pillaged=true;assert(E.cityYields(g,c).science<z.science);
});
check('Faith, conversion objectives, monastic learning and inquisition',()=>{
 const {g,p,c,o}=world();const n=greatPersonRate(g,p,'prophet');
 const price=religiousRecruitmentCost(g,p,'apostle',c);
 pick(g,p,'g4_lantern');assert.equal(greatPersonRate(g,p,'prophet'),n+4);
 const u=E.addUnit(g,p.id,'apostle',c.tile);
 assert.equal(u.charges,R.UNITS.apostle.charges+2);assert.equal(E.movementAllowance(g,u),R.UNITS.apostle.moves+2);
 pick(g,p,'n4_lantern');p.religion='sky';o.faithPressure={secular:0,0:300};updateFollowers(g,o);updateFollowers(g,o);
 assert.equal(p.age.score,2);
 pick(g,p,'d4_abbey');district(g,c,c.tile+1,'holy');
 assert.equal(A.ageCityBonuses(g,p,c).multipliers.science,.5);assert.equal(p.ageEffects.culture,R.AGE_TIERS.dark.effects.culture-.4);
 pick(g,p,'d4_inquisition');assert(religiousRecruitmentCost(g,p,'apostle',c)<price);
 assert.equal(tradeLedger(g,p,c,o,{},{commercialOnly:false}).yields.science,0);
});
check('Dusk blocks foreign rest, not home rest, and applies only on attack',()=>{
 const {g,p,c,t}=world();pick(g,p,'d4_dusk');
 const u=E.addUnit(g,p.id,'warrior',t.id+6);u.hp=42;
 assert.equal(A.ageUnitBonus(g,u,false),5);assert.equal(A.ageUnitBonus(g,u,true),0);
 E.applyAction(g,p,{type:'fortify',unit:u.id});assert.equal(u.hp,42);
 u.tile=c.tile;u.acted=false;u.moves=2;E.applyAction(g,p,{type:'fortify',unit:u.id});assert(u.hp>42);
});
check('Steam rail, industry, arms stock commitments and upgrades',()=>{
 const {g,p,c,t}=world();p.techs.push('steam');p.strategicStock={coal:0,oil:50};
 const baseline=E.productionRate(g,c,{item:'pyramids'},100);
 pick(g,p,'g4_steam');
 const eng=E.addUnit(g,0,'militaryengineer',t.id+2);assert.equal(eng.charges,4);
 const rail=fieldActions(g,p,eng).find(a=>a.type==='buildRailroad');assert(rail);
 E.applyAction(g,p,rail);assert(g.map.tiles[eng.tile].railroad);assert.equal(p.strategicStock.coal,0);
 assert.equal(Math.round(E.productionRate(g,c,{item:'pyramids'},100)/baseline*100),115);
 pick(g,p,'g4_arms');
 const cost=Math.ceil(S.stockCost('tank')*.7);
 assert(cost>0);c.production={item:'tank'};
 assert.equal(S.committedStock(g,p,'oil'),cost);
 assert.equal(S.spendStock(g,p,'tank'),cost);
 assert.equal(p.strategicStock.oil,50-cost);
 assert.equal(p.ageEffects.xpMultiplier,.5);
});
check('League has simultaneous, non-recursive exchange, privateering severs both directions',()=>{
 const {g,p,q,c,o}=world();for(const [a,b] of [[p,q],[q,p]])Object.assign(a.relations[b.id],{status:'alliance',allianceUntil:9000,allianceType:'research'});
 const science=E.empireYields(g,p).science,other=E.empireYields(g,q).science;
 pick(g,p,'g4_league');
 assert(Math.abs(E.empireYields(g,p).science-science-.15*other)<.11);
 assert(Math.abs(E.empireYields(g,q).science-other-.15*science)<.11);
 assert.equal(p.ageEffects.congressVotes,1);
 const income=diplomaticFavorIncome(g,p,()=>0).total;
 g.cityStates.states=[{capturedBy:null,envoys:{0:4},wars:[]}];
 assert.equal(diplomaticFavorIncome(g,p,()=>0).total,income+2);
 const y=()=>tradeLedger(g,p,c,o,{},{commercialOnly:true}).yields;
 const league=y().gold;
 pick(g,p,'d4_corsair');
 assert.equal(p.relations[1].status,'peace');assert.equal(q.relations[0].status,'peace');
 assert.throws(()=>propose(g,q,0,'alliance',E.event));
 assert.equal(y().gold,(league-2)/2);
});
check('Factories, banks, industrial emissions, small city loyalty, GP and maintenance',()=>{
 const {g,p,c,t}=world();c.buildings.push('factory','bank');
 g.climate={enabled:true,disasters:[]};
 const before=climateCityEmissions(g,c).sources.industry;assert(before>0);
 pick(g,p,'d4_baron');assert.equal(climateCityEmissions(g,c).sources.industry,before*2);
 assert.deepEqual(A.ageCityBonuses(g,p,c).multipliers,{gold:.4,production:.3});
 delete g.climate;
 const maintenance=R.unitUpkeep('tank',p).maintenance,rate=greatPersonRate(g,p,'scientist');
 pick(g,p,'d4_elite');
 assert.equal(A.ageCityBonuses(g,p,c).multipliers.gold,.2);assert(R.unitUpkeep('tank',p).maintenance>maintenance);
 assert.equal(E.cityYields(g,c).ageLoyalty,-3);
 pick(g,p,'d4_iron');assert.equal(E.cityYields(g,c).ageLoyalty,3);
 assert.equal(greatPersonRate(g,p,'scientist'),rate/2);
 assert.equal(tradeLedger(g,p,c,c,{},{commercialOnly:true}).yields.production,4);
});
check('Space, tourism, espionage, automation grants, algorithmic growth and compute',()=>{
 const {g,p,c}=world();
 c.buildings.push('datacenter','nationalpark');
 const tourism=E.cityYields(g,c).tourism,compute=C.computeOf(g,p);
 const science=E.productionRate(g,c,{item:'satellite'},100);
 const cost=religiousRecruitmentCost(g,p,'naturalist',c),spies=spyCapacity(p,g),power=C.cyberPower(g,p);
 pick(g,p,'g4_earthrise','g4_postcard','g4_cipher');
 assert(p.boosts.includes('satellites'));assert.equal(E.cityYields(g,c).tourism,tourism*2);
 assert.equal(spyCapacity(p,g),spies+1);assert.equal(C.cyberPower(g,p),power+5);
 assert(religiousRecruitmentCost(g,p,'naturalist',c)<cost);
 assert(E.productionRate(g,c,{item:'satellite'},100)>=science*1.2);
 p.techs.push('fusion');pick(g,p,'g4_automata');
 assert.equal(g.units.filter(u=>u.type==='giantdeathrobot').length,1);
 assert.equal(R.unitUpkeep('giantdeathrobot',p).total,0);
 S.settleStock(g,p,{});assert.equal(p.strategicStock.uranium,2);S.settleUnitMaintenance(g,p,E.event);assert.equal(p.strategicStock.uranium,2);
 pick(g,p,'d4_eye');assert.equal(C.computeOf(g,p),Math.round(compute*1.5));
 assert.equal(R.cityGrowth(g,c,{netFood:8,housing:8}).rate,0);
 assert.equal(Math.round(E.productionRate(g,c,{item:'satellite'},100)/science*100),135);
});
check('Fallout suppresses favor and new points, pulse compares tech and flower boosts tourism',()=>{
 const {g,p,q,c,o}=world();p.diplomaticFavor=100;p.diplomaticPoints=3;
 pick(g,p,'d4_fallout');assert.equal(p.diplomaticFavor,0);settleDiplomaticFavor(g);assert.equal(p.diplomaticFavor,0);
 awardDiplomaticPoints(g,p,1,'test','test');assert.equal(p.diplomaticPoints,3);
 S.settleStock(g,p,{uranium:2});assert.equal(p.strategicStock.uranium,8);
 const power=C.cyberPower(g,p),cap=E.tradeCapacity(g,p);
 pick(g,p,'d4_pulse');assert.equal(C.cyberPower(g,p),power+8);assert.equal(E.tradeCapacity(g,p),Math.max(0,cap-2));
 const u=E.addUnit(g,0,'warrior',c.tile),v=E.addUnit(g,1,'warrior',o.tile);
 q.techs.push('writing');assert.equal(A.ageUnitBonus(g,u,true,v),5);
 c.buildings.push('nationalpark');const tourism=E.cityYields(g,c).tourism;
 pick(g,p,'d4_flower');assert.equal(E.cityYields(g,c).tourism,tourism*1.5);
});
check('Ark pays for worked improvements with clean power only',()=>{
 const {g,p,c}=world();const v=g.map.tiles[c.tile+1];v.improvement='farm';c.worked=[v.id];c.lockedTiles=[v.id];
 const power={needed:3,supplied:3,powered:true,source:'windplant'};
 pick(g,p,'g4_ark');
 const green=E.cityYields(g,c,power),dirty=E.cityYields(g,c,{...power,source:'oilplant'});
 assert(c.worked.includes(v.id));for(const k of ['food','production','science'])assert(green[k]>dirty[k],k);
});
check('Research progress and a paid milestone stay stable when a hand recurs or an old save is reopened',()=>{
 const {g,p,c}=world();p.civics=['code'];p.techs=['writing'];pick(g,p,'n4_monument');
 const before=p.gold;
 for(let i=0;i<6;i++)A.ageBuild(g,p,c,'campus','district:'+i);
 assert.equal(p.gold,before+40);
 const r=E.restore(E.serialize(g)),owner=r.players[0];
 A.ageBuild(r,owner,r.cities[0],'campus','district:6');assert.equal(owner.gold,before+40);
 p.age.score=80;
 g.turn=g.ages.startTurn+g.ages.length;A.ageTurn(g);
 const second=p.age.pending;assert(second.options.includes('g4_monument'));
 E.applyAction(g,p,{type:'ageBonus',items:['g4_monument']});
 p.techs.push('education');p.age.score=80;g.turn+=g.ages.length;A.ageTurn(g);
 assert(p.age.pending.options.includes('g4_monument'));assert(!p.ageEffects.monument);
 E.applyAction(g,p,{type:'ageBonus',items:['g4_monument']});assert.equal(p.ageEffects.builderCharges,1);
});
check('Normal art and intelligence objectives are fed by successful gameplay actions',()=>{
 const {g,p,c}=world();pick(g,p,'n4_ink');p.techs=Object.keys(R.TECHS);
 district(g,c,c.tile+1,'holy');c.buildings.push('shrine');
 E.applyAction(g,p,{type:'purchase',city:c.id,item:'temple'});
 assert.equal(p.age.objectiveProgress.points,1);
 pick(g,p,'n4_cipher');
 const action=C.cyberActions(g,p).find(a=>a.op==='firewall');
 C.applyCyberAction(g,p,action,E.event);g.turn++;C.cyberTurn(g);
 assert.equal(p.age.objectiveProgress.points,2);
 const next=world();next.p.techs=['computers'];pick(next.g,next.p,'g4_cipher');
 const fast=C.cyberActions(next.g,next.p).find(a=>a.op==='firewall');C.applyCyberAction(next.g,next.p,fast,E.event);
 const op=next.g.cyber.ops[0];assert.equal(op.readyAt-op.startedAt,14);
});
check('A full hangar defers two drones, fusion grants one mech and neither duplicates after a save',()=>{
 for(const fusion of [true,false]){
  const {g,p}=world();if(fusion)p.techs.push('fusion');pick(g,p,'g4_automata');
  for(const snapshot of [g,E.restore(E.serialize(g))]){
    assert.equal(snapshot.units.filter(u=>u.type==='giantdeathrobot').length,fusion?1:0);
    assert.equal((snapshot.heritage.pendingGrants||[]).filter(r=>r.type==='drone').length,fusion?0:2);
  }
 }
});

assert.deepEqual(cases,[]);
