import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {PATRON_SITES,tileYield} from '../src/rules.mjs';
import {SUZERAIN_BONUSES} from '../src/city-states.mjs';
import {neighbors} from '../src/world.mjs';
const start=E.createGame({seed:'PATRON',players:2,size:'small',barbarians:false});
for(const p of start.players)E.applyAction(start,p,{type:'found',unit:start.units.find(u=>u.owner===p.id&&u.type==='settler').id});
const base=E.serialize(start);
for(const [item,spec] of Object.entries(PATRON_SITES)){
 const g=E.restore(base),p=g.players[0],c=g.cities[0],s=g.cityStates.states[0];
 Object.assign(s,{name:spec.state,type:SUZERAIN_BONUSES[spec.state].type,envoys:{0:3},met:[0,1],wars:[]});
 const t=neighbors(g.map,g.map.tiles[c.tile]).find(n=>!g.units.some(u=>u.tile===n.id));
 Object.assign(t,{owner:p.id,territoryCity:c.id,terrain:'grass',hill:false,resource:null,feature:null,improvement:null,river:false});
 const u=E.addUnit(g,0,'builder',t.id);
 E.refreshVisibility(g);
 const action={type:'improve',unit:u.id,item};
 const legal=()=>E.legalActions(g,p,{onlyUnit:u.id}).filter(a=>a.type==='improve').map(a=>a.item);
 assert(legal().includes(item),item);
 assert(legal().includes('farm'),'normal improvement remains available');
 const charges=u.charges,prior=E.housing(g,c);
 s.envoys[1]=3;
 assert(!legal().includes(item));assert.throws(()=>E.applyAction(g,p,action));
 s.envoys[1]=0;s.wars.push(0);assert.throws(()=>E.applyAction(g,p,action));s.wars=[];
 assert.equal(u.charges,charges);
 E.applyAction(g,p,action);
 assert.equal(u.charges,charges-1);assert.equal(t.improvement,item);
 assert.equal(E.housing(g,c)-prior,spec.housing||0);
 s.envoys[1]=5;
 const copy=E.restore(E.serialize(g));
 assert.equal(copy.map.tiles[t.id].improvement,item);
 const extra=neighbors(g.map,t).filter(n=>n.cityId==null&&n.owner!==1);
 for(const n of extra)Object.assign(n,{owner:0,terrain:'grass',feature:null,resource:null,improvement:null});
 p.techs.push('flight');
 const yields=()=>tileYield(t,p,g);
 if(item==='moai'){
   extra[0].terrain='coast';extra[1].improvement='moai';
   assert.equal(yields().culture,3);assert.equal(yields().tourism,3);
 }else if(item==='colossal_head'){
   extra[0].feature='forest';assert.equal(yields().faith,3);assert.equal(yields().tourism,3);
 }else if(item==='cahokia_mound'){
   const before=yields().food;
   for(const tile of extra.slice(0,2))tile.improvement='farm';
   assert.equal(yields().food,before+1);
 }else if(item==='trading_dome'){
   extra[0].resource=extra[1].resource='silk';assert.equal(yields().gold,3);
 }else if(item==='mahavihara'){
   extra[0].district={item:'holy'};assert.equal(yields().science,2);assert.equal(yields().faith,1);
 }else if(item==='alcazar'){
   const guard=E.addUnit(g,0,'warrior',t.id);
   assert(E.unitCombatProfile(g,guard,true).modifiers.some(m=>m.key==='alcazar'&&m.value===4));
   t.pillaged=true;
   assert(!E.unitCombatProfile(g,guard,true).modifiers.some(m=>m.key==='alcazar'));
 }
 t.pillaged=true;assert.equal(E.housing(g,c),prior);
 assert.deepEqual(yields(),tileYield({...t,improvement:null},p,g));
 console.log('PASS',item);
}
