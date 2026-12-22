import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as W from '../src/warfare.mjs';
import {neighbors} from '../src/world.mjs';
import {TECHS} from '../src/rules.mjs';

const base=E.createGame({seed:'PATRON',players:3,size:'small',barbarians:false});
for(const p of base.players){
 E.applyAction(base,p,{type:'found',unit:base.units.find(u=>u.owner===p.id&&u.type==='settler').id});
 p.met=base.players.filter(o=>o!==p).map(o=>o.id);
}
const saved=E.serialize(base);
const causes=g=>W.warCauses(g,g.players[0],g.players[1]).map(c=>c.kind);
const order=warKind=>({type:'war',player:1,warKind});
const declare=(g,kind,cost)=>{
 const p=g.players[0];
 assert(causes(g).includes(kind));
 assert.equal(E.snapshot(g,0).diplomacy.warCauses[1].find(o=>o.kind===kind)?.grievances,cost);
 assert(E.legalActions(g,p).some(a=>a.type==='war'&&a.player===1&&a.warKind===kind));
 E.applyAction(g,p,order(kind));
 assert.equal(W.grievanceBalance(g,1,0),cost);
 assert.deepEqual(causes(g),[]);
 assert.equal(g.players[1].relations[0].warKind,kind);
};
{
 const g=E.restore(saved),p=g.players[0],[s,t]=g.cityStates.states;
 for(const v of [s,t])Object.assign(v,{met:[0,1],envoys:{0:3},wars:[]});
 assert.deepEqual(causes(g),[]);
 assert.throws(()=>E.applyAction(g,p,order('protectorate')));
 s.wars=[1];p.relations[1].truceUntil=W.timeOf(g)+1;
 assert.deepEqual(causes(g),[]);
 delete p.relations[1].truceUntil;
 s.envoys[2]=3;
 assert.throws(()=>E.applyAction(g,p,order('protectorate')));
 s.envoys[2]=2;
 const practice=E.restore(E.serialize(g)),commander=practice.players[0];
 commander.manual=true;
 const plots=neighbors(practice.map,practice.map.tiles[s.tile]);
 const a=plots[0],b=neighbors(practice.map,a).find(n=>plots.includes(n));
 for(const v of [a,b])Object.assign(v,{terrain:'grass',feature:null,hill:false});
 const attacker=E.addUnit(practice,0,'warrior',a.id),enemy=E.addUnit(practice,1,'warrior',b.id);
 E.refreshVisibility(practice);
 const preview=E.legalActions(practice,commander,{includeNeutralAttacks:true,pathsForUnit:attacker.id}).find(o=>o.declareAgainst===1&&o.unit===attacker.id&&o.targetUnit===enemy.id);
 assert(preview?.hint.attackModifiers.some(m=>m.key==='protectorate'&&m.value===3));
 assert.equal(commander.relations[1].status,'peace');
 E.applyAction(practice,commander,order('protectorate'));
 assert.deepEqual(E.legalActions(practice,commander).find(o=>o.type==='attack'&&o.unit===attacker.id&&o.targetUnit===enemy.id).hint.attackModifiers,preview.hint.attackModifiers);
 declare(g,'protectorate',0);
 const h=E.restore(E.serialize(g)),[active,other]=h.cityStates.states;
 const bonus=(v,viewer)=>W.protectorateBonus(h,h.players[0],1,h.map.tiles[v.tile],viewer);
 assert.equal(bonus(active),3);
 assert.equal(bonus(active,2),0);
 assert(other.wars.includes(1));
 assert.equal(bonus(other),0);
 active.envoys[2]=3;
 assert.equal(bonus(active),0);
 h.diplomacy.wars[0].protectedStates=[-55];
 assert.throws(()=>E.restore(E.serialize(h)),/protectorate/);
}
{
 const g=E.restore(saved),p=g.players[0];
 p.relations[1].convertedByTurn=1;
 assert(!causes(g).includes('holy'));
 p.civics.push('theology');
 g.turn=31;
 assert.throws(()=>E.applyAction(g,p,order('holy')));
 g.turn=30;
 declare(g,'holy',18);
 assert.equal(E.restore(E.serialize(g)).players[0].relations[1].convertedByTurn,1);
}
{
 const g=E.restore(saved),p=g.players[0];
 p.techs=Object.keys(TECHS).filter(k=>TECHS[k].era<=2);
 assert(!causes(g).includes('colonial'));
 p.techs=Object.keys(TECHS).filter(k=>TECHS[k].era<=3);
 declare(g,'colonial',18);
}
{
 const g=E.restore(saved),p=g.players[0],city=g.cities[1];
 p.civics.push('nationalism');p.knownCities={};
 const [a,b]=neighbors(g.map,g.map.tiles[city.tile]);
 const own=g.cities[0];g.cities=g.cities.filter(c=>c.owner!==p.id);
 g.cities.push({...own,id:4001,tile:a.id},{...own,id:4002,tile:b.id});
 assert(!causes(g).includes('territorial'));
 p.knownCities[city.id]={tile:city.tile,owner:1};
 assert(causes(g).includes('territorial'));
 g.cities.pop();
 assert(!causes(g).includes('territorial'));
}
{
 const g=E.restore(saved),p=g.players[0],c=g.cities[1];
 c.originalOwner=0;
 p.visible=p.visible.filter(t=>t!==c.tile);
 assert(!causes(g).includes('liberation'));
 p.visible.push(c.tile);
 declare(g,'liberation',0);
 W.cityAttacked(g,0,c,E.event);
 assert.equal(g.diplomacy.agendas.length,0);
 assert.equal(W.grievanceBalance(g,1,0),0);
}
{
 const g=E.restore(saved),[p,q,witness]=g.players;
 W.beginWar(g,q,p,E.event);
 const city={...g.cities[1],isCapital:false};
 W.cityAttacked(g,0,city,E.event);
 assert.equal(W.grievanceBalance(g,0,1),10);
 W.cityAttacked(g,0,city,E.event);
 assert.equal(g.diplomacy.agendas.length,0);
 W.cityAttacked(g,0,{...city,id:601},E.event);
 assert.equal(q.relations[0].grievances,25);
 assert.equal(witness.relations[0].grievances,25);
 assert.equal(g.diplomacy.agendas.length,1);
}
{
 const g=E.restore(saved),[p,q,witness]=g.players;
 witness.met=[0];
 W.beginWar(g,q,p,E.event);
 W.cityAttacked(g,0,g.cities[1],E.event);
 assert.equal(q.relations[0].grievances,25);
 assert.equal(witness.relations[0].grievances,0);
 assert.equal(E.snapshot(g,2).diplomacy.agendas.length,0);
}
for(const points of [29,30]){
 const g=E.restore(saved),[p,q,z]=g.players;
 for(const r of [p.relations[1],q.relations[0]])Object.assign(r,{status:'alliance',allianceType:'research',alliancePoints:points});
 E.applyAction(g,p,{type:'endAlliance',player:1});
 assert.throws(()=>W.beginWar(g,p,q,E.event));
 g.turn+=5;
 W.beginWar(g,p,q,E.event);
 assert.equal(g.diplomacy.agendas[0]?.reason,points>=30?'betrayal':undefined);
 W.cityAttacked(g,0,g.cities[1],E.event);
 W.cityAttacked(g,0,g.cities[1],E.event,{nuclear:true});
 assert.equal(g.diplomacy.agendas.length,1);
 const a=g.diplomacy.agendas[0];
 assert.equal(a.reason,'nuclear');
 E.applyAction(g,z,{type:'voteAid',agenda:a.id,choice:'aid'});
 g.turn=a.endsAt/20;W.diplomacyTurn(g,E.event);
 assert.equal(a.emergency.status,'active');
}
{
 const g=E.restore(saved),[p,q,z]=g.players,s=g.cityStates.states[0];
 for(const player of g.players)player.manual=true;
 Object.assign(s,{met:[0,1,2],envoys:{1:4},wars:[0],hp:1});
 const spot=neighbors(g.map,g.map.tiles[s.tile]).find(t=>!['ocean','coast','mountain'].includes(t.terrain));
 const u=E.addUnit(g,p.id,'tank',spot.id);
 E.refreshVisibility(g);
 E.applyAction(g,p,{type:'attackCityState',state:s.id,unit:u.id});
 assert.equal(s.capturedBy,p.id);
 const a=g.diplomacy.agendas[0];
 assert.equal(a.reason,'stateLiberation');
 assert.equal(a.defender,q.id);
 E.applyAction(g,p,{type:'keepCity',city:a.city});
 E.applyAction(g,z,{type:'voteAid',agenda:a.id,choice:'aid'});
 g.turn=a.endsAt/20;W.diplomacyTurn(g,E.event);
 assert.equal(a.emergency.status,'active');
 const restored=E.restore(E.serialize(g)),mission=restored.diplomacy.agendas[0];
 const occupied=restored.cities.find(c=>c.id===a.city);
 occupied.owner=q.id;
 restored.turn=mission.emergency.deadline/20;
 W.diplomacyTurn(restored,E.event);
 assert.equal(mission.emergency.status,'failed','Even the former suzerain must grant independence');
 const favor=z.diplomaticFavor;
 E.applyAction(g,p,{type:'liberateCityState',state:s.id});
 g.turn++;
 W.diplomacyTurn(g,E.event);
 assert.equal(a.emergency.status,'succeeded');
 assert.equal(z.diplomaticFavor,favor+30);
 W.diplomacyTurn(g,E.event);
 assert.equal(z.diplomaticFavor,favor+30);
 E.restore(E.serialize(g));
}
console.log('PASS: alliance thresholds, nuclear escalation, state independence and one-time aid rewards.');
console.log('PASS: war eligibility, fog, ties, stale commands, protected targets, grievances and restore.');
