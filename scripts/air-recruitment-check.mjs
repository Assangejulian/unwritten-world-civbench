import assert from 'node:assert/strict';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {beginWar} from '../src/warfare.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {buildPlayers} from '../src/drivers.mjs';
import {checkAirBases} from './air-bases-check.mjs';
import {baseRange} from '../src/carrier-groups.mjs';

const checks=[],metrics={},pool=new NativeDriverPool(),air=a=>['bomber','drone'].includes(a.item),pass=name=>{checks.push(name);console.log('PASS '+name);};
function see(g){E.refreshVisibility(g);for(const p of g.players){p.visible=g.map.tiles.map(t=>t.id);p.explored=[...p.visible];p.knownTiles=Object.fromEntries(g.map.tiles.map(t=>[t.id,structuredClone(t)]));p.knownCities=Object.fromEntries(g.cities.map(c=>[c.id,{id:c.id,name:c.name,owner:c.owner,tile:c.tile}]));}}
function field(mode='funded',{rearOnly=false}={}){
 const rich=['funded','debt'].includes(mode);
 const g=E.createGame({players:3,size:'small',seed:'AIR-RECRUITMENT',barbarians:false,autosaveEnabled:false});g.units=[];g.cityStates={version:1,seeded:true,states:[]};
 for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,improvement:null,district:null,cityId:null,territoryCity:null,owner:null,river:false,riverEdges:[],camp:false,ruin:false});
 const tile=(x,y)=>g.map.tiles[y*g.map.width+x];for(const p of g.players)Object.assign(p,{manual:true,gold:10000,met:g.players.filter(o=>o!==p).map(o=>o.id),techs:Object.keys(R.TECHS),civics:['empire','training','civilservice'],strategy:'science',spaceStage:1});
 const p=g.players[0],q=g.players[1],cities=[10,26,42].map(x=>E.foundCity(g,p,E.addUnit(g,0,'settler',tile(x,12).id)));
 for(const [i,c]of cities.entries()){
  c.population=8;
  for(const [j,item]of ['airport','spaceport'].entries()){
   if(rearOnly&&i<2&&item==='airport')continue;
   const t=tile(11+i*16,12+j);
   Object.assign(t,{owner:p.id,territoryCity:c.id,district:{item,city:c.id,kind:'district'}});
   c.districts.push({item,tile:t.id});
   c.buildings.push(item);
  }
  c.buildings.push('campus');
 }
 const enemy=E.foundCity(g,q,E.addUnit(g,1,'settler',tile(17,12).id));enemy.population=8;enemy.buildings=['walls','medievalwalls','renaissancewalls','steelwalls'];enemy.walls=450;E.foundCity(g,g.players[2],E.addUnit(g,2,'settler',tile(50,30).id));g.units=[];g.turn=120;
 // Isolate the payroll gate from the aluminum cost of aircraft.
 p.strategicStock={...p.strategicStock,aluminum:50};
 Object.assign(tile(9,12),{owner:0,resource:'oil',improvement:'well'});for(let i=0;i<18;i++)E.addUnit(g,0,'rocketartillery',tile(8+i,30).id);
 if(rich)economy(g,p,cities,tile);const sim=new RealtimeSimulation(g);beginWar(g,p,q,E.event);see(g);const funding=fund(g,p,mode);return {g,p,q,cities,enemy,tile,sim,funding};
}
// Real income for the positive/debt fixtures, built only from engine-computed yields (no grossGold override):
//  * conscription (engine policy: halves unit salary+maintenance in rules.unitUpkeep) and internationaltrade (+5 gold per city);
//  * COMMERCE_CITIES extra rear cities with population and every gold building in rules.BUILDINGS;
//  * population 30 and improved gold mines (rules.RESOURCES.gold, improvement 'mine') on free land within 3 tiles of every own city.
//  Three commerce cities is the measured minimum that covers the bill (two fall short) while keeping the engine's
//  domestic militaryTarget (15) below the 18 existing artillery, so no ground-shortage recruitment is triggered.
// The fixture asserts grossGold >= projectedUpkeep(18 rocket artillery) + drone upkeep, i.e. deficit = 0 in the SDK payroll check.
const COMMERCE_CITIES=[[10,40],[26,40],[42,40]];
function economy(g,p,cities,tile){
 p.civics=[...new Set([...p.civics,'state','globalization'])];
 E.applyAction(g,p,{type:'policies',items:['conscription','internationaltrade']});
 const gold=Object.entries(R.BUILDINGS).filter(([k,b])=>b.kind!=='district'&&JSON.stringify(b).includes('gold')).map(([k])=>k);
 for(const [x,y]of COMMERCE_CITIES)cities.push(E.foundCity(g,p,E.addUnit(g,0,'settler',tile(x,y).id)));g.units=g.units.filter(u=>u.type!=='settler');
 for(const c of cities){c.population=Math.max(c.population,30);c.buildings=[...new Set([...c.buildings,...gold])];const center=g.map.tiles[c.tile];
  for(const t of g.map.tiles)if(t.id!==c.tile&&!t.district&&!t.resource&&R.dist(t,center,g.map)<=3&&(t.owner===null||t.owner===0)&&!g.cities.some(o=>o.tile===t.id))Object.assign(t,{resource:'gold',improvement:'mine',hill:true,owner:0});}
 cities.splice(3);
}
// Gold-gate funding (deficit economy only) derived from the SDK payroll check with the engine's finance view:
//   bill = projectedUpkeep + unitUpkeep(air item); deficit = max(0, bill - grossGold); blocked if arrears>0.01 or deficit>0 && goldBudget < bill*3 + deficit*8;
//   commerce bias if grossGold < projectedUpkeep && goldBudget < projectedUpkeep*5. goldBudget = gold - committedGold.
function payrollRequirement(g,p){
 const obs=E.observation(g,p),f=obs.player.finance,gateFor=item=>{const delta=R.unitUpkeep(item,p).total,bill=Math.max(0,f.projectedUpkeep+delta),deficit=Math.max(0,bill-f.grossGold);return {item,upkeep:delta,bill,deficit,gate:deficit>0?bill*3+deficit*8:0};};
 const items=['drone','bomber'].map(gateFor),commerce=f.grossGold<f.projectedUpkeep?f.projectedUpkeep*5:0;
 return {projectedUpkeep:f.projectedUpkeep,grossGold:f.grossGold,items,fundedGate:Math.max(...items.map(i=>i.gate)),lowestGate:Math.min(...items.map(i=>i.gate)),commerce,committedGold:obs.player.committedGold};
}
function fund(g,p,mode){
 const req=payrollRequirement(g,p);p.militaryArrears=0;p.unpaidPeriods=0;
 if(mode==='funded'||mode==='debt'){const drone=req.items.find(i=>i.item==='drone');assert.equal(drone.deficit,0,'fixture income must cover 18 rocket artillery + one drone');if(mode==='debt'){p.militaryArrears=1;p.unpaidPeriods=1;}}
 else if(mode==='gate-insufficient')p.gold=Math.max(0,Math.ceil(req.lowestGate+req.committedGold)-1);
 else if(mode==='gate-funded')p.gold=Math.ceil(Math.max(req.fundedGate,req.commerce)+req.committedGold)+1;
 else assert.equal(mode,'structural');
 return {mode,...req,gold:p.gold,arrears:p.militaryArrears};
}
async function decide(g,p,file,filter=a=>a.type==='produce'){p.driver.file=file;const obs=E.observation(g,p);obs.legalActions=obs.legalActions.filter(filter);return {obs,orders:(await pool.execute(p,obs)).orders};}
const report=new URL('../output/air-recruitment-checks.json',import.meta.url);
const airOnly=a=>a.type==='produce'&&air(a);
const mixed=a=>a.type==='produce'&&['moon','research','bomber','drone','rocketartillery','modernarmor'].includes(a.item);
function assertScience(orders){
 assert.equal(orders.filter(a=>a.item==='moon').length,1,'Preserve one lunar project');
 assert(!orders.some(a=>['rocketartillery','modernarmor'].includes(a.item)));
}
function assertMission(obs,file){
 assert(obs.legalActions.some(a=>airOnly(a)&&a.item==='drone'&&a.hint.airTargets>0),
   file+' must have a legal, useful drone before testing the recruitment veto');
}

// Keep the isolated rear airport affordable, then change only the budget at the
// new forward airport. Both decisions use the same real production options.
async function checkForwardMission(file){
 const {g,p,cities,sim}=field('gate-funded',{rearOnly:true});
 try{
  const before=await decide(g,p,file,airOnly);
  const rear=before.obs.legalActions.find(a=>a.city===cities[2].id&&a.item==='drone');
  assert.equal(rear?.hint.airTargets,0,'An isolated airport still offers a drone but has no mission');
  assert.deepEqual(before.orders,[]);
  const plan=await decide(g,p,file,a=>a.type==='produce'&&['airport','research'].includes(a.item));
  const airports=plan.orders.filter(a=>a.item==='airport');
  assert.equal(airports.length,1);
  const order=airports[0],city=cities.find(c=>c.id===order.city),site=g.map.tiles[order.tile];
  assert(plan.obs.legalActions.some(a=>a.city===city.id&&a.tile===site.id&&a.item==='airport'&&a.hint.airTargets>0));
  E.applyAction(g,p,order);
  assert(!E.buildable(g,p,city,'drone'),'An unfinished airport must not train aircraft');
  city.production.progress=E.orderCost(g,city)-1;
  E.finishTurn(g,{actions:false});
  see(g);
  assert(E.operationalAirport(g,p,site));
  const req=payrollRequirement(g,p),drone=req.items.find(i=>i.item==='drone');
  assert(drone.deficit>0&&drone.gate>req.commerce);
  const minimum=Math.ceil(drone.gate+req.committedGold);
  for(const gold of [minimum-1,minimum]){
   p.gold=gold;
   const {obs,orders}=await decide(g,p,file,airOnly);
   const choice=obs.legalActions.find(a=>a.city===city.id&&a.item==='drone');
   assert(choice?.hint.airTargets>0,'The new airport must open a real mission at either budget');
   assert.equal(choice.hint.upkeep,drone.upkeep);
   assert.equal(obs.player.finance.arrears,0);
   assert.equal(orders.length,gold===minimum?1:0,'Drone payroll threshold at '+gold);
   if(orders.length){
    assert.equal(orders[0].item,'drone');
    assert.equal(orders[0].city,city.id);
    E.applyAction(g,p,orders[0]);
    city.production.progress=E.orderCost(g,city)-1;
    E.finishTurn(g,{actions:false});
    assert(g.units.some(u=>u.owner===p.id&&u.type==='drone'&&u.tile===site.id));
   }
  }
  metrics.forwardMission={driver:file,city:city.id,tile:site.id,gate:drone.gate,committed:req.committedGold,minimum};
 }finally{sim.dispose();}
}
try{
 await mkdir(new URL('.',report),{recursive:true});
 await rm(report,{force:true});
 checkAirBases(pass);
 assert.equal(new Set(R.CIVS.map(c=>c.file)).size,8);
 await buildPlayers();
 await checkForwardMission(R.CIVS[0].file);
 pass('A funded isolated airport attracts no drone. Completing a forward airport allows recruitment exactly at the payroll threshold');
 metrics.production=[];
 metrics.drivers={};
 const failures=[];
 // Each decision starts with fresh engine state, even for drivers sharing the SDK.
 async function checkDrivers(mode,scenario,run){
  for(const {file} of R.CIVS){
   const f=field(mode);
   const results=metrics.drivers[file]??={};
   try{
    const orders=await run(f,file);
    results[scenario]='PASS';
    console.log('PASS ['+scenario+'] '+file,JSON.stringify(orders.map(o=>o.item)));
   }catch(error){
    results[scenario]='FAIL';
    console.error('FAIL ['+scenario+'] '+file,error);
    failures.push(file+' '+scenario+': '+error.message);
   }finally{f.sim.dispose();}
  }
  assert.deepEqual(failures,[],'Scenario failures: '+failures.join('; '));
 }
 await checkDrivers('funded','funded-recruits-one-drone',async({g,p,cities,funding},file)=>{
  const {obs,orders}=await decide(g,p,file,mixed);
  assertMission(obs,file);
  metrics.funding??=funding;
  const planes=orders.filter(air);
  assert.equal(planes.length,1,file+' reserves one aircraft despite the full artillery army');
  assert.equal(planes[0].item,'drone');
  assertScience(orders);
  for(const a of orders)E.applyAction(g,p,a);
  const c=cities.find(c=>c.id===planes[0].city);
  c.production.progress=E.orderCost(g,c)-1;
  E.finishTurn(g,{actions:false});
  const planesBuilt=g.units.filter(u=>u.owner===p.id&&u.type==='drone');
  assert.equal(planesBuilt.length,1);
  const plane=planesBuilt[0],base=g.map.tiles[plane.tile];
  assert(E.operationalAirport(g,p,base)&&base.district.city===c.id);
  metrics.production.push({driver:file,orders,plane:plane.id});
  return orders;
 });
 pass('All eight actual drivers supplement full rocket-artillery armies with one real drone, reserve the slot across cities and preserve one lunar project');
 // Remove competition from research projects so it cannot hide a missing payroll veto.
 for(const mode of ['gate-funded','gate-insufficient']){
  await checkDrivers(mode,mode+'-air-only',async({g,p,funding},file)=>{
   const {obs,orders}=await decide(g,p,file,airOnly);
   assertMission(obs,file);
   const budget=obs.player.gold-obs.player.committedGold;
   assert(funding.lowestGate>0);
   if(mode==='gate-funded'){
    assert(budget>=funding.fundedGate);
    assert.deepEqual(orders.map(o=>o.item),['drone']);
   }else{
    assert(budget<funding.lowestGate);
    assert.deepEqual(orders,[]);
   }
   return orders;
  });
 }
 pass('Treasury reserves permit one drone or veto expansion under the same deficit');
 metrics.negative={};
 for(const mode of ['structural','debt']){
  await checkDrivers(mode,mode+'-no-expansion',async({g,p,funding},file)=>{
   const {obs,orders}=await decide(g,p,file,mixed);
   assertMission(obs,file);
   if(mode==='debt')assert(obs.player.finance.arrears>.01);
   else assert(funding.grossGold<funding.projectedUpkeep&&funding.gold-funding.committedGold<funding.lowestGate);
   assertScience(orders);
   assert(!orders.some(air));
   metrics.negative[mode]=funding;
   return orders;
  });
 }
 pass('A structural payroll deficit and outstanding military arrears both block air and ground expansion while research work continues');
 for(const pending of [false,true]){
  await checkDrivers('funded',pending?'pending-drone':'owned-bomber',async({g,p,cities,tile},file)=>{
   if(pending)E.applyAction(g,p,{type:'produce',city:cities[0].id,item:'drone'});
   else E.addUnit(g,p.id,'bomber',tile(11,12).id);
   see(g);
   const {obs,orders}=await decide(g,p,file,airOnly);
   assertMission(obs,file);
   assert.deepEqual(orders,[]);
   return orders;
  });
 }
 pass('Owned bombers and queued drones both consume the shared aircraft slot, preventing batch-by-batch fleet inflation');
 {
  const {g,p,cities,enemy,tile,sim}=field();try{
   let obs=E.observation(g,p),rear=obs.legalActions.find(a=>a.city===cities[1].id&&a.item==='drone');assert(rear.hint.airTargets>0,'A rear airport can transfer to the reachable front airport');
   p.visible=p.visible.filter(id=>id!==enemy.tile);assert(E.observation(g,p).legalActions.some(a=>air(a)&&a.hint.airTargets>0),'Remembered war cities may inform production without granting a shot');delete p.knownCities[enemy.id];assert(E.observation(g,p).legalActions.filter(a=>air(a)).every(a=>a.hint.airTargets===0));enemy.hp=1;enemy.walls=0;assert(E.observation(g,p).legalActions.filter(a=>air(a)).every(a=>a.hint.airTargets===0));
   see(g);for(const t of g.map.tiles.filter(t=>t.col>=13&&t.col<=15||t.col>=19&&t.col<=23))t.owner=2;see(g);obs=E.observation(g,p);assert(obs.legalActions.filter(a=>air(a)).every(a=>a.hint.airTargets===0),'Closed neutral airspace blocks operational need');p.relations[2].openBorders=true;assert(E.observation(g,p).legalActions.some(a=>air(a)&&a.hint.airTargets>0));
   pass('Aircraft production requires a visible direct or legal one-transfer mission; unseen targets, isolated bases and closed neutral airspace do not create air demand');
  }catch(e){const m=e.message.split('\n')[0];console.log('FAIL [air-mission-reachability] '+m);failures.push('air-mission-reachability: '+m);}finally{sim.dispose();}
 }
 // Range boundaries derived from the real rules: strike range = carrier-groups baseRange (drone 8, or 24 once spaceStage>0),
 // one transfer = UNITS.drone.rebaseRange. The third city's airport is moved along its row to tiles chosen by measured distance.
 {
  const moveAirport=(g,c,t)=>{const d=c.districts.find(d=>d.item==='airport');const old=g.map.tiles[d.tile];if(old.id===t.id)return;old.district=null;Object.assign(t,{district:{item:'airport',city:c.id,kind:'district'},owner:0,resource:null,improvement:null});d.tile=t.id;};
  const droneTargets=(g,p,c)=>{
   const choice=E.observation(g,p).legalActions.find(a=>a.type==='produce'&&a.city===c.id&&a.item==='drone');
   assert(choice,'Range probes require a legal drone even beyond mission range');
   return choice.hint.airTargets;
  };
  const cases=[];
  for(const kind of ['transfer','direct'])for(const inside of [true,false]){const {g,p,cities,enemy,sim}=field();try{
   const strike=baseRange(g,{type:'drone',owner:p.id}),rebase=R.UNITS.drone.rebaseRange,target=g.map.tiles[enemy.tile],c=cities[2],row=g.map.tiles[c.tile].row;
   // Isolate the airport boundaries from additional transfers via city centers.
   for(const town of g.cities.filter(town=>town.owner===p.id))E.addUnit(g,p.id,'fighter',town.tile);
   const others=cities.slice(0,2).map(o=>g.map.tiles[o.districts.find(d=>d.item==='airport').tile]);
   if(kind==='direct')for(const o of cities.slice(0,2)){const d=o.districts.find(d=>d.item==='airport');g.map.tiles[d.tile].district=null;o.districts=o.districts.filter(x=>x!==d);o.buildings=o.buildings.filter(k=>k!=='airport');}
   const own=c.districts.find(d=>d.item==='airport').tile,ok=t=>!R.isWater(t)&&(!t.district||t.id===own)&&!g.cities.some(o=>o.tile===t.id)&&R.dist(t,g.map.tiles[c.tile],g.map)<=3&&!g.units.some(u=>u.tile===t.id);
   const reach=t=>kind==='direct'?R.dist(t,target,g.map)-strike:Math.min(...others.map(o=>R.dist(t,o,g.map)))-rebase;
   // inside: exactly at the limit (reach 0); outside: one tile beyond (reach 1). Transfer cases also stay beyond direct strike range.
   const spot=g.map.tiles.filter(t=>ok(t)&&reach(t)===(inside?0:1)&&(kind==='direct'||R.dist(t,target,g.map)>strike)).sort((a,b)=>(a.id===own?-1:0)-(b.id===own?-1:0)||a.id-b.id)[0];assert(spot,'boundary tile for '+kind);
   moveAirport(g,c,spot);see(g);const n=droneTargets(g,p,c);cases.push({kind,inside,strike,rebase,tile:spot.id,targetDistance:R.dist(spot,target,g.map),airTargets:n});
   assert(inside?n>0:n===0,`${kind} boundary ${inside?'inside':'outside'}: airTargets=${n}`);
  }catch(e){const m=e.message.split('\n')[0];console.log('FAIL [air-range-boundary] '+m);failures.push('air-range-boundary: '+m);}finally{sim.dispose();}}
  metrics.rangeBoundary=cases;console.log('RANGE-BOUNDARY '+JSON.stringify(cases));
  if(cases.length===4&&!failures.some(f=>f.startsWith('air-range-boundary')))pass('A far rear airport gains a drone mission exactly at the direct strike or one-transfer limit and none one tile beyond it');
 }
 for(const condition of ['peace','no-aluminum','disabled-airports']){
  const {g,p,cities,sim}=field();
  try{
   if(condition==='peace')for(const player of g.players)for(const r of Object.values(player.relations))r.status='peace';
   if(condition==='no-aluminum')p.strategicStock.aluminum=0;
   if(condition==='disabled-airports')for(const c of cities)g.map.tiles[c.districts.find(d=>d.item==='airport').tile].pillaged=true;
   see(g);
   const {obs,orders}=await decide(g,p,R.CIVS[0].file,airOnly);
   if(condition==='peace')assert(obs.legalActions.some(a=>a.item==='drone'&&a.hint.airTargets===0));
   else assert.equal(obs.legalActions.length,0,condition);
   assert.deepEqual(orders,[],condition);
  }finally{sim.dispose();}
 }
 pass('Peace, missing aluminum and pillaged airports cannot trigger a new independent aircraft commitment');
 const infrastructure=a=>a.type==='produce'&&['airport','research'].includes(a.item);
 await checkDrivers('structural','forward-airport',async({g,p,cities},file)=>{
  for(const c of cities){
   const base=c.districts.find(d=>d.item==='airport');
   g.map.tiles[base.tile].district=null;
   c.districts=c.districts.filter(d=>d.item!=='airport');
   c.buildings=c.buildings.filter(k=>k!=='airport');
  }
  see(g);
  const {obs,orders}=await decide(g,p,file,infrastructure);
  const forward=orders.filter(a=>a.item==='airport');
  assert.equal(forward.length,1,file+' reserves just one useful forward-base priority');
  assert(obs.legalActions.some(a=>a.item==='airport'&&a.city===forward[0].city&&a.tile===forward[0].tile&&a.hint.airTargets>0));
  E.applyAction(g,p,forward[0]);
  const next=await decide(g,p,file,infrastructure);
  assert(next.obs.legalActions.some(a=>a.item==='airport'&&a.hint.airTargets>0));
  assert(!next.orders.some(a=>a.item==='airport'));
  return orders;
 });
 pass('All eight drivers reserve one useful forward airport and account for its pending construction instead of repeatedly mobilizing rear airports');
 assert.deepEqual(failures,[],'Scenario failures: '+failures.join('; '));
 console.log('PER-DRIVER '+JSON.stringify(metrics.drivers,null,1));
 const sources=Object.fromEntries(await Promise.all(['src/engine.mjs','src/warfare.mjs','src/peace-terms.mjs','src/military-economy.mjs','src/realtime.mjs','src/carrier-groups.mjs','src/rules.mjs','src/strategic-stock.mjs','src/driver-pool.mjs','sdk/civ.hpp','scripts/air-bases-check.mjs','scripts/air-recruitment-check.mjs'].map(async file=>[file,createHash('sha256').update(await readFile(new URL('../'+file,import.meta.url))).digest('hex')])));
 const historicalReplay={status:'not-run',command:'npm run check:air-recruitment-replay'};
 console.log('Historical replay NOT RUN in deterministic suite. Run '+historicalReplay.command+' separately.');
 await writeFile(report,JSON.stringify({suite:'air-recruitment-deterministic',passed:true,historicalReplay,checks,metrics,sources,gameLaunched:false,activeSaveWritten:false},null,2)+'\n');
}finally{pool.dispose();}
