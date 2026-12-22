// Exercise the public orders in memory, including witnessed incidents and native planning.
import assert from 'node:assert/strict';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import * as C from '../src/court.mjs';
import {updateFollowers} from '../src/religion.mjs';
import {initializeCyber,cyberTurn} from '../src/cyber.mjs';
import {espionageTurn} from '../src/espionage.mjs';
import {PLAYER_ACTIONS} from '../src/environment/catalog.mjs';

const request=(q,item)=>({type:'requestPromise',item,player:q.id});
const options=(g,p)=>C.courtActions(g,p).filter(a=>a.type==='requestPromise').map(a=>a.item);
function sign(g,p,q,item){
 const order=request(q,item);
 assert(options(g,p).includes(item));
 assert(C.courtView(g,p.id).requests.some(o=>o.player===q.id&&o.item===item));
 E.applyAction(g,p,order);
 const offer=g.court.offers.at(-1).id;
 E.applyAction(g,q,{type:'acceptCourt',offer});
 assert(C.promised(g,q,p.id,item));
 assert.throws(()=>E.applyAction(g,q,{type:'acceptCourt',offer}));
 assert.throws(()=>E.applyAction(g,p,order));
}
assert.deepEqual(PLAYER_ACTIONS.find(x=>x.type==='requestPromise').fields,['player','item']);
{
 const {g,p,q,z}=field();
 for(const item of ['withdrawal','settlement','conversion','intrusion','__proto__','toString','other']){
  assert.throws(()=>E.applyAction(g,p,request(q,item)));
  assert.throws(()=>E.applyAction(g,p,request(p,item)));
 }
 p.relations[q.id].convertedByTurn=g.turn;
 assert(E.legalActions(g,p).some(a=>a.type==='requestPromise'&&a.item==='conversion'&&a.player===q.id));
 sign(g,p,q,'conversion');
 const saved=E.restore(E.serialize(g));
 assert.equal(C.courtView(saved,q.id).pledges.length,1);
 assert.equal(C.courtView(saved,z.id).pledges.length,0);
 assert.equal(C.courtView(saved,z.id).offers.length,0);
 assert(!options(saved,saved.players[p.id]).includes('conversion'));
 saved.court.pledges.push({...saved.court.pledges[0]});
 assert.throws(()=>C.initializeCourt(saved));
 g.turn+=30;C.courtTurn(g,E.event);
 assert.equal(g.court.pledges.length,0);
 assert.equal(p.relations[q.id].grievances,0);
 assert.equal(options(g,p).length,0);
 assert.equal(g.events.filter(e=>e.text.includes('履行了')).length,1);
 assert(!E.snapshot(g,z.id).events.some(e=>e.text.includes('履行了')));
}
{
 const {g,p,q,tile}=field();
 const army=[2,3,4].map(y=>E.addUnit(g,q.id,'warrior',tile(5,y).id));
 E.refreshVisibility(g);
 assert.deepEqual(options(g,p),['withdrawal']);
 p.visible=p.visible.filter(t=>t!==army[0].tile);
 assert.deepEqual(options(g,p),[]);
 E.refreshVisibility(g);
 g.map.tiles[army[0].tile].owner=q.id;
 assert.deepEqual(options(g,p),[]);
 g.map.tiles[army[0].tile].owner=null;
 sign(g,p,q,'withdrawal');
 g.turn+=2;C.courtTurn(g,E.event);
 assert.equal(p.relations[q.id].grievances,0);
 q.manual=false;
 const preview={legalActions:[{type:'move',unit:army[0].id,tile:tile(5,1).id},{type:'move',unit:army[0].id,tile:tile(9,1).id}]};
 assert.equal(C.honorPromises(g,q,preview).legalActions.length,1);
 q.manual=true;
 g.turn++;C.courtTurn(g,E.event);C.courtTurn(g,E.event);
 assert.equal(p.relations[q.id].grievances,25);
 assert.equal(q.relations[p.id].grievances,0);
 assert.equal(g.court.pledges.length,0);
}
{
 const {g,p,q,tile}=field();
 const settle=(x,y)=>{
  const unit=E.addUnit(g,q.id,'settler',tile(x,y).id);
  E.applyAction(g,q,{type:'found',unit:unit.id});
 };
 settle(9,3);
 assert.deepEqual(options(g,p),[]);
 E.addUnit(g,p.id,'scout',tile(4,6).id);
 settle(4,7);
 sign(g,p,q,'settlement');
 E.addUnit(g,p.id,'scout',tile(1,6).id);
 settle(0,7);
 assert.equal(p.relations[q.id].grievances,25);
 assert.equal(g.court.pledges.length,0);
}
{
 const {g,p,q,z,tile,home}=field();
 z.religion='wisdom';q.religion='harvest';
 const convert=(x,y,faith=q.id)=>{
  const unit=E.addUnit(g,q.id,'missionary',tile(x,y).id);
  unit.religionOwner=faith;
  E.refreshVisibility(g);
  E.applyAction(g,q,{type:'spread',unit:unit.id,targetCity:home.id});
 };
 home.faithPressure={secular:1000};convert(4,3);
 assert.equal(p.relations[q.id].convertedByTurn,undefined);
 home.faithPressure={secular:60};convert(2,3,z.id);
 assert.equal(home.religion,z.id);
 assert.equal(p.relations[q.id].convertedByTurn,g.turn);
 assert.equal(p.relations[z.id].convertedByTurn,undefined);
 sign(g,p,q,'conversion');
 home.faithPressure={secular:60,[q.id]:100};updateFollowers(g,home);
 assert(C.promised(g,q,p.id,'conversion'));
 home.faithPressure={secular:1000};updateFollowers(g,home);
 convert(3,2);
 assert.equal(home.religion,null);
 assert.equal(p.relations[q.id].grievances,25);
}
{
 const {g,p,q,home}=field();
 const cyber=seed=>{
  const sys=initializeCyber(g);
  sys.rng=seed;
  sys.ops=[{id:sys.nextId++,owner:q.id,target:p.id,op:'sigint',city:null,readyAt:0}];
  cyberTurn(g,{event:E.event});
 };
 // Both seeds fail. Only 1850 identifies the attacker.
 cyber(1844);assert.deepEqual(options(g,p),[]);
 g.espionage.rng=1850;
 g.espionage.agents.push({id:1,owner:q.id,targetOwner:p.id,mission:'unrest',status:'mission',city:home.id,readyAt:0,level:0,successes:0});
 espionageTurn(g,E.event);
 assert.equal(g.espionage.agents[0].status,'captured');
 sign(g,p,q,'intrusion');
 cyber(1844);assert(C.promised(g,q,p.id,'intrusion'));
 cyber(1850);assert.equal(p.relations[q.id].grievances,40);
 cyber(1850);assert.equal(p.relations[q.id].grievances,55);
}
{
 const {g,p,q}=field();
 p.relations[q.id].intrusionTurn=g.turn;
 q.manual=false;q.attitudes={[p.id]:{opinion:60}};
 E.applyAction(g,p,request(q,'intrusion'));
 assert(C.promised(g,q,p.id,'intrusion'));
 q.manual=true;
 p.relations[q.id].status=q.relations[p.id].status='war';
 C.courtTurn(g,E.event);
 assert.equal(g.court.pledges.length,0);
 assert.equal(p.relations[q.id].grievances,0);
}
{
 const {g,p,q}=field();
 delete g.court.pledges;
 p.relations[q.id].intrusionTurn=g.turn;
 const legacy=E.restore(E.serialize(g));
 assert.deepEqual(options(legacy,legacy.players[p.id]),[]);
 assert.throws(()=>E.applyAction(legacy,legacy.players[p.id],request(q,'intrusion')));
}
console.log('PASS promises: evidence, pressure, conversion attribution, settlement, cyber tracing, spies, enforcement, visibility, planning, expiry and legacy saves');
