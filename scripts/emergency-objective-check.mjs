import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as W from '../src/warfare.mjs';
import {projectSeat,readSection} from '../src/environment/projection.mjs';
import {neighbors} from '../src/world.mjs';
import {field} from './imperial-fixture.mjs';

function started({capture=false,choice='join',ordinary=false}={}){
  const f=field(),{g,p,q,z,tile,other}=f;
  const city=ordinary?E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(24,5).id)):other;
  W.beginWar(g,p,q,E.event);
  const center=g.map.tiles[city.tile],at=neighbors(g.map,center);
  const unit=E.addUnit(g,p.id,'tank',at[0].id);
  if(capture){city.hp=1;city.walls=0;}
  E.refreshVisibility(g);
  const strike=E.legalActions(g,p).find(a=>a.unit===unit.id&&a.type==='attack'&&a.targetCity===city.id);
  assert.ok(strike);E.applyAction(g,p,strike);
  if(capture){assert.equal(city.owner,p.id);E.applyAction(g,p,{type:'keepCity',city:city.id});}
  const agenda=g.diplomacy.agendas[0];assert.equal(agenda.city,city.id);
  const balance=z.gold,receiver=q.gold;
  assert.ok(E.legalActions(g,z).some(a=>a.type==='voteAid'&&a.agenda===agenda.id&&a.choice===choice));
  E.applyAction(g,z,{type:'voteAid',agenda:agenda.id,choice});
  assert.throws(()=>E.applyAction(g,z,{type:'voteAid',agenda:agenda.id,choice}),/选择不可用/);
  g.turn=agenda.endsAt/20;W.diplomacyTurn(g,E.event);
  assert.equal(agenda.status,'resolved');assert.equal(agenda.emergency.status,'active');
  if(choice==='aid'){assert.equal(z.gold,balance-agenda.votes[z.id].deliveredGold);assert.equal(q.gold,receiver+agenda.votes[z.id].deliveredGold);}
  return {...f,city,agenda,at};
}

{
  const {g,p,q,z,city,agenda}=started({choice:'aid'});
  assert.equal(agenda.emergency.recapture,false);
  assert.equal(agenda.emergency.points[z.id],Math.floor(agenda.votes[z.id].deliveredGold/15));
  const map=readSection(projectSeat(g,z.id),'diplomacy').value;
  assert.equal(map.agendas[0].emergency.status,'active');assert.ok(map.agendas[0].votes[z.id]);
  const defenderMap=readSection(projectSeat(g,q.id),'diplomacy').value;
  assert.equal(defenderMap.agendas[0].votes[z.id],undefined);
  const formerlyKnown=z.met;z.met=[q.id];assert.equal(readSection(projectSeat(g,z.id),'diplomacy').value.agendas.length,0);z.met=formerlyKnown;
  const corrupted=JSON.parse(E.serialize(g));corrupted.diplomacy.agendas[0].emergency.points[z.id]=999;assert.throws(()=>E.restore(JSON.stringify(corrupted)),/Invalid diplomatic agenda/);
  const restored=E.restore(E.serialize(g));assert.deepEqual(restored.diplomacy.agendas[0].emergency,agenda.emergency);
  const old=JSON.parse(E.serialize(g));delete old.diplomacy.agendas[0].emergency;assert.equal(E.restore(JSON.stringify(old)).diplomacy.agendas[0].emergency,undefined);
  const favor=z.diplomaticFavor;
  g.turn=agenda.emergency.deadline/20;W.diplomacyTurn(g,E.event);W.diplomacyTurn(g,E.event);
  assert.equal(agenda.emergency.status,'succeeded');assert.deepEqual(agenda.emergency.winners,[z.id]);assert.equal(z.diplomaticFavor,favor+30);assert.equal(city.owner,q.id);
  console.log('Voting and funded aid, scoped API, legacy/active save and exactly-once reward passed.');
}
{
  const {g,p,q,z,city,agenda,at}=started({capture:true});
  assert.equal(agenda.emergency.recapture,true);
  assert.equal(z.relations[p.id].status,'war');
  const e=agenda.emergency,help=E.addUnit(g,z.id,'tank',at[1].id);
  g.turn++;W.diplomacyTurn(g,E.event);W.diplomacyTurn(g,E.event);assert.equal(e.points[z.id],1);
  city.hp=1;city.walls=0;z.manual=false;E.refreshVisibility(g);
  const attack=E.legalActions(g,z).find(a=>a.type==='attack'&&a.unit===help.id&&a.targetCity===city.id);
  assert.ok(attack);E.applyAction(g,z,attack);
  assert.equal(city.owner,q.id,'joined native coalition returns an occupied mission city');
  assert.equal(city.capturePending,undefined);
  g.turn=e.deadline/20;W.diplomacyTurn(g,E.event);assert.equal(e.status,'succeeded');
  console.log('Real combat, timed troop score and automatic coalition liberation passed.');
}
{
  const {g,z,agenda}=started({capture:true});assert.equal(agenda.emergency.points[z.id],0);
  g.turn=agenda.emergency.deadline/20;W.diplomacyTurn(g,E.event);
  assert.equal(agenda.emergency.status,'failed');assert.deepEqual(agenda.emergency.winners,[]);
  console.log('Failure to return the target does not grant a reward.');
}
{
  const {g,p,q,z,city,agenda,at}=started({choice:'aid',ordinary:true});
  const u=E.addUnit(g,p.id,'tank',at[1].id);city.hp=1;city.walls=0;E.refreshVisibility(g);
  E.applyAction(g,p,E.legalActions(g,p).find(a=>a.type==='attack'&&a.unit===u.id&&a.targetCity===city.id));assert.equal(city.owner,p.id);
  E.applyAction(g,p,{type:'razeCity',city:city.id});assert.ok(!g.cities.some(c=>c.id===city.id));
  g.turn++;W.diplomacyTurn(g,E.event);assert.equal(agenda.emergency.status,'failed');
  const restored=E.restore(E.serialize(g));assert.equal(restored.diplomacy.agendas[0].cityName,city.name);
  console.log('A legitimately destroyed target fails cleanly and does not corrupt saves.');
}
