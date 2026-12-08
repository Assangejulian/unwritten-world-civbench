// Civ6-style strategic stockpiles (settings.strategicStock=1, new worlds): accumulation, cap, queue
// commitments, spending on completion / purchase / upgrade, suzerain city-state supply, the snapshot
// ledger, native hints, same-batch staleness and the legacy rule for older saves. No saves are touched.
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {staleOrder} from '../src/turns.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {beginWar} from '../src/warfare.mjs';
import {STOCK_RULES,stockCost,stockCap} from '../src/strategic-stock.mjs';
const checks=[],pass=s=>{checks.push(s);console.log('PASS '+s);};

function field({stock=true}={}){
 const g=E.createGame({players:3,size:'small',seed:'STRATEGIC-STOCK-1',barbarians:false,naturalWondersEnabled:false,climateEnabled:false,leaders:['qin','han-wudi','taizong'],strategicStock:stock});g.units=[];
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,improvement:null,district:null,cityId:null,territoryCity:null,owner:null,river:false,riverEdges:[],camp:false,ruin:false,village:false});
 const tile=(x,y)=>g.map.tiles[y*g.map.width+x];
 for(const p of g.players)Object.assign(p,{manual:true,gold:5000,techs:['bronze','ironwork','mining','animal','horseback','pottery','writing','masonry','archery'],civics:['code'],met:[]});
 const p=g.players[0],home=E.foundCity(g,p,E.addUnit(g,0,'settler',tile(10,15).id)),second=E.foundCity(g,p,E.addUnit(g,0,'settler',tile(16,15).id));
 E.foundCity(g,g.players[1],E.addUnit(g,1,'settler',tile(40,30).id));g.units=[];
 Object.assign(tile(11,15),{owner:0,territoryCity:home.id,resource:'iron',improvement:'mine'});
 for(const c of [home,second])c.population=6;
 E.refreshVisibility(g);return {g,p,home,second,tile};
}
const swordsman=p=>R.PRODUCTION[(Object.keys(R.UNITS).find(k=>R.UNITS[k].replaces==='swordsman'&&R.UNITS[k].leader===R.leaderFor(p).key))||'swordsman']?'swordsman':'swordsman';

{
 const {g}=field();assert.equal(g.settings.strategicStock,1);const legacy=E.createGame({players:2,size:'small',seed:'STRATEGIC-STOCK-0',strategicStock:false});assert.equal(legacy.settings.strategicStock,undefined);
 assert.throws(()=>E.createGame({players:2,size:'small',seed:'X',strategicStock:'yes'}),/strategic stockpile/);
 assert.equal(stockCost('swordsman'),10);assert.equal(stockCost('knight'),15);assert.equal(stockCost('tank'),20);assert.equal(stockCost('modernarmor'),25);assert.equal(stockCost('giantdeathrobot'),40);assert.equal(stockCost('atomicbomb'),30);assert.equal(stockCost('drone'),5);assert.equal(stockCost('warrior'),0);assert.equal(stockCost('oilplant'),0);
 pass('New worlds opt into stockpiles (strategicStock:false keeps the legacy rule); costs follow the unit era table with data overrides');
}
{
 const {g,p,home}=field();assert.equal(E.playerResources(g,p).iron,1);assert(!E.productionOptions(g,p,home).some(o=>o.item==='swordsman'),'no stock yet');
 assert.throws(()=>E.applyAction(g,p,{type:'produce',city:home.id,item:'swordsman'}),/铁矿储备不足/);
 for(let i=0;i<5;i++)E.finishTurn(g);assert.equal(p.strategicStock.iron,5*STOCK_RULES.perCopy);
 assert(E.productionOptions(g,p,home).some(o=>o.item==='swordsman'&&o.stockCost===10));
 const cap=stockCap(g,p);assert.equal(cap,STOCK_RULES.baseCap);p.strategicStock.iron=cap-1;E.finishTurn(g);assert.equal(p.strategicStock.iron,cap,'accumulation stops at the cap');p.strategicStock.iron=cap+7;E.finishTurn(g);assert.equal(p.strategicStock.iron,cap+7,'a lowered cap never deletes stock');
 pass('Each improved copy adds two per period up to the national cap; resource units unlock only with enough stock');
}
{
 const {g,p,home,second}=field();p.strategicStock={iron:10};
 E.applyAction(g,p,{type:'produce',city:home.id,item:'swordsman'});assert(!E.productionOptions(g,p,second).some(o=>o.item==='swordsman'),'the first queue commits the stock');
 assert.match(staleOrder(g,p,{type:'produce',city:second.id,item:'swordsman'}),/储备不足/);assert.equal(staleOrder(g,p,{type:'produce',city:home.id,item:'swordsman'}),'');
 assert.throws(()=>E.applyAction(g,p,{type:'produce',city:second.id,item:'swordsman'}),/已预留 10/);
 const blocked=E.snapshot(g,0).cities.find(c=>c.id===second.id).stockBlocked;assert(blocked.some(r=>r.item==='swordsman'&&r.stockCost===10&&/储备不足/.test(r.reasons[0])));
 const before=g.units.length;home.production.progress=999;E.finishTurn(g);assert.equal(g.units.length,before+1);assert(g.units.some(u=>u.owner===0&&u.type==='swordsman'));assert.equal(p.strategicStock.iron,10-10+STOCK_RULES.perCopy,'completion spends the cost after this period income');
 pass('A queued unit commits its stock for other cities and same-batch orders; completion spends it');
}
{
 const {g,p,home}=field();p.strategicStock={iron:25};const options=E.cityPurchases(g,p,home).find(r=>r.item==='swordsman');assert(options?.available&&options.stockCost===10);
 E.applyAction(g,p,{type:'purchase',city:home.id,item:'swordsman'});assert.equal(p.strategicStock.iron,15);
 E.applyAction(g,p,{type:'produce',city:home.id,item:'swordsman'});assert(!E.cityPurchases(g,p,home).find(r=>r.item==='swordsman').available,'purchases cannot spend stock held by the queue');
 assert.throws(()=>E.applyAction(g,p,{type:'purchase',city:home.id,item:'swordsman'}),/储备不足/);
 pass('Gold purchases spend stock immediately and never consume stock committed to a queue');
}
{
 const {g,p,home,tile}=field();p.techs.push('stirrups','apprenticeship');p.strategicStock={iron:12};home.production=null;
 const u=E.addUnit(g,0,'swordsman',tile(10,14).id);u.moves=2;u.acted=false;const op=E.unitUpgradeOptions(g,p,u).find(o=>o.item==='manatarms');assert(op&&!op.available&&op.reasons.some(r=>/铁矿储备不足/.test(r)));
 p.strategicStock.iron=20;const ok=E.unitUpgradeOptions(g,p,u).find(o=>o.item==='manatarms');assert(ok.available&&ok.stockCost===15);
 const obs=E.observation(g,p),hint=obs.legalActions.find(a=>a.type==='upgrade'&&a.unit===u.id&&a.item==='manatarms')?.hint;assert.equal(hint?.stockCost,15);assert.equal(hint.stockAvailable,20);
 E.applyAction(g,p,{type:'upgrade',unit:u.id,item:'manatarms'});assert.equal(u.type,'manatarms');assert.equal(p.strategicStock.iron,5);
 pass('Upgrading into a resource unit costs its stock; the native hint carries cost and availability');
}
{
 const {g,p,home,tile}=field();g.cityStates.states=[];const st={id:1,name:'测试城邦',tile:tile(30,20).id,type:'military',hp:200,envoys:{0:6},wars:[],capturedBy:null,met:[0],territory:[tile(30,20).id,tile(31,20).id],population:2,culture:0,foundedTurn:1};
 g.cityStates.states.push(st);Object.assign(tile(31,20),{resource:'horses',owner:null});
 assert.equal(E.playerResources(g,p).horses,1,'the suzerain draws the city-state deposit');
 const ledger=E.snapshot(g,0).players[0].strategicStock;assert.equal(ledger.items.horses.income,STOCK_RULES.perCopy);assert(ledger.items.horses.sources.some(s=>s.kind==='cityState'&&s.name==='测试城邦'&&s.perPeriod===2));assert(ledger.items.iron.sources.some(s=>s.kind==='deposit'&&s.city===home.id));
 st.envoys={0:6,1:7};assert(!E.playerResources(g,p).horses,'losing suzerainty ends the supply');
 const legacy=field({stock:false});legacy.g.cityStates.states=[{...st,envoys:{0:6}}];Object.assign(legacy.tile(31,20),{resource:'horses',owner:null});assert(!E.playerResources(legacy.g,legacy.p).horses,'legacy worlds never add city-state supply');
 pass('Suzerains receive the strategic deposits inside a city-state; the snapshot ledger lists every source');
}
{
 const {g,p,home}=field();p.strategicStock={iron:12};const obs=E.observation(g,p);assert.deepEqual(obs.player.strategicStock.stock.iron,12);assert.equal(obs.player.strategicStock.available.iron,12);
 const hint=obs.legalActions.find(a=>a.type==='produce'&&a.city===home.id&&a.item==='swordsman')?.hint;assert.equal(hint?.stockCost,10);assert.equal(hint.stockResource,'iron');assert.equal(hint.stockHeld,0);
 const back=E.restore(E.serialize(g));assert.equal(back.players[0].strategicStock.iron,12);assert.equal(back.settings.strategicStock,1);
 const bad=JSON.parse(E.serialize(g));bad.players[0].strategicStock={iron:-1};assert.throws(()=>E.restore(JSON.stringify(bad)),/strategic stockpile/);
 const wrong=JSON.parse(E.serialize(g));wrong.settings.strategicStock=2;assert.throws(()=>E.restore(JSON.stringify(wrong)),/strategic stockpile/);
 pass('Observation summary and produce hints feed the native budget; save round trips and validation hold');
}
{
 const {g,p,home}=field({stock:false});assert(E.productionOptions(g,p,home).some(o=>o.item==='swordsman'&&o.stockCost===undefined));
 for(let i=0;i<3;i++)E.finishTurn(g);assert.equal(p.strategicStock,undefined,'legacy worlds never gain a stock field');
 const s=E.snapshot(g,0);assert.equal(s.players[0].strategicStock,undefined);assert.equal(s.cities.find(c=>c.id===home.id).stockBlocked,undefined);assert.equal(E.observation(g,p).player.strategicStock,undefined);
 pass('Older worlds keep the supply gate and receive no stockpile fields');
}
{
 // Native drivers budget one response: with every city offered only swordsman or a monument, a large stock
 // lets several cities recruit while ten iron admits exactly one order (sdk/civ.hpp stockSpent).
 const pool=new NativeDriverPool(),metrics=[];
 try{
  for(const civ of R.CIVS)for(const stock of [100,10]){
   const {g,p,home,second,tile}=field(),q=g.players[1];p.manual=false;p.techs.push('engineering');
   const third=E.foundCity(g,p,E.addUnit(g,0,'settler',tile(10,21).id)),fourth=E.foundCity(g,p,E.addUnit(g,0,'settler',tile(16,21).id));for(const c of [home,second,third,fourth]){c.population=6;c.production=null;}
   p.met=[1];q.met=[0];beginWar(g,q,p,E.event);for(const [x,y]of [[12,17],[14,17],[12,19]])E.addUnit(g,1,'warrior',tile(x,y).id);E.refreshVisibility(g);p.strategicStock={iron:stock};
   p.driver.file=civ.file;const obs=E.observation(g,p);obs.legalActions=obs.legalActions.filter(a=>a.type!=='produce'||['swordsman','monument'].includes(a.item));
   const out=await pool.execute(p,obs),spent=(out.orders||[]).filter(a=>['produce','purchase','upgrade'].includes(a.type)&&stockCost(a.item)).reduce((n,a)=>n+stockCost(a.item),0);
   if(stock===100)assert(spent>10,civ.file+' should recruit in several cities with a large stock');else assert.equal(spent,10,civ.file+' must admit exactly one swordsman with ten iron');
   metrics.push(civ.file.slice(0,2)+':'+stock+'→'+spent);
  }
 }finally{pool.dispose();}
 pass('All eight native drivers budget one response against the stock ('+metrics.join(' ')+')');
}
console.log(JSON.stringify({checks:checks.length}));
