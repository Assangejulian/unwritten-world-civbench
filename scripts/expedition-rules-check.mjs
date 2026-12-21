import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {generateMap,neighbors,indexMap,populateLandforms} from '../src/world.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {settleClimate} from '../src/climate.mjs';
import {orderedForSupply,settleUnitMaintenance,checkSupplyOrder} from '../src/strategic-stock.mjs';
const game=()=>E.createGame({seed:'OASIS-18',size:'small',players:2,playMode:'turns',autosaveEnabled:false,barbarians:false});
const ok=(name,detail='')=>console.log('PASS',name,detail);
{
 // Uniform shallow water isolates the roll from resources and terrain.
 // A raw hash of decimal IDs used to place entire rows of identical reefs.
 const width=80,height=30,tiles=Array.from({length:width*height},(_,id)=>{
  const row=Math.floor(id/width),col=id%width;
  return {id,row,col,q:col-Math.floor(row/2),r:row,terrain:'coast'};
 });
 populateLandforms(indexMap({seed:'CAPE-WIND',width,height,wrapX:true,tiles,starts:[]}));
 const reefs=tiles.filter(t=>t.feature==='reef');
 const pairs=reefs.filter(t=>t.col&&tiles[t.id-1].feature==='reef');
 assert(reefs.length>0&&pairs.length<reefs.length*.25,'strong correlation between adjacent landform rolls');
 ok('reef distribution on a uniform shelf',{reefs:reefs.length,pairs:pairs.length});
}
{
 const types=['oasis','reef','geothermal'],num=Object.fromEntries(types.map(k=>[k,0]));
 for(let i=0;i<8;i++){
  const args=['TEPHRA-'+i,74,46,4,'pangaea',i%2===0];
  const a=generateMap(...args),b=generateMap(...args,{deferLandforms:true});
  assert.deepEqual(a,generateMap(...args));assert.deepEqual(a.starts,b.starts);
  for(const t of a.tiles){
   assert.equal(t.resource,b.tiles[t.id].resource);
   if(!types.includes(t.feature))continue;
   assert(!t.hill&&!t.resource&&!t.camp&&!t.ruin);
   assert(a.starts.every(s=>R.dist(t,a.tiles[s],a)>3));
   if(t.feature==='reef')assert(t.terrain==='coast');
   if(t.feature==='oasis')assert(t.terrain==='desert'&&!t.river);
   if(t.feature==='geothermal')assert(neighbors(a,t).some(n=>n.terrain==='mountain'));
   num[t.feature]++;
  }
 }
 assert(Object.values(num).every(n=>n>0));
 const g=game();assert(g.map.tiles.every(t=>!t.naturalWonder||!types.includes(t.feature)));
 const y=(feature,terrain)=>R.tileYield({feature,terrain});
 assert.equal(y('oasis','desert').food,3);assert.equal(y('reef','coast').production,1);assert.equal(y('geothermal','plains').science,1);
 ok('8 seeds, same starts and deposits, no crowding landmarks or first rings',num);
}
{
 const g=game(),p=g.players[0],q=g.players[1];g.units=[];
 const grass=id=>Object.assign(g.map.tiles[id],{terrain:'grass',feature:null,hill:false,naturalWonder:null,resource:null,cityState:null,cityStateTerritory:null});
 const center=grass(1540),adj=grass(neighbors(g.map,center)[0].id);
 const target=E.foundCity(g,q,E.addUnit(g,q.id,'settler',center.id));
 const press=E.addUnit(g,p.id,'journalist',adj.id);
 E.refreshVisibility(g);
 const action=playerTasks(g,p.id).tasks.flatMap(t=>t.actions||[]).find(a=>a.action?.type==='report');
 assert.equal(action.label,'采访报道');assert.equal(action.action.targetCity,target.id);
 E.applyAction(g,p,action.action);assert.equal(press.charges,1);
 assert(!E.observation(g,p).legalActions.some(a=>a.type==='report'&&a.unit===press.id));
 ok('report task, charge and duplicate prevention');
}
{
 const g=game(),p=g.players[0];g.units=[];p.civics.push('nationalism','mobilization');
 const water=id=>Object.assign(g.map.tiles[id],{terrain:'coast',feature:null,naturalWonder:null,resource:null,owner:0});
 const a=water(1700),b=water(neighbors(g.map,a)[0].id);
 const ship=E.addUnit(g,0,'galley',a.id);
 for(const label of ['整编为舰队','整编为无敌舰队']){
   E.addUnit(g,0,'galley',b.id);E.refreshVisibility(g);
   const task=playerTasks(g,0).tasks.find(t=>t.unit===ship.id)?.actions.find(a=>a.action?.type==='mergeCorps');
   assert.equal(task?.label,label);E.applyAction(g,p,task.action);
   ship.acted=false;ship.moves=3;
 }
 assert.equal(ship.formation,'army');ok('naval task names, fleet to armada');
}
{
 const g=game(),p=g.players[0];g.units=[];
 const oil=E.addUnit(g,0,'tank',100),coal=E.addUnit(g,0,'ironclad',102);
 g.turn++;settleClimate(g);assert.equal(g.climate.accounts[0].sources.units,.5);
 delete g.settings.unitEmissions;g.turn++;settleClimate(g);assert.equal(g.climate.accounts[0].sources.units,.25);
 const elite=E.addUnit(g,0,'tank',101);elite.level=3;elite.xp=99;
 const front=E.addUnit(g,0,'tank',103);g.map.tiles[oil.tile].owner=g.map.tiles[elite.tile].owner=0;
 g.map.tiles[front.tile].owner=1;
 for(const [policy,first] of [['oldest',oil],['veterans',elite],['front',front],['auto',oil]]){
   p.supplyOrder=policy;
   assert.equal(orderedForSupply(g,p).find(u=>u.type==='tank'),first);
   p.strategicStock={oil:1,coal:1};settleUnitMaintenance(g,p);
   assert(!first.supplyShortage&&!coal.supplyShortage);
   assert.equal(g.units.filter(u=>u.supplyShortage).length,2);
 }
 p.aiState={ops:[{state:'march',members:[elite.id]}]};assert.equal(orderedForSupply(g,p)[0].id,elite.id);
 assert.throws(()=>checkSupplyOrder(g,'spoof'));
 ok('coal/oil, legacy oil, national supply policy, expedition priority');
}
{
 const g=game(),p=g.players[0];p.supplyOrder='front';
 const copy=E.restore(E.serialize(g));assert.equal(copy.players[0].supplyOrder,'front');
 assert.equal(E.observation(copy,copy.players[0]).player.strategicStock.order,'front');
 assert.equal(E.snapshot(copy,0).players[0].strategicStock.order,'front');
 assert.equal(E.snapshot(copy,1).players[0].strategicStock?.order,undefined);
 p.supplyOrder='spoof';assert.throws(()=>E.restore(E.serialize(g)));delete p.supplyOrder;
 const v=E.addUnit(g,1,'spearman',g.map.starts[1]),foot=g.units.find(u=>u.owner===0&&u.type==='warrior');
 assert(E.unitCombatProfile(g,foot,false,v).modifiers.some(m=>m.key==='infantryCounter'&&m.value===5));
 for(const raw of [0,15,24,32,52,74]){
   const delta=R.strengthAdjustment([{key:'experience',value:raw},{key:'hill',value:3},{key:'wounded',value:-3}]);
   assert(raw<=24?delta===0:raw+delta<32);
   console.log('STACK',raw,raw+delta);
 }
 assert.equal(R.aheadFactor(g,470,0),8);
 for(const k of ['researchCeiling','combinedArms','supplyOrder','unitEmissions'])delete g.settings[k];
 const old=E.restore(E.serialize(g));assert.equal(R.aheadFactor(old,470,0),1+7**1.5);
 assert(!E.unitCombatProfile(g,foot,false,v).modifiers.some(m=>m.key==='infantryCounter'));
 ok('versioned balance, hidden policies and unversioned old game');
}
