import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
import * as E from '../src/engine.mjs';
import {GameSimulation,staleOrder} from '../src/turns.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {cityStateOwner,initializeCityStates} from '../src/city-states.mjs';
import {plunderOptions} from '../src/trade-security.mjs';
import {tradeTraderTile,traderSlotsUsed} from '../src/traders.mjs';
import {beginWar} from '../src/warfare.mjs';
import {tradeIncome} from '../src/peace-terms.mjs';
import {publicPreview} from '../src/environment/projection.mjs';
import {compiler,ROOT,runProcess} from '../src/drivers.mjs';

const out=process.env.CIV_TRADE_UI_OUT||join(ROOT,'output/figures-r53/stage21/trade');
const roundtrip=g=>E.restore(E.serialize(g));
function fixture({native=false,rt=false}={}){
 const g=E.createGame({seed:'R53-TRADE-STATE',players:2,size:'small',nativeTurns:native,playMode:rt?'realtime':'turns',autosaveEnabled:false,barbarians:false,naturalWondersEnabled:false,climateEnabled:false,gameSpeed:'blitz',victories:['science']});
 const [p,q]=g.players;p.manual=!native;q.manual=!native;p.civics=['code','trade'];p.gold=0;
 g.units=[];g.cityStates.states=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,owner:null,cityId:null,cityState:null,cityStateTerritory:null,territoryCity:null,resource:null,road:false,ruin:false,village:false});
 const at=(x,y=10)=>g.map.tiles[y*g.map.width+x];
 const found=(o,x,y)=>E.foundCity(g,o,E.addUnit(g,o.id,'settler',at(x,y).id));
 const home=found(p,6),far=found(p,26),other=found(q,39,28);
 const market=(name,type,x,y)=>{
  const t=at(x,y),id=g.cityStates.states.length+1;
  const s={id,tile:t.id,name,type,hp:200,envoys:{},met:[p.id],wars:[],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(s);t.cityState=id;initializeCityStates(g);return s;
 };
 const s=market('日内瓦','science',16);
 const chart=()=>{
  p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];
  p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,structuredClone(t)]));
 };
 const trader=()=>Object.assign(E.addUnit(g,p.id,'trader',g.map.tiles.find(t=>t.territoryCity===home.id&&!g.units.some(u=>u.tile===t.id)).id),{tradeHome:home.id});
 const offers=()=>E.legalActions(g,p).filter(a=>a.type==='trade'&&a.city===home.id);
 const order=(u,dest=s)=>({type:'trade',unit:u.id,city:home.id,targetCity:cityStateOwner(dest.id)});
 const district=(c,t,item)=>{
  t.owner=c.owner;t.territoryCity=c.id;t.district={city:c.id,item};
  c.districts.push({tile:t.id,item});c.buildings.push(item);
 };
 chart();
 return {g,p,q,home,far,other,at,s,market,chart,trader,offers,order,district,found};
}
function checkQuote(receipt){
 const sum={gold:0};
 for(const row of receipt.sources)for(const [k,v] of Object.entries(row.yields))sum[k]=(sum[k]||0)+v;
 assert.deepEqual(receipt.yields,sum);
}
{
 const {g,p,q,home,s,at,trader,offers,order,chart,district}=fixture();
 assert.equal(g.settings.tradeStates,1);
 const u=trader(),act=order(u);
 const unavailable=()=>{assert.equal(offers().length,0);assert.throws(()=>E.applyAction(g,p,act),/商路/);};
 s.met=[];unavailable();s.met=[p.id];
 p.explored=p.explored.filter(t=>t!==s.tile);unavailable();chart();
 p.knownTiles={};p.explored=p.visible=[home.tile,s.tile];unavailable();chart();
 for(const type of ['trade','industry','military','religion','culture','science']){
  s.type=type;const hint=offers()[0].hint;
  checkQuote(hint);assert.equal(hint.state,s.id);
  assert(hint.yields[{trade:'gold',industry:'production',military:'production',religion:'faith',culture:'culture',science:'science'}[type]]>0);
 }
 s.envoys[p.id]=3;district(home,at(6,9),'campus');
 const before=E.cityYields(g,home);
 const offer=offers()[0];checkQuote(offer.hint);
 assert.equal(offer.targetCity,-2);assert.equal(offer.hint.yields.science,3);
 assert.equal(offer.hint.yields.gold,7);
 assert.deepEqual(publicPreview(offer.hint).sources,offer.hint.sources);
 E.applyAction(g,p,act);
 const after=E.cityYields(g,home);
 assert(after.science-before.science>=2.5&&after.gold-before.gold>=6,JSON.stringify({before,after}));
 assert.equal(tradeIncome(g,p),7);
 const observed=E.observation(g,p).player.routes[0];
 assert.deepEqual(observed.sources,offer.hint.sources);
 assert.deepEqual(E.snapshot(g,p.id).routes[0].yields,offer.hint.yields);
 q.visible=[home.tile];q.explored=[home.tile];
 const outsider=E.snapshot(g,q.id);assert.equal(outsider.routes.length,0);
 assert(!outsider.events.some(e=>e.text.includes(s.name)));
 assert(!outsider.tradeRoutes[0].sources&&!outsider.tradeRoutes[0].state&&!outsider.tradeRoutes[0].to);
 assert.deepEqual(outsider.tradeRoutes[0].path,[home.tile]);
 assert(!E.observation(g,q).player.routes.length);
 assert.deepEqual(roundtrip(g).routes,g.routes);
 for(const corrupt of [x=>delete x.settings.tradeStates,x=>x.settings.tradeStates=2,x=>x.routes[0].destinationOwner=1,
   x=>x.routes[0].to=-5,x=>delete x.routes[0].trader,x=>x.routes[0].path.pop(),x=>x.routes[0].remaining--,
   x=>x.routes[0].id=x.routes[0].trader,x=>x.players[0].explored=x.players[0].explored.filter(id=>id!==x.routes[0].path[5]),
   x=>x.cityStates.states[0].wars=[0],x=>x.cityStates.states[0].met=[],x=>x.players[0].tradingPosts=[-11]]){
  const copy=structuredClone(g);corrupt(copy);assert.throws(()=>roundtrip(copy),/Invalid/);
 }
 console.log('PASS contact, center, known corridor, six types, receipt, treaty, city settlement, hidden observers and save validation',JSON.stringify(offer.hint));
}
{
 const {g,p,home,s,far,trader,offers,order}=fixture();
 const u=trader();assert(!offers().some(a=>a.targetCity===far.id));
 const sim=new GameSimulation(g,{});sim.command(p,order(u));sim.dispose();
 const route=g.routes[0];const n=route.remaining;
 for(let i=0;i<n;i++)E.finishTurn(g);
 assert.deepEqual(p.tradingPosts,[-2]);assert.equal(g.routes.length,0);
 assert(g.units.some(v=>v.id===u.id&&v.tradeHome===home.id));
 assert.deepEqual(roundtrip(g).players[0].tradingPosts,[-2]);
 const next=offers().find(a=>a.targetCity===far.id);
 const returning=offers().find(a=>a.targetCity===-2).hint;
 assert(next);assert.equal(returning.newPost,false);assert(returning.sources.some(v=>v.label==='目的地贸易站'&&v.yields.gold===1));
 E.applyAction(g,p,next);assert(g.routes[0].path.includes(s.tile));
 console.log('PASS full round trip, returned unit, persistent post and extended land range',n,g.routes[0].path.length-1);
}
{
 const {g,p,s,home,market,trader,offers,order,chart}=fixture();
 const t=market('库马西','culture',6,19);chart();
 home.buildings.push('market');const u=trader(),v=trader();
 E.applyAction(g,p,order(u));assert.throws(()=>E.applyAction(g,p,order(v)),/同向/);
 E.applyAction(g,p,order(v,t));
 E.applyAction(g,p,{type:'warCityState',state:s.id});
 assert.deepEqual(g.routes.map(r=>r.to),[-3]);assert.equal(p.traderReturns[0].id,u.id);
 assert.equal(roundtrip(g).players[0].traderReturns[0].id,u.id);
 E.finishTurn(g);assert(staleOrder(g,p,order(u)));assert.equal(offers().length,0);
 E.applyAction(g,p,{type:'peaceCityState',state:s.id});assert(offers().some(o=>o.targetCity===-2));
 assert(!p.tradingPosts?.length);assert(g.map.tiles[g.routes[0].path[1]].road);
 console.log('PASS duplicate rejection, selective war recall, return queue, stale order, peace, road laying');
}
{
 const {g,p,q,s,trader,order,at,offers}=fixture();
 const u=trader();p.tradingPosts=[-2];E.applyAction(g,p,order(u));
 s.met.push(q.id);s.hp=1;
 const attacker=E.addUnit(g,q.id,'tank',at(17).id);E.refreshVisibility(g);
 E.applyAction(g,q,{type:'warCityState',state:s.id});assert.equal(g.routes.length,1);
 E.applyAction(g,q,{type:'attackCityState',state:s.id,unit:attacker.id});
 assert.equal(s.capturedBy,q.id);assert(!g.routes.length&&!p.tradingPosts.length);
 assert.equal(p.traderReturns[0].id,u.id);roundtrip(g);
 E.finishTurn(g);assert(!offers().some(o=>o.targetCity===-2));
 console.log('PASS third-party occupation closes the market and removes the post');
}
{
 const {g,p,q,trader,order}=fixture();p.met=[1];q.met=[0];
 const u=trader();E.applyAction(g,p,order(u));beginWar(g,q,p,()=>{});E.finishTurn(g);
 const r=g.routes[0],enemy=E.addUnit(g,q.id,'warrior',tradeTraderTile(r));
 const gold=q.gold;E.applyAction(g,q,plunderOptions(g,q,enemy)[0]);
 assert.equal(q.gold,gold+50);assert(!g.routes.length&&!p.traderReturns?.length&&!p.tradingPosts?.length);
 assert.equal(traderSlotsUsed(g,p),0);roundtrip(g);
 console.log('PASS physical plunder removes only the merchant, no return or post');
}
{
 const {g,p,at,home,found,district,trader,chart,offers}=fixture();
 const own=found(p,6,4);district(own,at(6,3),'campus');district(own,at(7,4),'industrial');
 const target=found(g.players[1],6,18);p.met=[1];p.knownCities[target.id]={...target};
 const t=at(6,17);district(target,t,'theater');home.buildings.push('market');trader();
 for(let x=6;x<=16;x++)Object.assign(at(x),{road:true,railroad:true});
 chart();p.visible=[home.tile];
 const domestic=offers().find(a=>a.targetCity===own.id);checkQuote(domestic.hint);
 assert.deepEqual(domestic.hint.yields,{gold:0,food:4,production:3});
 const rail=offers().find(a=>a.targetCity===-2),international=offers().find(a=>a.targetCity===target.id);
 assert.equal(rail.hint.railGold,5);assert.equal(international.hint.yields.culture,2);
 t.pillaged=true;at(11).roadPillaged=true;
 assert.deepEqual(offers().find(a=>a.targetCity===target.id).hint,international.hint);
 assert.deepEqual(offers().find(a=>a.targetCity===-2).hint,rail.hint);
 E.applyAction(g,p,rail);
 const damaged=E.cityYields(g,home).gold;at(11).roadPillaged=false;
 assert(E.cityYields(g,home).gold>damaged);
 const old=fixture();delete old.g.settings.tradeStates;old.trader();
 assert.equal(old.offers().length,0);assert.equal(roundtrip(old.g).settings.tradeStates,undefined);
 console.log('PASS domestic goods, remembered foreign districts and rail estimates, live infrastructure settlement and legacy opt-out');
}
{
 const {g,p,trader,offers,order,chart}=fixture({rt:true});
 for(const t of g.map.tiles)if(t.col>=7&&t.col<=15)t.terrain='coast';
 chart();const u=trader(),offer=offers()[0];assert.equal(offer.hint.domain,'sea');
 const sim=new RealtimeSimulation(g,{});sim.start(p,order(u));sim.advance(20.2);
 assert.equal(g.routes[0].step,1);assert.equal(sim.stats.rejected,0);sim.dispose();
 assert.equal(roundtrip(g).routes[0].trader,u.id);
 console.log('PASS coastal market, realtime departure and movement');
}
if(process.argv.includes('--ui')){
 await mkdir(out,{recursive:true});
 await (await import('./trade-hub-ui-check.mjs')).testMarketDialog(fixture(),out);
}
if(process.argv.includes('--native')){
 await mkdir(out,{recursive:true});
 const tool=await compiler(),bin=join(out,process.platform==='win32'?'astra.exe':'astra');
 const run=await runProcess(tool.executable,[...tool.prefix,'-std=c++17','-O2','-g0','-DNDEBUG','-I',join(ROOT,'sdk'),join(ROOT,'players','01_astra.cpp'),'-o',bin],{timeout:300000,env:{ZIG_LOCAL_CACHE_DIR:join(out,'cache'),ZIG_GLOBAL_CACHE_DIR:join(ROOT,'tools','global-cache')}});
 assert.equal(run.code,0,run.stderr);
 const {g,p,s,home,market,chart,trader}=fixture({native:true});
 const decide=async game=>{
  const result=await runProcess(bin,[],{input:JSON.stringify(E.observation(game,game.players[0]))+'\n',timeout:8000,minimalEnv:true});
  assert.equal(result.code,0,result.stderr);return JSON.parse(result.stdout).orders;
 };
 for(const city of g.cities.filter(c=>c.owner===0)){
  for(const tile of g.map.tiles.filter(t=>t.territoryCity===city.id&&t.id!==city.tile).slice(0,3))E.addUnit(g,0,'warrior',tile.id);
  E.addUnit(g,0,'builder',city.tile);
 }
 const training=(await decide(g)).filter(a=>a.type==='produce'&&a.item==='trader');
 assert.equal(training.length,1,JSON.stringify(training));
 const production=E.legalActions(g,p).find(a=>a.type==='produce'&&a.item==='trader'&&a.city===training[0].city);
 assert(production.hint.tradeOpportunity,'only the independent market is in range');
 const trainingGame=roundtrip(g);E.applyAction(trainingGame,trainingGame.players[0],training[0]);
 assert.equal(traderSlotsUsed(trainingGame,trainingGame.players[0]),1);
 home.buildings.push('market');market('库马西','culture',6,19);s.envoys[0]=3;
 trader();trader();chart();
 const orders=(await decide(g)).filter(a=>a.type==='trade');
 assert.deepEqual(orders.map(o=>o.targetCity),[-2,-3],JSON.stringify(orders));
 const sim=new GameSimulation(g,{});assert.equal(sim.activePlayer,p.id);sim.applyNativeBatch(p,orders,new Set());
 assert.equal(g.routes.length,2);assert.equal(sim.stats.stale,0);assert.equal(sim.stats.rejected,0);sim.dispose();
 console.log('PASS 01_astra trained for a state-only market, selected the richer state first and dispatched two distinct routes',JSON.stringify({training,orders}));
}
