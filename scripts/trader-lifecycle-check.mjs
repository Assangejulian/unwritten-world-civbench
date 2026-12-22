import assert from 'node:assert/strict';
import {addUnit,applyAction,createGame,event,finishTurn,foundCity,legalActions,productionOptions,restore,serialize,snapshot} from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {beginWar,envoyArrival} from '../src/warfare.mjs';
import {plunderOptions} from '../src/trade-security.mjs';
import {traderSlotsUsed,tradeTraderTile} from '../src/traders.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';

function fixture(multi=false){
 const g=createGame({seed:'REAL-MERCHANT',players:multi?2:1,size:'small',playMode:'turns',barbarians:false,naturalWondersEnabled:false,climateEnabled:false,gameSpeed:'blitz',victories:['science']});
 const p=g.players[0];p.manual=true;p.civics=['code','trade'];p.gold=1e4;
 const q=g.players[1];if(q)q.manual=true;
 g.units=[];g.cityStates.states=[];
 const tile=(x,y)=>g.map.tiles[y*g.map.width+x];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,owner:null,cityId:null,territoryCity:null,resource:null,road:false,ruin:false,village:false});
 const cities=[6,16,26].map(x=>foundCity(g,p,addUnit(g,0,'settler',tile(x,10).id)));
 if(q)foundCity(g,q,addUnit(g,1,'settler',tile(12,16).id));
 const sim=new GameSimulation(g,{execute:async()=>({orders:[],memory:null,ms:0,stderr:''}),prepareObservation:async()=>({player:{}}),onChange:()=>{}});
 const reveal=()=>{p.explored=g.map.tiles.map(t=>t.id);p.visible=[...p.explored];p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,{...t}]));};
 reveal();return {g,p,q,a:cities[0],b:cities[1],c:cities[2],sim,reveal};
}
const train=(g,p,c,sim)=>{
 sim.command(p,{type:'produce',city:c.id,item:'trader'});
 c.production.progress=c.production.cost;
 finishTurn(g);
 return g.units.find(u=>u.owner===p.id&&u.type==='trader');
};
{
 const {g,p,a,b,c,sim,reveal}=fixture();
 const cmd=(a)=>sim.command(p,a),choices=(city)=>legalActions(g,p).filter(a=>a.type==='trade'&&a.city===city.id);
 assert.equal(choices(a).length,0);assert.throws(()=>cmd({type:'trade',city:a.id,targetCity:b.id}),/空闲商人/);
 assert(productionOptions(g,p,a).some(o=>o.item==='trader'));
 cmd({type:'produce',city:a.id,item:'trader'});
 assert.equal(traderSlotsUsed(g,p),1);
 assert.throws(()=>cmd({type:'produce',city:b.id,item:'trader'}));
 assert.equal(productionOptions(g,p,b).some(o=>o.item==='trader'),false);
 a.production.progress=a.production.cost;finishTurn(g);reveal();
 const unit=g.units.find(u=>u.type==='trader');
 assert.equal(unit.tradeHome,a.id);
 assert.equal(traderSlotsUsed(g,p),1);
 assert(!legalActions(g,p).some(a=>a.type==='move'&&a.unit===unit.id));
 assert(choices(a).some(a=>a.unit===unit.id&&a.targetCity===b.id));
 assert(!choices(a).some(a=>a.targetCity===c.id));
 cmd({type:'relocateTrader',city:b.id,unit:unit.id});
 assert.equal(unit.tradeHome,b.id);
 assert.throws(()=>cmd({type:'trade',city:b.id,targetCity:a.id,unit:unit.id}),/空闲商人/);
 finishTurn(g);reveal();
 cmd({type:'relocateTrader',city:a.id,unit:unit.id});
 finishTurn(g);reveal();
 const offer=choices(a).find(a=>a.targetCity===b.id);
 assert(offer);
 cmd({type:'trade',city:a.id,targetCity:b.id,unit:unit.id});
 assert(!g.units.includes(unit));
 assert.deepEqual(p.tradingPosts,undefined);
 assert(!productionOptions(g,p,c).some(o=>o.item==='trader'));
 let route=g.routes[0];
 assert.equal(route.trader,unit.id);assert.equal(tradeTraderTile(route),a.tile);
 const reloaded=restore(serialize(g));assert.equal(reloaded.routes[0].trader,unit.id);
 assert(!reloaded.units.some(u=>u.id===unit.id));
 const n=route.remaining;for(let i=0;i<n;i++)finishTurn(g);
 reveal();
 assert(!g.routes.length);assert.deepEqual(p.tradingPosts,[b.id]);
 assert.equal(g.units.find(u=>u.id===unit.id).tradeHome,a.id);
 const onward=choices(a).find(a=>a.targetCity===c.id);
 assert(onward,'completed B post extends a 20-cell trip that was initially unavailable');
 cmd({type:'trade',city:a.id,targetCity:c.id,unit:unit.id});
 route=g.routes[0];
 assert(route.path.includes(b.tile));assert(route.path.length>16);
 assert.equal(snapshot(g,p.id).players[0].tradingPosts[0],b.id);sim.dispose();
}
{
 const {g,p,q,a,b,sim,reveal}=fixture(true);
 const unit=train(g,p,a,sim);reveal();
 applyAction(g,p,{type:'trade',city:a.id,targetCity:b.id,unit:unit.id});
 q.met=[p.id];p.met=[q.id];beginWar(g,q,p,()=>{});finishTurn(g);
 const route=g.routes[0],enemy=addUnit(g,q.id,'warrior',route.path[4]);
 assert.equal(plunderOptions(g,q,enemy).length,0);
 enemy.tile=tradeTraderTile(route);
 const hit=plunderOptions(g,q,enemy).find(t=>t.route===route.id);
 assert(hit);applyAction(g,q,hit);
 assert(!g.routes.length);assert(!g.units.some(u=>u.id===unit.id));
 assert(!p.tradingPosts?.includes(b.id));assert(!p.traderReturns?.length);
 assert.equal(traderSlotsUsed(g,p),0);
 assert.equal(snapshot(g,q.id).players[0].tradingPosts,undefined);sim.dispose();
}
{
 const {g,p,q,a,sim,reveal}=fixture(true),foreign=g.cities.find(c=>c.owner===q.id),unit=train(g,p,a,sim);
 reveal();p.met=[q.id];q.met=[p.id];p.knownCities[foreign.id]={...foreign};
 applyAction(g,p,{type:'trade',city:a.id,targetCity:foreign.id,unit:unit.id});
 assert(g.routes.some(r=>r.trader===unit.id));beginWar(g,q,p,()=>{});
 assert.equal(g.routes.length,0);assert.equal(p.traderReturns[0].id,unit.id);
 finishTurn(g);assert(g.units.some(u=>u.id===unit.id&&u.tradeHome===a.id));
 assert(!p.tradingPosts?.length,'interruption does not complete a trade post');sim.dispose();
}
{
 const {g,p,a,b,sim}=fixture();
 sim.command(p,{type:'produce',city:a.id,item:'trader'});a.production.progress=3;
 assert.equal(traderSlotsUsed(g,p),1);
 sim.command(p,{type:'purchase',city:a.id,item:'trader'});
 assert.equal(traderSlotsUsed(g,p),1);assert.equal(a.production,null);
 assert.equal(a.storedProduction,3);assert(!productionOptions(g,p,b).some(o=>o.item==='trader'));
 sim.dispose();
}
// Neither half of a peaceful transfer is a plunder. A live or idle trader
// remains reserved once, including if the match is saved before its return.
for(const [method,mode] of [
 ['court','origin'],['court','destination'],['court','idle'],['peace','origin'],
 ['autoPeace','idle'],['autoPeace','destination'],['autoPeace','origin'],['autoCourt','idle']
]){
 const {g,p,q,b,c,sim,reveal}=fixture(true);
 p.met=[q.id];q.met=[p.id];
 if(method==='peace'||method==='autoPeace'){
   beginWar(g,p,q,event);
   for(let i=0;i<8;i++){await sim.endTurn(p.id);await sim.endTurn(q.id);}
 }
 const unit=train(g,p,b,sim);reveal();
 if(mode!=='idle')applyAction(g,p,{type:'trade',city:b.id,targetCity:c.id,unit:unit.id});
 const ceded=mode==='destination'?c:b;
 if(method==='peace'||method==='autoPeace'){
   const capital=g.cities.find(city=>city.id===q.capital);
   p.knownCities[capital.id]={id:capital.id,owner:q.id,tile:capital.tile,name:capital.name,isCapital:true};
   applyAction(g,p,{type:'sendEnvoy',player:q.id,terms:{mode:'concession',cities:[ceded.id]}});
   const envoy=g.units.find(u=>u.type==='envoy'&&u.owner===p.id);
   envoy.tile=capital.tile;envoyArrival(g,envoy,event);
   if(method==='autoPeace'){q.manual=false;finishTurn(g);}
   else applyAction(g,q,{type:'acceptDiplomacy',proposal:envoy.envoy.proposal});
   assert.equal(p.relations[q.id].status,'peace');
 }else{
   applyAction(g,p,{type:'tradeDeal',player:q.id,deal:{give:{cities:[ceded.id]}}});
   if(method==='autoCourt'){q.manual=false;finishTurn(g);}
   else applyAction(g,q,{type:'acceptCourt',offer:g.court.offers.at(-1).id});
 }
 assert.equal(ceded.owner,q.id,method);
 assert.equal(g.units.some(u=>u.id===unit.id),false,method);
 if(mode==='idle'&&method.startsWith('auto')){
   // A pre-fix autosave after automatic acceptance retained the idle unit
   // with its previous home, before the next command could reconcile it.
   const old=JSON.parse(serialize(g));
   old.units.push({...unit});delete old.players[p.id].traderReturns;
   const loaded=restore(JSON.stringify(old));
   assert.deepEqual(loaded.players[p.id].traderReturns,[{id:unit.id,home:b.id}]);
   assert.equal(loaded.units.some(u=>u.id===unit.id),false);
   assert.equal(serialize(restore(serialize(loaded))),serialize(loaded));
   const proposal=method==='autoPeace'?old.diplomacy.proposals.at(-1):old.court.offers.find(o=>o.deal?.give?.cities?.includes(b.id));
   proposal.status='rejected';
   assert.throws(()=>restore(JSON.stringify(old)),/Invalid trader home city/);
 }
 assert.equal(g.routes.length,0);
 assert.deepEqual(p.traderReturns,[{id:unit.id,home:b.id}],mode);
 assert.equal(traderSlotsUsed(g,p),1);
 const loaded=restore(serialize(g));finishTurn(loaded);
 const returned=loaded.units.filter(u=>u.id===unit.id),owner=loaded.players[p.id];
 assert.equal(returned.length,1);assert.equal(returned[0].owner,p.id);
 assert(loaded.cities.some(city=>city.id===returned[0].tradeHome&&city.owner===p.id));
 assert.equal(traderSlotsUsed(loaded,owner),1);
 assert(!owner.tradingPosts?.includes(c.id));sim.dispose();
}
{
 const {g,p,a,b,c,sim}=fixture();
 const first=addUnit(g,p.id,'trader',a.tile),second=addUnit(g,p.id,'trader',c.tile);
 first.tradeHome=a.id;second.tradeHome=c.id;
 for(const t of g.map.tiles)if(t.territoryCity===b.id&&t.id!==b.tile)t.owner=null;
 const orders=[first,second].map(u=>({type:'relocateTrader',unit:u.id,city:b.id}));
 const retry=new Set();
 sim.applyNativeBatch(p,orders,retry);
 assert.equal(first.tradeHome,b.id);
 assert.equal(second.tradeHome,c.id);
 assert.equal(second.acted,false);
 assert(retry.has('u'+second.id));
 assert.equal(sim.stats.stale,1);
 assert.equal(sim.stats.rejected,0);
 // A fresh, already blocked command is still invalid.
 sim.applyNativeBatch(p,[orders[1]],retry);
 assert.equal(sim.stats.rejected,1);
 sim.dispose();
 console.log('PASS overlapping relocation orders replan only the displaced trader');
}
assert(actionSpec('trade').fields.includes('unit'));assert(actionSpec('relocateTrader').fields.includes('city'));
console.log('PASS simulation command, reservation, relocation, full roundtrip, post range, readback, fog, cessions, and physical plunder');
