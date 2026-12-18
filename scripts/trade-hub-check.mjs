import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import * as E from '../src/engine.mjs';
import {GameSimulation,staleOrder} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {traderSlotsUsed,tradeTraderTile} from '../src/traders.mjs';
import {plunderOptions} from '../src/trade-security.mjs';
import {beginWar} from '../src/warfare.mjs';
import {compiler,ROOT,runProcess} from '../src/drivers.mjs';

function fixture({foreign=false,realtime=false,native=false}={}){
 const g=E.createGame({seed:'R53-TRADE-HUB',players:foreign?2:1,size:'small',playMode:realtime?'realtime':'turns',nativeTurns:native,autosaveEnabled:false,barbarians:false,naturalWondersEnabled:false,climateEnabled:false,gameSpeed:'blitz',victories:['science']});
 const [p,q]=g.players;p.manual=!native;p.civics=['code','trade'];p.gold=1e4;
 g.units=[];g.cityStates.states=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,owner:null,cityId:null,cityState:null,cityStateTerritory:null,territoryCity:null,resource:null,road:false,ruin:false,village:false});
 const tile=(x,y=10)=>g.map.tiles[y*g.map.width+x].id;
 const found=(owner,x,y)=>E.foundCity(g,owner,E.addUnit(g,owner.id,'settler',tile(x,y)));
 const [a,b,c]=[7,12,17].map(x=>found(p,x));
 const d=q&&found(q,7,16);
 if(q){p.met=[q.id];q.met=[p.id];q.manual=true;}
 const reveal=()=>{
   p.explored=g.map.tiles.map(t=>t.id);p.visible=[...p.explored];
   p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,{...t}]));
   if(q)p.knownCities[d.id]={...d};
 };
 reveal();
 const merchant=(home=a)=>{const t=g.map.tiles.find(v=>v.territoryCity===home.id&&!g.units.some(u=>u.tile===v.id));return Object.assign(E.addUnit(g,p.id,'trader',t.id),{tradeHome:home.id});};
 const offers=()=>E.legalActions(g,p).filter(a=>a.type==='trade');
 const order=(unit,target,origin=a)=>({type:'trade',unit:unit.id,city:origin.id,targetCity:target.id});
 return {g,p,q,a,b,c,d,reveal,merchant,offers,order};
}
const readback=g=>E.restore(E.serialize(g));
{
 const {g,p,a,b,c,merchant,offers,order}=fixture();
 assert.equal(E.tradeCapacity(g,p),1);
 a.buildings.push('market','lighthouse');assert.equal(E.tradeCapacity(g,p),2);
 b.buildings.push('lighthouse');assert.equal(E.tradeCapacity(g,p),3);
 const [one,two,three]=[merchant(),merchant(),merchant(b)];
 assert.equal(traderSlotsUsed(g,p),3);
 assert(!E.productionOptions(g,p,c).some(v=>v.item==='trader'));
 assert.equal(offers().length,6);
 assert.equal(offers()[0].hint.yields.food,3);
 const sim=new GameSimulation(g,{});
 assert.throws(()=>sim.command(p,{type:'route',unit:one.id,tile:b.tile}),/商人/);
 assert.throws(()=>sim.command(p,{type:'explore',unit:one.id}),/商人/);
 assert(!one.moveOrder&&!one.stance);sim.dispose();
 const base=E.cityYields(g,a);
 E.applyAction(g,p,order(one,b));
 assert.equal(offers().filter(o=>o.city===a.id).length,1);
 assert.throws(()=>E.applyAction(g,p,order(two,b)),/同向/);
 assert.throws(()=>E.applyAction(g,p,order(two,a,b)),/空闲商人/);
 assert.throws(()=>E.applyAction(g,p,order(two,a)),/商路/);
 assert(staleOrder(g,p,order(two,b)));assert.equal(staleOrder(g,p,order(two,c)),'');
 assert(offers().some(o=>o.city===b.id&&o.targetCity===a.id));
 E.applyAction(g,p,order(two,c));
 const income=E.cityYields(g,a);
 assert(income.food-base.food>5&&income.production-base.production>3);
 E.applyAction(g,p,order(three,c,b));
 assert.equal(g.routes.length,3);assert.equal(offers().length,0);
 const reloaded=readback(g);assert.deepEqual(reloaded.routes,g.routes);
 const bad=readback(g);Object.assign(bad.routes[1],{to:b.id,path:bad.routes[0].path});
 assert.throws(()=>readback(bad),/Duplicate/);
 const badOwner=readback(g);badOwner.routes[0].destinationOwner=1;assert.throws(()=>readback(badOwner),/Invalid assigned trader/);
 const short=g.routes.find(r=>r.trader===one.id);
 for(let n=short.remaining;n>0;n--)E.finishTurn(g);
 assert(!g.routes.some(r=>r.trader===one.id));assert(g.units.some(u=>u.id===one.id&&u.tradeHome===a.id));
 assert(p.tradingPosts.includes(b.id));assert.equal(traderSlotsUsed(g,p),3);
 assert(offers().some(o=>o.unit===one.id&&o.targetCity===b.id));
 console.log('PASS hub, unique directed pairs, shared destination, reverse offer, per-route yields, capacity, return, save checks');
}
{
 const {g,p,a,b,c,merchant,order,offers}=fixture();
 a.buildings.push('market');
 const first=merchant(),spare=merchant();
 E.applyAction(g,p,order(first,b));
 a.buildings.pop();assert.equal(E.tradeCapacity(g,p),1);assert.equal(offers().length,0);
 assert.throws(()=>E.applyAction(g,p,order(spare,c)),/容量/);
 assert.equal(readback(g).routes.length,1);
 const other=fixture();delete other.g.settings.traderRules;other.a.buildings.push('market');
 E.applyAction(other.g,other.p,{type:'trade',city:other.a.id,targetCity:other.b.id});
 assert(!other.offers().some(o=>o.city===other.a.id));
 console.log('PASS reduced capacity blocks new lines without erasing active traders, legacy city limit');
}
{
 const {g,p,q,a,b,c,d,merchant,order}=fixture({foreign:true});
 a.buildings.push('market');b.buildings.push('market');
 const [one,two,three]=[merchant(),merchant(),merchant()];
 E.applyAction(g,p,order(one,b));E.applyAction(g,p,order(two,c));E.applyAction(g,p,order(three,d));
 beginWar(g,q,p,()=>{});assert.equal(g.routes.length,2);
 assert.deepEqual(readback(g).players[0].traderReturns,[{id:three.id,home:a.id}]);
 E.finishTurn(g);
 assert(g.units.some(u=>u.id===three.id&&u.tradeHome===a.id));
 const [near,far]=g.routes;assert.equal(tradeTraderTile(near),tradeTraderTile(far));
 const raider=E.addUnit(g,q.id,'warrior',tradeTraderTile(near)),hits=plunderOptions(g,q,raider);
 assert.equal(hits.length,2);const gold=q.gold;
 E.applyAction(g,q,hits.find(h=>h.route===far.id));
 assert.equal(q.gold,gold+50);assert.deepEqual(g.routes,[near]);assert.equal(traderSlotsUsed(g,p),2);
 assert(!p.traderReturns?.length&&!p.tradingPosts?.length);
 assert(!E.snapshot(g,q.id).routes.some(r=>r.owner===p.id));
 assert.equal(readback(g).routes[0].trader,one.id);
 console.log('PASS war interrupts only the foreign pair, co-located physical raids take one selected merchant, no post on interruption');
}
{
 const {g,p,a,b,c,merchant,order,offers}=fixture({realtime:true});
 const sim=new RealtimeSimulation(g,{});a.buildings.push('market','commercial');
 const first=merchant(),second=merchant();
 sim.start(p,{type:'relocateTrader',unit:first.id,city:b.id});sim.advance(.1);
 assert(!offers().some(o=>o.unit===first.id));assert.equal(first.cooldownUntil,g.realtime.nextEconomy);
 sim.advance(20);assert(offers().some(o=>o.unit===first.id&&o.city===b.id));
 sim.start(p,{type:'relocateTrader',unit:first.id,city:a.id});sim.advance(20);
 sim.enqueue(p,[order(first,b),order(second,c)],{manual:true});sim.advance(.3);
 assert.equal(g.routes.length,2);assert.equal(sim.stats.rejected,0);sim.dispose();
 console.log('PASS realtime relocation consumes the current economy period and hub orders dispatch separately');
}
if(process.argv.includes('--ui'))await (await import('./trade-hub-ui-check.mjs')).testTradeDialog(fixture({foreign:true}));
if(process.argv.includes('--native')){
 const dir=await mkdtemp(join(tmpdir(),'r53-routes-'));
 try{
   const tool=await compiler(),binary=join(dir,process.platform==='win32'?'astra.exe':'astra');
   const run=await runProcess(tool.executable,[...tool.prefix,'-std=c++17','-O2','-g0','-DNDEBUG','-I',join(ROOT,'sdk'),join(ROOT,'players','01_astra.cpp'),'-o',binary],{timeout:300000,env:{ZIG_LOCAL_CACHE_DIR:join(ROOT,'tools','cache'),ZIG_GLOBAL_CACHE_DIR:join(ROOT,'tools','global-cache')}});
   assert.equal(run.code,0,run.stderr);
   const decide=async g=>{
     const r=await runProcess(binary,[],{input:JSON.stringify(E.observation(g,g.players[0]))+'\n',timeout:8000,minimalEnv:true});
     assert.equal(r.code,0,r.stderr);return JSON.parse(r.stdout).orders;
   };
   const {g,p,a,b,c,merchant}=fixture({native:true});a.buildings.push('market');b.buildings.push('market');
   const ready=readback(g),leader=ready.players[0];leader.gold=0;
   for(const city of ready.cities){
     for(const tile of ready.map.tiles.filter(t=>t.territoryCity===city.id&&t.id!==city.tile).slice(0,3))E.addUnit(ready,0,'warrior',tile.id);
     E.addUnit(ready,0,'builder',city.tile);
   }
   const training=await decide(ready),starts=training.filter(o=>o.type==='produce'&&o.item==='trader');
   assert(starts.length&&starts.length<=E.tradeCapacity(ready,leader),JSON.stringify(training.filter(o=>o.type==='produce')));
   for(const order of starts)E.applyAction(ready,leader,order);
   assert.equal(traderSlotsUsed(ready,leader),starts.length);
   console.log('PASS 01_astra commissions traders in defended cities',JSON.stringify(starts));
   merchant();merchant();merchant();
   const sim=new GameSimulation(g,{}),orders=await decide(g);
   const selected=orders.filter(a=>['trade','relocateTrader'].includes(a.type)),lines=selected.filter(a=>a.type==='trade');
   assert.equal(lines.length,2,JSON.stringify(selected));assert.equal(new Set(lines.map(a=>a.targetCity)).size,2);
   assert.equal(selected.length,3);assert.equal(new Set(selected.map(a=>a.unit)).size,3);
   sim.applyNativeBatch(p,selected,new Set());
   assert.equal(g.routes.length,2);assert.equal(sim.stats.stale,0);assert.equal(sim.stats.rejected,0);
   assert(g.units.some(u=>u.type==='trader'&&[b.id,c.id].includes(u.tradeHome)&&u.acted));
   sim.dispose();console.log('PASS 01_astra full observation, accepted native trade batch',JSON.stringify(selected));
 }finally{await rm(dir,{recursive:true,force:true});}
}
