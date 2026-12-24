import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import {FREE_CITY_OWNER} from '../src/free-city-owner.mjs';
import {civilianMissionActions} from '../src/civilian-missions.mjs';
import {seedNumber} from '../src/world.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';

const turn=(g,u)=>{g.turn++;u.acted=false;u.moves=3;};
const act=(g,p,u)=>civilianMissionActions(g,p,u,{buildable:E.buildable});
{
 const {g,p,q,other,tile}=field();g.settings.playMode='turns';
 const wonderspot=tile(27,3);
 wonderspot.district={kind:'wonder',city:other.id,item:'colosseum'};
 const band=E.addUnit(g,p.id,'rockband',other.tile);
 E.refreshVisibility(g);
 const first=act(g,p,band).find(a=>a.type==='concert');
 assert.deepEqual([first.hint.tourism,first.hint.risk,first.hint.targetPlayer],[250,36,q.id]);
 // The venue can change hands between planning and submitting a concert.
 const sources={...p.tourists.visiting};
 for(const owner of [FREE_CITY_OWNER,q.id]){
   other.owner=owner;g.map.tiles[other.tile].owner=owner;q.alive=owner!==q.id;
   assert(!act(g,p,band).some(a=>a.type==='concert'));
   assert.throws(()=>E.applyAction(g,p,{type:'concert',unit:band.id}),/当前地点/);
   assert.deepEqual(p.tourists.visiting,sources);
 }
 q.alive=true;
 const oldSeed=g.seed;
 for(let i=0;seedNumber([g.seed,'concert',band.id,band.tile,0].join(':'))%100<36;i++)g.seed=oldSeed+i;
 E.applyAction(g,p,{type:'concert',unit:band.id});
 assert.equal(p.tourism,250);
 assert(p.tourists.visiting[q.id]>0);
 assert.equal(p.tourists.visiting[2],undefined);
 const valid={...p.tourists.visiting};
 p.tourists.visiting[FREE_CITY_OWNER]=450/2200;
 assert.deepEqual(E.restore(E.serialize(g)).players[p.id].tourists.visiting,valid);
 delete p.tourists.visiting[FREE_CITY_OWNER];
 p.tourists.visiting[-42]=1;
 assert.throws(()=>E.restore(E.serialize(g)),/Invalid tourism ledger/);
 delete p.tourists.visiting[-42];
 assert.deepEqual(band.concertHistory,[other.tile]);
 turn(g,band);
 assert.throws(()=>E.applyAction(g,p,{type:'concert',unit:band.id}),/当前地点/);
 const restored=E.restore(E.serialize(g)),u=restored.units.find(u=>u.id===band.id);
 assert.deepEqual(u.concertHistory,[other.tile]);
 assert.equal(E.snapshot(restored,q.id).units.find(v=>v.id===u.id)?.concertHistory,undefined);
 band.tile=wonderspot.id;E.refreshVisibility(g);
 const choice=act(g,p,band).find(a=>a.type==='concert');
 assert.deepEqual([choice.hint.tourism,choice.hint.risk,choice.hint.targetPlayer],[675,11,q.id]);
 for(let i=0;seedNumber([g.seed,'concert',band.id,band.tile,1].join(':'))%100>=11;i++)g.seed=oldSeed+'risk'+i;
 E.applyAction(g,p,{type:'concert',unit:band.id});
 assert.equal(p.tourism,925);
 assert(!g.units.some(v=>v.id===band.id),'a retiring band cannot perform a third venue');
 console.log('PASS variable venue, transparent risk, deterministic retirement, private/location-persistent history, no repeat');
}
{
 const {g,p,q,home,tile}=field();g.settings.playMode='turns';
 p.religion='wisdom';q.religion='harvest';
 home.faithPressure={secular:100,0:0,1:100};
 const a=E.addUnit(g,p.id,'apostle',tile(4,3).id),missionary=E.addUnit(g,q.id,'missionary',tile(5,3).id);
 a.religionOwner=p.id;missionary.religionOwner=q.id;
 E.refreshVisibility(g);
 assert.equal(actionSpec('theologicalDuel').group,'religion');
 const choices=E.observation(g,p).legalActions.filter(a=>a.type==='theologicalDuel');
 assert.equal(choices[0].targetUnit,missionary.id);
 assert(!act(g,q,missionary).some(a=>a.type==='theologicalDuel'),'missionary defends only');
 const oldCharges=a.charges,damage=choices[0].hint.expectedDamage,retaliation=choices[0].hint.retaliation;
 assert(damage>0&&retaliation>0);
 E.applyAction(g,p,{type:'theologicalDuel',unit:a.id,targetUnit:missionary.id});
 assert.equal(a.charges,oldCharges);assert.equal(a.hp,100-retaliation);assert.equal(missionary.hp,100-damage);
 assert.equal(p.relations[q.id].status,'peace');
 assert.throws(()=>E.applyAction(g,p,{type:'theologicalDuel',unit:a.id,targetUnit:missionary.id}));
 turn(g,a);missionary.hp=1;
 E.applyAction(g,p,{type:'theologicalDuel',unit:a.id,targetUnit:missionary.id});
 assert(!g.units.some(u=>u.id===missionary.id));
 assert.equal(home.faithPressure[0],85);assert.equal(home.faithPressure[1],15);
 assert.equal(E.restore(E.serialize(g)).players[0].relations[q.id].status,'peace');
 console.log('PASS real peace-time religious duel, exact projected values, movement spent, no charge used, death/pressure/save');
}
