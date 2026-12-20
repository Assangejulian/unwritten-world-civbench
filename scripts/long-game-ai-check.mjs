import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {transferCityTerritory} from '../src/territory.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
const pool=new NativeDriverPool(),checks=[],pass=name=>{checks.push(name);console.log('PASS '+name);};
function field(){const g=E.createGame({players:2,size:'small',naturalWondersEnabled:false,climateEnabled:false,seed:'LONG-GAME-REGRESSION',barbarians:false}),p=g.players[0],q=g.players[1];g.units=[];for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,resource:null,owner:null,cityId:null,territoryCity:null,district:null,improvement:null,fort:null,camp:false,ruin:false});for(const v of g.players)Object.assign(v,{manual:true,gold:1000,techs:['masonry','writing'],civics:['code','mysticism','empire'],met:[1-v.id]});const tile=(x,y)=>g.map.tiles[y*g.map.width+x];for(const x of [9,12,13,17,21])tile(x,12).terrain='desert';for(const x of [10,14,18,22]){const c=E.foundCity(g,p,E.addUnit(g,0,'settler',tile(x,12).id));c.population=4;}E.foundCity(g,q,E.addUnit(g,1,'settler',tile(45,25).id));g.units=[];E.refreshVisibility(g);return {g,p,q,cities:g.cities.filter(c=>c.owner===0),tile,sim:new RealtimeSimulation(g)};}
async function decide(g,p,civ,filter=()=>true){p.driver.file=civ.file;const obs=E.observation(g,p);obs.legalActions=obs.legalActions.filter(a=>a.type==='produce'&&filter(a));return (await pool.execute(p,obs)).orders;}
function project(g,p,c,item){const op=E.productionOptions(g,p,c).find(o=>o.item===item);assert(op);E.applyAction(g,p,{type:'produce',city:c.id,item,tile:op.tile});return c.production;}
try{
if(process.argv.includes('--replay')){
 try{
 const captured=E.restore(await readFile(new URL('../output/full-game-baseline/parallel-wonder-input.json',import.meta.url),'utf8')),p=captured.players[4],duplicates=captured.cities.filter(c=>c.owner===p.id&&c.production?.item==='pyramids');assert.equal(duplicates.length,3);assert.equal(captured.wonders.pyramids.owner,p.id);const orders=await decide(captured,p,R.CIVS[4]);assert(duplicates.every(c=>orders.some(a=>a.city===c.id)));pass('The actual twelve-nation period-120 observation replans all three obsolete Athenian copies of an already completed national wonder');

 }catch(e){
   if(e.code!=='ENOENT')throw e;
   console.error('NOT RUN: missing replay input',e.path);
   process.exitCode=2;
 }
}else{
 await mkdir(new URL('../output/',import.meta.url),{recursive:true});
 for(const civ of R.CIVS){const {g,p,sim}=field();try{const orders=await decide(g,p,civ,a=>a.hint.kind==='wonder');assert(orders.length>0);const names=orders.map(a=>a.item);assert.equal(new Set(names).size,names.length,civ.file+' reserves one city per national wonder');for(const a of orders)E.applyAction(g,p,a);}finally{sim.dispose();}}
 pass('All eight actual drivers reserve each unique wonder once across a response');
 for(const civ of R.CIVS){const {g,p,cities,sim}=field();try{project(g,p,cities[0],'pyramids');const orders=await decide(g,p,civ,a=>a.item==='pyramids');assert.equal(orders.length,0,civ.file+' counts an existing national wonder commitment');}finally{sim.dispose();}}
 pass('An existing pending wonder blocks duplicate national recruitment without affecting competitors');
 for(const civ of R.CIVS){const {g,p,cities,sim}=field();try{// Capture legal orders independently, then reconstruct the pre-reservation save.
  const legacy=cities.slice(0,3).map(c=>{
    const order=project(g,p,c,'pyramids');
    c.production=null;
    return order;
  });
  cities[0].production=legacy[0];
  assert(!E.productionOptions(g,p,cities[1]).some(o=>o.item==='pyramids'));
  legacy.forEach((w,i)=>{w.progress=w.cost*[.8,.3,.2][i];cities[i].production=w;});
  const keeper=structuredClone(cities[0].production),old=cities[1].production.progress;const orders=await decide(g,p,civ);assert(!orders.some(a=>a.city===cities[0].id));assert(orders.some(a=>a.city===cities[1].id));assert(orders.some(a=>a.city===cities[2].id));assert(!orders.some(a=>a.item==='pyramids'));for(const a of orders)E.applyAction(g,p,a);assert.deepEqual(cities[0].production,keeper);if(g.settings.civ6Rules)assert.equal(E.shelvedProgress(cities[1],'pyramids',legacy[1].tile),old);else assert.equal(cities[1].production.progress,old*.5);}finally{sim.dispose();}}
 pass('Legacy duplicate wonder queues keep the closest completion and replan surplus cities with the current progress retention rules');
 {const {g,p,cities,sim}=field();try{const w=project(g,p,cities[0],'pyramids');w.progress=40;g.wonders.pyramids={item:'pyramids',owner:1,city:g.cities.at(-1).id,tile:g.cities.at(-1).tile};const orders=await decide(g,p,R.CIVS[0]);assert(orders.some(a=>a.city===cities[0].id));assert.equal(cities[0].production.progress,40,'An observation does not cancel human construction');const action=orders.find(a=>a.city===cities[0].id);E.applyAction(g,p,action);if(g.settings.civ6Rules)assert.equal(E.shelvedProgress(cities[0],'pyramids',w.tile),40);else assert.equal(cities[0].production.progress,20);}finally{sim.dispose();}}
 pass('A publicly completed rival wonder permits native replanning but observation leaves manual production untouched');
 for(const item of ['campus','pyramids']){const {g,p,q,cities,tile,sim}=field();try{const [original,builder]=cities,target=tile(12,12);target.owner=0;target.territoryCity=original.id;E.applyAction(g,p,{type:'produce',city:builder.id,item,tile:target.id});builder.production.progress=builder.production.cost;E.finishTurn(g,{actions:false});assert.equal(target.district.city,builder.id);assert.equal(target.territoryCity,builder.id);E.refreshVisibility(g);assert.equal(E.serialize(E.restore(E.serialize(g))),E.serialize(g));transferCityTerritory(g,original,1);assert.equal(target.owner,0);builder.owner=q.id;transferCityTerritory(g,builder,1);assert.equal(target.owner,1);}finally{sim.dispose();}}
 pass('Real district and wonder completion binds its construction city immediately, restores identically and transfers with the correct city');
 {const {g,p,q,cities,tile,sim}=field();try{const c=cities[0],target=tile(9,12);target.owner=null;target.territoryCity=null;target.resource='wheat';c.culture=10000;const u=E.addUnit(g,q.id,'spearman',target.id);E.finishTurn(g,{actions:false});assert.equal(target.owner,p.id);assert.equal(u.borderExitOwner,p.id);E.refreshVisibility(g);assert.equal(E.serialize(E.restore(E.serialize(g))),E.serialize(g));}finally{sim.dispose();}}
 pass('Cultural annexation grants neutral troops withdrawal permission immediately and restores identically');
 {const {g,p,q,tile,sim}=field();try{const target=tile(31,12),u=E.addUnit(g,q.id,'spearman',target.id);E.foundCity(g,p,E.addUnit(g,p.id,'settler',tile(32,12).id));assert.equal(target.owner,p.id);assert.equal(u.borderExitOwner,p.id);}finally{sim.dispose();}}
 pass('Founding a city around neutral troops grants the same withdrawal permission');
 await writeFile(new URL('../output/long-game-ai-checks.json',import.meta.url),JSON.stringify({passed:true,checks,activeSaveWritten:false,gameLaunched:false},null,2)+'\n');
}
}finally{pool.dispose();}
